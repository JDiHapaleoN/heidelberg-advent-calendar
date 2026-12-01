/* ==========================================================================
   API für den Adventskalender  ·  /api/fenster
   --------------------------------------------------------------------------
   GET     Liste aller beschrifteten Fenster. Texte gibt es erst ab dem
           gewählten Tag (für die Kursleitung mit Lehrercode sofort).
   POST    Ein freies Fenster beschriften (Kurscode nötig, falls gesetzt).
   DELETE  ?nr=5  Eintrag löschen (nur mit Lehrercode).

   Fotos (freiwillig) liegen getrennt von den Einträgen, damit die Texte
   nie angefasst werden:
     GET     ?bild=5&v=…   das Foto auf den Fensterläden
     PUT     ?nr=5         Foto hinzufügen/ersetzen (nur mit Lehrercode)
     DELETE  ?nr=5&nur=bild  nur das Foto entfernen (nur mit Lehrercode)

   Speicher: Upstash Redis (über den Vercel Marketplace verbinden).
   Umgebungsvariablen:
     KV_REST_API_URL / KV_REST_API_TOKEN      (oder UPSTASH_REDIS_REST_URL /
                                              UPSTASH_REDIS_REST_TOKEN)
     KURSCODE     Code für Studierende zum Beschriften (empfohlen)
     LEHRERCODE   Code für die Kursleitung (alles lesen, löschen)
     KALENDER_JAHR  optional, sonst automatisch
   Lokal ohne Redis: Daten im Speicher bzw. in .lokal-daten.json.
   ========================================================================== */

import { createHash, timingSafeEqual } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";

const ANZAHL = 24;
const MAX_PRO_PERSON = 2;
const GRENZEN = { name: 40, land: 40, titel: 90, gruss: 80, gruss_sprache: 30, text: 2500 };
const MAX_BILD = 700000; // Zeichen der Data-URL, etwa 500 KB Bild
const BILD_MUSTER = /^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$/;

/* ---------- Speicher ---------- */

const REDIS_URL = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const REDIS_TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;

async function redis(...befehl) {
  const r = await fetch(REDIS_URL, {
    method: "POST",
    headers: { Authorization: "Bearer " + REDIS_TOKEN, "Content-Type": "application/json" },
    body: JSON.stringify(befehl)
  });
  const j = await r.json();
  if (j.error) throw new Error(j.error);
  return j.result;
}

const redisSpeicher = {
  async alle(key) {
    const liste = (await redis("HGETALL", key)) || [];
    const obj = {};
    for (let i = 0; i < liste.length; i += 2) obj[liste[i]] = liste[i + 1];
    return obj;
  },
  async hole(key, feld) { return redis("HGET", key, feld); },
  async setzeWennFrei(key, feld, wert) { return (await redis("HSETNX", key, feld, wert)) === 1; },
  async setze(key, feld, wert) { await redis("HSET", key, feld, wert); },
  async entferne(key, feld) { await redis("HDEL", key, feld); }
};

// Lokaler Ersatz (nur ohne Vercel): einfache Datei
const DATEI = process.env.LOKALE_DATEI || ".lokal-daten.json";
let lokal = null;
function lokalLaden() {
  if (lokal) return lokal;
  try { lokal = JSON.parse(readFileSync(DATEI, "utf8")); } catch { lokal = {}; }
  return lokal;
}
function lokalSichern() { try { writeFileSync(DATEI, JSON.stringify(lokal, null, 2)); } catch { /* egal */ } }

const lokalSpeicher = {
  async alle(key) { return { ...(lokalLaden()[key] || {}) }; },
  async hole(key, feld) { return (lokalLaden()[key] || {})[feld] ?? null; },
  async setzeWennFrei(key, feld, wert) {
    const d = lokalLaden();
    d[key] = d[key] || {};
    if (feld in d[key]) return false;
    d[key][feld] = wert;
    lokalSichern();
    return true;
  },
  async setze(key, feld, wert) {
    const d = lokalLaden();
    d[key] = d[key] || {};
    d[key][feld] = wert;
    lokalSichern();
  },
  async entferne(key, feld) {
    const d = lokalLaden();
    if (d[key]) { delete d[key][feld]; lokalSichern(); }
  }
};

function speicher() {
  if (REDIS_URL && REDIS_TOKEN) return redisSpeicher;
  if (process.env.VERCEL) return null; // auf Vercel ohne Datenbank: nicht speichern
  return lokalSpeicher;
}

/* ---------- Hilfen ---------- */

function heuteBerlin() {
  if (process.env.TEST_HEUTE) return process.env.TEST_HEUTE; // nur zum lokalen Testen
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Berlin", year: "numeric", month: "2-digit", day: "2-digit"
  }).format(new Date());
}

// Kalenderjahr: ab Juli das laufende Jahr, im Januar–Juni noch das vorige
function kalenderJahr(heute) {
  if (process.env.KALENDER_JAHR) return Number(process.env.KALENDER_JAHR);
  const [j, m] = heute.split("-").map(Number);
  return m >= 7 ? j : j - 1;
}

