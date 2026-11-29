/* ==========================================================================
   API für den Adventskalender  ·  /api/fenster
   --------------------------------------------------------------------------
   GET     Liste aller beschrifteten Fenster. Texte gibt es erst ab dem
           gewählten Tag (für die Kursleitung mit Lehrercode sofort).
   POST    Ein freies Fenster beschriften (Kurscode nötig, falls gesetzt).
   DELETE  ?nr=5  Eintrag löschen (nur mit Lehrercode).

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
    if (s.length > 20000) throw new Error("zu groß");
  }
  return s ? JSON.parse(s) : {};
}

function sauber(wert, max) {
  return String(wert == null ? "" : wert).replace(/\r\n?/g, "\n").trim().slice(0, max);
}

function oeffentlich(e, heute, jahr, alles) {
  const offen = heute >= iso(jahr, e.datum);
  const aus = { nr: e.nr, datum: e.datum, name: e.name, land: e.land, offen };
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

  if (!db) {
    return senden(res, 503, {
      fehler: "Die Datenbank ist noch nicht verbunden. Bitte Upstash Redis im Vercel-Projekt verbinden.",
      jahr, heute
    });
  }

  try {
    if (req.method === "GET") {
      const lehrer = istLehrer(req);
      const roh = await db.alle(KEY);
      const fenster = Object.values(roh)
        .map((s) => JSON.parse(s))
        .map((e) => oeffentlich(e, heute, jahr, lehrer))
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
      return senden(res, 201, { ok: true, fenster: oeffentlich(e, heute, jahr, false) });
    }

    if (req.method === "DELETE") {
      if (!istLehrer(req)) return senden(res, 403, { fehler: "Nur für die Kursleitung." });
      const nr = new URL(req.url, "http://x").searchParams.get("nr");
      const roh = await db.hole(KEY, String(nr));
      if (!roh) return senden(res, 404, { fehler: "Dieses Fenster ist leer." });
      const e = JSON.parse(roh);
      await db.entferne(KEY, String(nr));
      if ((await db.hole(KEY_DATEN, String(e.datum))) === String(nr)) await db.entferne(KEY_DATEN, String(e.datum));
      return senden(res, 200, { ok: true });
    }

    res.setHeader("Allow", "GET, POST, DELETE");
    return senden(res, 405, { fehler: "Methode nicht erlaubt." });
  } catch (err) {
    console.error(err);
    return senden(res, 500, { fehler: "Technischer Fehler. Bitte später noch einmal versuchen." });
  }
}