function iso(jahr, tag) { return jahr + "-12-" + String(tag).padStart(2, "0"); }

function gleich(a, b) {
  const ha = createHash("sha256").update(String(a)).digest();
  const hb = createHash("sha256").update(String(b)).digest();
  return timingSafeEqual(ha, hb);
}

function istLehrer(req) {
  const code = process.env.LEHRERCODE;
  const gesendet = req.headers["x-lehrer-code"];
  return Boolean(code && gesendet && gleich(gesendet, code));
}

function senden(res, status, daten) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.end(JSON.stringify(daten));
}

async function koerper(req) {
  if (req.body && typeof req.body === "object") return req.body;
  if (typeof req.body === "string") return JSON.parse(req.body || "{}");
  let s = "";
  for await (const teil of req) {
    s += teil;
    if (s.length > 1000000) throw new Error("zu groß");
  }
  return s ? JSON.parse(s) : {};
}

function sauber(wert, max) {
  return String(wert == null ? "" : wert).replace(/\r\n?/g, "\n").trim().slice(0, max);
}

function oeffentlich(e, heute, jahr, alles, bildVer) {
  const offen = heute >= iso(jahr, e.datum);
  const aus = { nr: e.nr, datum: e.datum, name: e.name, land: e.land, offen };
  if (bildVer) aus.bild = bildVer;
  if (offen || alles) {
    aus.titel = e.titel;
    aus.gruss = e.gruss;
    aus.gruss_sprache = e.gruss_sprache;
    aus.text = e.text;
  }
  return aus;
}

/* ---------- Handler ---------- */

export default async function handler(req, res) {
  const db = speicher();
  const heute = heuteBerlin();
  const jahr = kalenderJahr(heute);
  const KEY = "advent:" + jahr + ":fenster";
  const KEY_DATEN = "advent:" + jahr + ":daten";
  const KEY_BILDER = "advent:" + jahr + ":bilder";
  const KEY_BILDVER = "advent:" + jahr + ":bildver";
  const q = new URL(req.url, "http://x").searchParams;

  // Nummer eines Fensters aus der Anfrage, sonst null
  const fensterNr = (wert) => {
    const n = Number(wert);
    return Number.isInteger(n) && n >= 1 && n <= ANZAHL ? String(n) : null;
  };
  const bildPruefen = (bild) => typeof bild === "string" && bild.length <= MAX_BILD && BILD_MUSTER.test(bild);

  if (!db) {
    return senden(res, 503, {
      fehler: "Die Datenbank ist noch nicht verbunden. Bitte Upstash Redis im Vercel-Projekt verbinden.",
      jahr, heute
    });
  }

  try {
    if (req.method === "GET" && q.has("bild")) {
      const nr = fensterNr(q.get("bild"));
      const daten = nr && (await db.hole(KEY_BILDER, nr));
      const m = daten && /^data:(image\/(?:jpeg|png|webp));base64,(.+)$/.exec(daten);
      if (!m) {
        res.statusCode = 404;
        res.setHeader("Cache-Control", "no-store");
        return res.end();
      }
      const bytes = Buffer.from(m[2], "base64");
      res.statusCode = 200;
      res.setHeader("Content-Type", m[1]);
      res.setHeader("Content-Length", bytes.length);
      res.setHeader("Cache-Control", q.has("v")
        ? "public, max-age=31536000, s-maxage=31536000, immutable"
        : "public, max-age=60");
      return res.end(bytes);
    }

    if (req.method === "GET") {
      const lehrer = istLehrer(req);
      const roh = await db.alle(KEY);
      const bildVer = await db.alle(KEY_BILDVER);
      const fenster = Object.values(roh)
        .map((s) => JSON.parse(s))
        .map((e) => oeffentlich(e, heute, jahr, lehrer, bildVer[String(e.nr)]))
        .sort((a, b) => a.nr - b.nr);
      return senden(res, 200, {
        jahr, heute, anzahl: ANZAHL, maxProPerson: MAX_PRO_PERSON,
        codeNoetig: Boolean(process.env.KURSCODE),
        lehrer, fenster
      });
    }

    if (req.method === "POST") {
      const lehrer = istLehrer(req);
      const b = await koerper(req);

      const kurscode = process.env.KURSCODE;
      if (kurscode && !lehrer && !(b.code && gleich(String(b.code).trim(), kurscode))) {
        return senden(res, 403, { fehler: "Der Kurscode stimmt nicht." });
      }

      const nr = Number(b.nr);
      const datum = Number(b.datum);
      if (!Number.isInteger(nr) || nr < 1 || nr > ANZAHL) return senden(res, 400, { fehler: "Ungültiges Fenster." });
      if (!Number.isInteger(datum) || datum < 1 || datum > 31) return senden(res, 400, { fehler: "Bitte einen Tag im Dezember wählen." });
      if (!lehrer && iso(jahr, datum) < heute) return senden(res, 400, { fehler: "Dieser Tag ist schon vorbei. Bitte einen späteren Tag wählen." });

      const e = { nr, datum };
      for (const feld of Object.keys(GRENZEN)) e[feld] = sauber(b[feld], GRENZEN[feld]);
      if (!e.name) return senden(res, 400, { fehler: "Bitte Ihren Namen eintragen." });
      if (!e.land) return senden(res, 400, { fehler: "Bitte Ihr Land eintragen." });
      if (!e.titel) return senden(res, 400, { fehler: "Bitte eine Überschrift eintragen." });
      if (e.text.length < 20) return senden(res, 400, { fehler: "Der Text ist noch zu kurz." });
      e.erstellt = new Date().toISOString();

      // Foto (freiwillig) vorab prüfen, damit nichts halb gespeichert wird
      const bild = b.bild ? String(b.bild) : null;
      if (bild && !bildPruefen(bild)) {
        return senden(res, 400, { fehler: "Das Foto lässt sich nicht verwenden. Bitte ein anderes Bild (JPG oder PNG) wählen." });
      }

      // Höchstens zwei Fenster pro Person
      const vorhanden = Object.values(await db.alle(KEY)).map((s) => JSON.parse(s));
      const schluessel = e.name.toLocaleLowerCase("de");
      const schonGeschrieben = vorhanden.filter((x) => x.name.trim().toLocaleLowerCase("de") === schluessel).length;
      if (!lehrer && schonGeschrieben >= MAX_PRO_PERSON) {
        return senden(res, 409, { fehler: "Sie haben schon " + MAX_PRO_PERSON + " Fenster beschriftet. Danke!" });
      }

      // Erst den Tag reservieren, dann das Fenster
      if (!(await db.setzeWennFrei(KEY_DATEN, String(datum), String(nr)))) {
        return senden(res, 409, { fehler: "Der " + datum + ". Dezember ist schon vergeben. Bitte einen anderen Tag wählen." });
      }
      if (!(await db.setzeWennFrei(KEY, String(nr), JSON.stringify(e)))) {
        await db.entferne(KEY_DATEN, String(datum));
        return senden(res, 409, { fehler: "Dieses Fenster hat gerade jemand anderes beschriftet. Bitte ein anderes wählen." });
      }

      // Das Foto kommt getrennt dazu; klappt das nicht, bleibt der Text trotzdem gespeichert
      let ver = null, bildFehler = false;
      if (bild) {
        try {
          ver = Date.now().toString(36);
          await db.setze(KEY_BILDER, String(nr), bild);
          await db.setze(KEY_BILDVER, String(nr), ver);
        } catch (err) {
          console.error(err);
          ver = null;
          bildFehler = true;
        }
      }
      return senden(res, 201, { ok: true, bildFehler, fenster: oeffentlich(e, heute, jahr, false, ver) });
    }

    if (req.method === "PUT") {
      // Kursleitung: Foto zu einem vorhandenen Eintrag hinzufügen oder ersetzen.
      // Der Eintrag selbst (Text, Name, Datum) wird dabei nicht verändert.
      if (!istLehrer(req)) return senden(res, 403, { fehler: "Nur für die Kursleitung." });
      const nr = fensterNr(q.get("nr"));
      if (!nr || !(await db.hole(KEY, nr))) return senden(res, 404, { fehler: "Dieses Fenster ist leer." });
      const b = await koerper(req);
      if (!bildPruefen(b.bild)) return senden(res, 400, { fehler: "Das Foto lässt sich nicht verwenden. Bitte ein anderes Bild (JPG oder PNG) wählen." });
      const ver = Date.now().toString(36);
      await db.setze(KEY_BILDER, nr, b.bild);
      await db.setze(KEY_BILDVER, nr, ver);
      return senden(res, 200, { ok: true, bild: ver });
    }

    if (req.method === "DELETE") {
      if (!istLehrer(req)) return senden(res, 403, { fehler: "Nur für die Kursleitung." });
      const nr = fensterNr(q.get("nr"));
      if (nr && q.get("nur") === "bild") {
        // Nur das Foto entfernen, der Eintrag bleibt
        await db.entferne(KEY_BILDVER, nr);
        await db.entferne(KEY_BILDER, nr);
        return senden(res, 200, { ok: true });
      }
      const roh = nr && (await db.hole(KEY, nr));
      if (!roh) return senden(res, 404, { fehler: "Dieses Fenster ist leer." });
      const e = JSON.parse(roh);
      await db.entferne(KEY, nr);
      if ((await db.hole(KEY_DATEN, String(e.datum))) === nr) await db.entferne(KEY_DATEN, String(e.datum));
      await db.entferne(KEY_BILDVER, nr);
      await db.entferne(KEY_BILDER, nr);
      return senden(res, 200, { ok: true });
    }

    res.setHeader("Allow", "GET, POST, PUT, DELETE");
    return senden(res, 405, { fehler: "Methode nicht erlaubt." });
  } catch (err) {
    console.error(err);
    return senden(res, 500, { fehler: "Technischer Fehler. Bitte später noch einmal versuchen." });
  }
}
