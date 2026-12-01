(function () {
  "use strict";

  /* ---------- Konstanten ---------- */

  const ANZAHL = 24;
  const FESTE = { 6: "Nikolaus", 24: "Heiligabend", 25: "1. Weihnachtstag", 26: "2. Weihnachtstag", 31: "Silvester" };
  const API = "api/fenster";
  const LANGSAM = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const PFEIL = '<svg class="pfeil" viewBox="0 0 16 12" aria-hidden="true"><path d="M0 6h14.5M9.5 1l5 5-5 5"/></svg>';
  const PLUS = '<svg class="plus" viewBox="0 0 20 20" aria-hidden="true"><path d="M10 3v14M3 10h14"/></svg>';
  const SCHLEIFE =
    '<span class="schleife" aria-hidden="true"><svg viewBox="0 0 44 30">' +
      '<path class="s-band" d="M19 14 22.5 15.5 17.5 28.5 15.8 26 13 27Z"/>' +
      '<path class="s-band" d="M25 14 21.5 15.5 26.5 28.5 28.2 26 31 27Z"/>' +
      '<path class="s-schlaufe" d="M22 13C16 4 5 3 5 10.5 5 17 15 17.5 22 13Z"/>' +
      '<path class="s-schlaufe" d="M22 13C28 4 39 3 39 10.5 39 17 29 17.5 22 13Z"/>' +
      '<path class="s-schatten" d="M22 13C17 8.5 10.5 8 10 11 10.5 14 16 14.5 22 13Z"/>' +
      '<path class="s-schatten" d="M22 13C27 8.5 33.5 8 34 11 33.5 14 28 14.5 22 13Z"/>' +
      '<ellipse class="s-knoten" cx="22" cy="13.5" rx="3.6" ry="3.4"/>' +
    "</svg></span>";

  /* ---------- Hilfen ---------- */

  const $ = (id) => document.getElementById(id);

  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }

  function lies(key, speicher) {
    try { return (speicher || localStorage).getItem(key); } catch (e) { return null; }
  }
  function schreib(key, wert, speicher) {
    try {
      if (wert == null) (speicher || localStorage).removeItem(key);
      else (speicher || localStorage).setItem(key, wert);
    } catch (e) { /* privat */ }
  }

  function absaetze(text) {
    return String(text).trim().split(/\n\s*\n/).map((p) =>
      "<p>" + esc(p.trim()).replace(/\n/g, "<br>") + "</p>").join("");
  }

  function woerter(s) { return (String(s).trim().match(/\S+/g) || []).length; }

  /* ---------- Zustand ---------- */

  function jahrAuto(d) { return d.getMonth() >= 6 ? d.getFullYear() : d.getFullYear() - 1; }
  function mitternacht(d) { return new Date(d.getFullYear(), d.getMonth(), d.getDate()); }

  const Z = {
    modus: "laden",           // laden | live | offline
    grund: "",
    jahr: jahrAuto(new Date()),
    heute: mitternacht(new Date()),
    codeNoetig: false,
    lehrer: false,
    fenster: {}               // nr -> Eintrag
  };

  function setzeHeute(iso) {
    const [j, m, t] = String(iso).split("-").map(Number);
    if (j && m && t) Z.heute = new Date(j, m - 1, t);
  }

  function datum(tag) { return new Date(Z.jahr, 11, tag); }
  function wochentag(tag, kurz) {
    return datum(tag).toLocaleDateString("de-DE", { weekday: kurz ? "short" : "long" }).replace(".", "");
  }
  function heuteTag() {
    const h = Z.heute;
    return h.getFullYear() === Z.jahr && h.getMonth() === 11 ? h.getDate() : null;
  }
  function vorbei(tag) { return datum(tag) < Z.heute; }

  function lehrerCode() { return lies("advent-lehrercode", sessionStorage); }

  /* ---------- Fotos (freiwillig) ---------- */

  function fotoUrl(e) { return API + "?bild=" + e.nr + "&v=" + encodeURIComponent(e.bild); }

  // Foto im Browser verkleinern (max. 1000 px, JPEG), damit es klein und schnell bleibt
  async function fotoVerkleinern(datei) {
    if (!datei || !/^image\//.test(datei.type)) throw new Error("Bitte eine Bilddatei wählen (JPG oder PNG).");
    const url = URL.createObjectURL(datei);
    try {
      const bild = await new Promise((ok, nein) => {
        const i = new Image();
        i.onload = () => ok(i);
        i.onerror = () => nein(new Error("Dieses Bild kann der Browser nicht öffnen. Bitte ein JPG oder PNG wählen."));
        i.src = url;
      });
      let max = 1000, guete = 0.82, daten = "";
      for (let versuch = 0; versuch < 6; versuch++) {
        const f = Math.min(1, max / Math.max(bild.naturalWidth, bild.naturalHeight));
        const c = document.createElement("canvas");
        c.width = Math.max(1, Math.round(bild.naturalWidth * f));
        c.height = Math.max(1, Math.round(bild.naturalHeight * f));
        const ctx = c.getContext("2d");
        ctx.fillStyle = "#fff";
        ctx.fillRect(0, 0, c.width, c.height);
        ctx.drawImage(bild, 0, 0, c.width, c.height);
        daten = c.toDataURL("image/jpeg", guete);
        if (daten.length < 600000) return daten;
        max = Math.round(max * 0.8);
        guete = Math.max(0.5, guete - 0.08);
      }
      if (daten.length < 700000) return daten;
      throw new Error("Das Foto ist leider zu groß.");
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  async function laden() {
    const headers = {};
    const lc = lehrerCode();
    if (lc) headers["x-lehrer-code"] = lc;
    try {
      const r = await fetch(API, { headers, cache: "no-store" });
      const j = await r.json().catch(() => null);
      if (j && j.jahr) Z.jahr = j.jahr;
      if (j && j.heute) setzeHeute(j.heute);
      if (r.ok && j && Array.isArray(j.fenster)) {
        Z.modus = "live";
        Z.codeNoetig = Boolean(j.codeNoetig);
        Z.lehrer = Boolean(j.lehrer);
        Z.fenster = {};
        j.fenster.forEach((e) => { Z.fenster[e.nr] = e; });
        if (lc && !j.lehrer) schreib("advent-lehrercode", null, sessionStorage);
      } else {
        Z.modus = "offline";
        Z.grund = (j && j.fehler) || "Speichern ist hier nicht möglich: Die Seite läuft ohne Server.";
      }
    } catch (e) {
      Z.modus = "offline";
      Z.grund = "Speichern ist hier nicht möglich: Die Seite läuft ohne Server.";
    }
  }

  /* ---------- Geöffnete Fenster (pro Browser) ---------- */

  function offenKey() { return "advent-" + Z.jahr + "-offen"; }
  function offenListe() {
    try { return JSON.parse(lies(offenKey())) || []; } catch (e) { return []; }
  }
  function istGeoeffnet(e) { return offenListe().indexOf(e.nr + ":" + e.datum) !== -1; }
  function merken(e) {
    const l = offenListe();
    const k = e.nr + ":" + e.datum;
    if (l.indexOf(k) === -1) { l.push(k); schreib(offenKey(), JSON.stringify(l)); }
  }

  function status(nr) {
    const e = Z.fenster[nr];
    if (!e) return "leer";
    if (e.offen) return istGeoeffnet(e) ? "offen" : "bereit";
    return Z.lehrer ? "vorschau" : "gesperrt";
  }

  /* ---------- Meldung ---------- */

  let meldungTimer;
  function melden(text) {
    const m = $("meldung");
    m.textContent = text;
    m.classList.add("meldung--sichtbar");
    clearTimeout(meldungTimer);
    meldungTimer = setTimeout(() => m.classList.remove("meldung--sichtbar"), 3000);
  }

  function wackeln(el) {
    if (!el) return;
    el.classList.remove("wackeln");
    void el.offsetWidth;
    el.classList.add("wackeln");
  }

  /* ---------- Kalenderraster ---------- */

  const raster = $("raster");
  const plaetze = {};

  for (let nr = 1; nr <= ANZAHL; nr++) {
    const li = document.createElement("li");
    li.className = "platz";
    li.dataset.nr = nr;
    plaetze[nr] = li;
    raster.appendChild(li);
  }

  function kachel(nr, offenLassen) {
    const li = plaetze[nr];
    const e = Z.fenster[nr];
    const s = status(nr);
    const warOffen = li.classList.contains("platz--offen");
    const ht = heuteTag();

    const klassen = ["platz", e ? "platz--beschriftet" : "platz--leer"];
    if (s === "offen" || (offenLassen && warOffen)) klassen.push("platz--offen");
    if (s === "gesperrt") klassen.push("platz--gesperrt");
    if (e && FESTE[e.datum]) klassen.push("platz--rot");
    if (e && ht === e.datum) klassen.push("platz--heute");
    if (Z.modus === "laden") klassen.push("platz--laedt");
    if (e && e.bild) klassen.push("platz--foto");
    li.className = klassen.join(" ");
    const foto = e && e.bild
      ? '<span class="laden__foto" style="background-image:url(&quot;' + fotoUrl(e) + '&quot;)"></span>'
      : "";

    let innen, nummer, label;
    if (e) {
      innen = '<span class="innen__tag">' + e.datum + ".</span>" + PFEIL +
        '<span class="innen__land">' + esc(e.land) + "</span>" +
        '<span class="innen__name">' + esc(e.name) + "</span>";
      nummer = e.datum + (ht === e.datum ? "<small>Heute</small>" : "");
      label = s === "gesperrt"
        ? e.datum + ". Dezember, von " + e.name + ". Öffnet sich am " + e.datum + ". Dezember."
        : e.datum + ". Dezember öffnen, von " + e.name;
    } else {
      innen = '<span class="innen__leer">Ihr Fenster?</span>';
      nummer = Z.modus === "laden" ? "" : PLUS;
      label = "Freies Fenster " + nr + " beschriften";
    }

    li.innerHTML =
      '<button type="button" class="fenster" aria-label="' + esc(label) + '">' +
        '<span class="innen" aria-hidden="true">' + innen + "</span>" +
        '<span class="laden laden--l" aria-hidden="true">' + foto + '<span class="nummer">' + nummer + "</span></span>" +
        '<span class="laden laden--r" aria-hidden="true">' + foto + "</span>" +
        (e ? SCHLEIFE : "") +
      "</button>";
  }

  function alleKacheln() { for (let nr = 1; nr <= ANZAHL; nr++) kachel(nr); }

  raster.addEventListener("click", (ev) => {
    const btn = ev.target.closest(".fenster");
    if (!btn) return;
    klick(Number(btn.parentNode.dataset.nr));
  });

  function klick(nr, vorDatum) {
    if (Z.modus === "laden") return;
    const li = plaetze[nr];
    const e = Z.fenster[nr];
    const s = status(nr);

    if (s === "leer") {
      li.classList.add("platz--offen");
      formular(nr, vorDatum);
      return;
    }
    if (s === "gesperrt") {
      melden("Noch etwas Geduld: Dieses Fenster öffnet sich am " + e.datum + ". Dezember.");
      wackeln(li.querySelector(".fenster"));
      return;
    }
    if (s === "offen") { karteZeigen(nr); return; }

    li.classList.add("platz--offen");
    if (s === "bereit") merken(e);
    setTimeout(() => karteZeigen(nr), LANGSAM ? 750 : 0);
  }

  /* ---------- Hinweis & Zähler ---------- */

  function hinweis() {
    const h = $("hinweis");
    const jetzt = Z.heute;
    const ht = heuteTag();
    let t;
    if (jetzt < datum(1) && jetzt.getFullYear() === Z.jahr) {
      const bis = Math.round((datum(1) - jetzt) / 864e5);
      t = bis === 1 ? "Morgen beginnt der Dezember." : "Noch " + bis + " Tage bis zum 1. Dezember.";
    } else if (ht && ht < 24) {
      const r = 24 - ht;
      t = "Heute ist der " + ht + ". Dezember. Noch " + r + (r === 1 ? " Tag" : " Tage") + " bis Heiligabend.";
    } else if (ht === 24) {
      t = "Heiligabend. Frohe Weihnachten!";
    } else if (ht && ht < 31) {
      const r = 31 - ht;
      t = "Frohe Weihnachten! Noch " + r + (r === 1 ? " Tag" : " Tage") + " bis Silvester.";
    } else if (ht === 31) {
      t = "Silvester. Einen guten Rutsch ins neue Jahr!";
    } else if (jetzt > datum(31)) {
      t = "Frohes neues Jahr!";
    }
    const frei = ANZAHL - Object.keys(Z.fenster).length;
    if (Z.modus === "live" && frei > 0) t = (t ? t + " " : "") + "Freie Fenster haben ein +.";
    h.textContent = t || "";
  }

  function zaehler() {
    const n = Object.keys(Z.fenster).length;
    $("zaehler").textContent = Z.modus === "live"
      ? n + " von " + ANZAHL + " Fenstern beschriftet · je 2 pro Person"
      : "Jede Person beschriftet zwei Fenster.";
  }

  /* ---------- Monatsübersicht ---------- */

  function monat() {
    const proTag = {};
    Object.values(Z.fenster).forEach((e) => { proTag[e.datum] = e; });
    const ht = heuteTag();
    const versatz = (datum(1).getDay() + 6) % 7;
    const voll = Object.keys(Z.fenster).length >= ANZAHL;

    let html = '<div class="monat__kopf" aria-hidden="true">' +
      ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"].map((t) => "<span>" + t + "</span>").join("") +
      '</div><div class="monat__tage">';
    for (let i = 0; i < versatz; i++) html += '<span class="tag tag--leer"></span>';

    for (let d = 1; d <= 31; d++) {
      const e = proTag[d];
      const frei = !e && Z.modus === "live" && !vorbei(d) && !voll;
      const k = ["tag"];
      if (e) k.push("tag--belegt");
      if (frei) k.push("tag--frei");
      if (ht === d) k.push("tag--heute");
      if (vorbei(d)) k.push("tag--vorbei");

      let inhalt = '<span class="tag__nr">' + d + "</span>";
      if (FESTE[d]) inhalt += '<span class="tag__fest">' + FESTE[d] + "</span>";
      if (e) inhalt += '<span class="tag__name">' + esc(e.name) + '</span><span class="tag__land">' + esc(e.land) + "</span>";

      const titel = d + ". Dezember" + (e ? ": " + e.name + ", " + e.land : frei ? ": frei, jetzt beschriften" : "");
      if (e || frei) {
        html += '<button type="button" class="' + k.join(" ") + '" data-tag="' + d + '" aria-label="' + esc(titel) + '">' + inhalt + "</button>";
      } else {
        html += '<span class="' + k.join(" ") + '">' + inhalt + "</span>";
      }
    }
    html += "</div>";
    $("monat").innerHTML = html;

    const liste = Object.values(Z.fenster).sort((a, b) => a.datum - b.datum);
    $("monat-liste").innerHTML = liste.map((e) =>
      "<li><b>" + e.datum + ".</b><span>" + esc(e.name) + "</span><small>" + esc(e.land) + "</small></li>").join("");
  }

  $("monat").addEventListener("click", (ev) => {
    const b = ev.target.closest("button[data-tag]");
    if (!b) return;
    const d = Number(b.dataset.tag);
    const e = Object.values(Z.fenster).find((x) => x.datum === d);
    if (e) { klick(e.nr); return; }
    for (let nr = 1; nr <= ANZAHL; nr++) {
      if (!Z.fenster[nr]) { klick(nr, d); return; }
    }
  });

  /* ---------- Karte (Dialog) ---------- */

  const karte = $("karte");
  let aktuell = null;      // nr der gezeigten Geschichte
  let formNr = null;       // nr des Fensters, das gerade beschriftet wird

  function datumsspalte(tag) {
    $("karte-tag").textContent = tag ? tag : "?";
    $("karte-wochentag").textContent = tag ? wochentag(tag) : "Tag wählen";
    $("karte-fest").textContent = tag && FESTE[tag] ? FESTE[tag] : "";
    karte.classList.toggle("karte--rot", Boolean(tag && FESTE[tag]));
  }

  function lesbar() {
    return Object.values(Z.fenster).filter((e) => e.text != null).sort((a, b) => a.datum - b.datum);
  }

  function karteZeigen(nr) {
    const e = Z.fenster[nr];
    if (!e) return;
    aktuell = nr;
    formNr = null;
    karte.classList.remove("karte--formular");
    datumsspalte(e.datum);

    let html = '<p class="karte__kicker"><b>' + esc(e.land) + "</b> · von " + esc(e.name) + "</p>";
    if (!e.offen) html += '<p class="karte__vorschau">Vorschau für die Kursleitung · öffnet sich am ' + e.datum + ". Dezember</p>";
    html += '<h2 class="karte__titel" id="karte-titel">' + esc(e.titel || e.datum + ". Dezember") + "</h2>";
    if (e.gruss) {
      html += '<div class="karte__gruss"><small>Festtagsgruß' + (e.gruss_sprache ? " auf " + esc(e.gruss_sprache) : "") +
        "</small><p>" + esc(e.gruss) + "</p></div>";
    }
    html += '<div class="karte__text">' + absaetze(e.text || "") + "</div>";
    if (e.bild) {
      html += '<figure class="karte__bild"><img src="' + fotoUrl(e) + '" alt="Foto von ' + esc(e.name) + '" loading="lazy"></figure>';
    }
    if (Z.lehrer) {
      html += '<p class="karte__admin">' +
        '<button type="button" class="link-knopf" data-foto="neu">' + (e.bild ? "Foto ersetzen" : "Foto hinzufügen") + "</button>" +
        (e.bild ? '<button type="button" class="link-knopf" data-foto="weg">Foto entfernen</button>' : "") +
        "</p>";
    }
    $("karte-text").innerHTML = html;
    $("karte-text").querySelectorAll("[data-foto]").forEach((b) => {
      b.addEventListener("click", () => (b.dataset.foto === "neu" ? fotoSetzen(nr) : fotoEntfernen(nr)));
    });

    const l = lesbar();
    const i = l.findIndex((x) => x.nr === nr);
    const vor = l[i - 1], nach = l[i + 1];
    const zb = $("karte-zurueck"), wb = $("karte-weiter");
    zb.hidden = !vor;
    wb.hidden = !nach;
    if (vor) { zb.innerHTML = PFEIL + vor.datum + ". Dezember"; zb.dataset.nr = vor.nr; }
    if (nach) { wb.innerHTML = nach.datum + ". Dezember" + PFEIL; wb.dataset.nr = nach.nr; }
    $("karte-loeschen").hidden = !Z.lehrer;
    $("karte-nav").hidden = false;

    if (!karte.open) karte.showModal();
    karte.querySelector(".karte__inhalt").scrollTop = 0;
  }

  function wechseln(nr) {
    const e = Z.fenster[nr];
    if (!e || e.text == null) return;
    if (e.offen) { plaetze[nr].classList.add("platz--offen"); merken(e); }
    karteZeigen(nr);
  }

  $("karte-zurueck").addEventListener("click", function () { wechseln(Number(this.dataset.nr)); });
  $("karte-weiter").addEventListener("click", function () { wechseln(Number(this.dataset.nr)); });
  $("karte-zu").addEventListener("click", () => karte.close());

  karte.addEventListener("click", (ev) => {
    if (ev.target !== karte) return;
    const r = karte.getBoundingClientRect();
    const drin = ev.clientX >= r.left && ev.clientX <= r.right && ev.clientY >= r.top && ev.clientY <= r.bottom;
    if (!drin) karte.close();
  });

  karte.addEventListener("keydown", (ev) => {
    if (formNr != null) return;
    if (ev.key === "ArrowRight" && !$("karte-weiter").hidden) $("karte-weiter").click();
    if (ev.key === "ArrowLeft" && !$("karte-zurueck").hidden) $("karte-zurueck").click();
  });

  karte.addEventListener("close", () => {
    const fokus = formNr || aktuell;
    // Fenster ohne gemerkten Status wieder zuklappen (leere, Vorschau, gerade beschriftet)
    for (let nr = 1; nr <= ANZAHL; nr++) {
      if (status(nr) !== "offen") plaetze[nr].classList.remove("platz--offen");
    }
    formNr = null;
    const btn = fokus && plaetze[fokus] && plaetze[fokus].querySelector(".fenster");
    if (btn) btn.focus({ preventScroll: true });
  });

  /* ---------- Formular: Fenster beschriften ---------- */

  const ENTWURF = "advent-entwurf";
  const FELDER = ["datum", "name", "land", "titel", "gruss", "gruss_sprache", "text"];

  function freieTage() {
    const belegt = {};
    Object.values(Z.fenster).forEach((e) => { belegt[e.datum] = true; });
    const tage = [];
    for (let d = 1; d <= 31; d++) {
      if (belegt[d]) continue;
      if (vorbei(d) && !Z.lehrer) continue;
      tage.push(d);
    }
    return tage;
  }

  function tagOptionen(sel, tage) {
    sel.innerHTML = '<option value="">Bitte wählen</option>' + tage.map((d) =>
      '<option value="' + d + '">' + wochentag(d, true) + ", " + d + ". Dezember" +
      (FESTE[d] ? " · " + FESTE[d] : "") + "</option>").join("");
  }

  function formular(nr, vorDatum) {
    formNr = nr;
    aktuell = null;
    karte.classList.add("karte--formular");
    $("karte-nav").hidden = true;

    const frag = $("vorlage-formular").content.cloneNode(true);
    const f = frag.querySelector("form");
    const sel = f.elements.datum;
    const tage = freieTage();
    tagOptionen(sel, tage);

    const offline = f.querySelector(".formular__offline");
    if (Z.modus !== "live") {
      offline.hidden = false;
      offline.textContent = Z.grund;
      f.querySelector('[type="submit"]').disabled = true;
    } else if (!tage.length) {
      offline.hidden = false;
      offline.textContent = "Alle Tage sind schon vergeben.";
      f.querySelector('[type="submit"]').disabled = true;
    }

    f.querySelector(".feld--code").hidden = !(Z.codeNoetig && !Z.lehrer);
    f.elements.code.value = lies("advent-kurscode") || "";

    // Entwurf wiederherstellen
    let entwurf = {};
    try { entwurf = JSON.parse(lies(ENTWURF)) || {}; } catch (e) { /* leer */ }
    FELDER.forEach((k) => { if (entwurf[k] != null && k !== "datum") f.elements[k].value = entwurf[k]; });
    const wunsch = vorDatum || Number(entwurf.datum);
    if (wunsch && tage.indexOf(wunsch) !== -1) sel.value = String(wunsch);

    const zaehlen = () => {
      const n = woerter(f.elements.text.value);
      const w = f.querySelector(".woerter");
      w.textContent = n + (n === 1 ? " Wort" : " Wörter") + " · Ziel: 80 bis 150";
      w.classList.toggle("woerter--ok", n >= 80 && n <= 150);
    };
    zaehlen();
    datumsspalte(Number(sel.value) || null);

    f.addEventListener("input", (ev) => {
      if (ev.target.name === "text") zaehlen();
      if (ev.target.name === "code") return;
      const d = {};
      FELDER.forEach((k) => { d[k] = f.elements[k].value; });
      schreib(ENTWURF, JSON.stringify(d));
    });
    sel.addEventListener("change", () => datumsspalte(Number(sel.value) || null));

    // Foto (freiwillig)
    let foto = null;
    const fotoInput = f.elements.foto;
    const fotoTuer = f.querySelector(".foto__tuer");
    const fotoWeg = f.querySelector(".foto__weg");
    const fotoText = f.querySelector(".foto__waehlen-text");
    const fotoZeigen = () => {
      fotoTuer.classList.toggle("foto__tuer--mit", Boolean(foto));
      fotoTuer.querySelector(".foto__bild").style.backgroundImage = foto ? 'url("' + foto + '")' : "";
      fotoWeg.hidden = !foto;
      fotoText.textContent = foto ? "Anderes Foto" : "Foto auswählen";
    };
    fotoInput.addEventListener("change", async () => {
      const datei = fotoInput.files && fotoInput.files[0];
      if (!datei) return;
      const fehler = f.querySelector(".formular__fehler");
      fotoText.textContent = "Wird vorbereitet …";
      try {
        foto = await fotoVerkleinern(datei);
        fehler.textContent = "";
      } catch (err) {
        fehler.textContent = err.message;
      }
      fotoInput.value = "";
      fotoZeigen();
    });
    fotoWeg.addEventListener("click", () => { foto = null; fotoZeigen(); });

    f.querySelector("[data-abbrechen]").addEventListener("click", () => karte.close());
    f.addEventListener("submit", (ev) => { ev.preventDefault(); speichern(f, nr, foto); });

    const ziel = $("karte-text");
    ziel.innerHTML = "";
    ziel.appendChild(frag);
    if (!karte.open) karte.showModal();
    karte.querySelector(".karte__inhalt").scrollTop = 0;
  }

  async function speichern(f, nr, foto) {
    const fehler = f.querySelector(".formular__fehler");
    const knopf = f.querySelector('[type="submit"]');
    const w = {};
    FELDER.forEach((k) => { w[k] = f.elements[k].value.trim(); });
    w.code = f.elements.code.value.trim();

    const fehlt = !w.datum ? "Bitte einen Tag wählen." :
      !w.name ? "Bitte Ihren Vornamen eintragen." :
      !w.land ? "Bitte Ihr Land eintragen." :
      !w.titel ? "Bitte eine Überschrift eintragen." :
      w.text.length < 20 ? "Der Text ist noch zu kurz." :
      (Z.codeNoetig && !Z.lehrer && !w.code) ? "Bitte den Kurscode eintragen." : "";
    if (fehlt) { fehler.textContent = fehlt; return; }

    fehler.textContent = "";
    knopf.disabled = true;
    knopf.textContent = "Wird gespeichert …";

    const headers = { "Content-Type": "application/json" };
    if (lehrerCode()) headers["x-lehrer-code"] = lehrerCode();

    let geklappt = false;
    try {
      const r = await fetch(API, {
        method: "POST", headers,
        body: JSON.stringify({
          nr: nr, datum: Number(w.datum), name: w.name, land: w.land, titel: w.titel,
          gruss: w.gruss, gruss_sprache: w.gruss_sprache, text: w.text, code: w.code,
          bild: foto || undefined
        })
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) {
        fehler.textContent = j.fehler || "Speichern hat nicht geklappt. Bitte noch einmal versuchen.";
        if (r.status === 409) {
          await laden();
          allesZeichnen(false);
          tagOptionen(f.elements.datum, freieTage());
          datumsspalte(Number(f.elements.datum.value) || null);
        }
        return;
      }
      geklappt = true;
      if (w.code) schreib("advent-kurscode", w.code);
      schreib(ENTWURF, null);
      await laden();
      if (!Z.fenster[nr]) Z.fenster[nr] = j.fenster;
      kachel(nr, true);
      allesZeichnen(false);
      karte.close();
      melden(j.bildFehler
        ? "Text gespeichert, aber das Foto hat leider nicht geklappt."
        : "Gespeichert! Ihr Fenster öffnet sich am " + Number(w.datum) + ". Dezember.");
    } catch (e) {
      fehler.textContent = "Keine Verbindung. Bitte noch einmal versuchen.";
    } finally {
      if (!geklappt) {
        knopf.disabled = false;
        knopf.textContent = "Speichern und schließen";
      }
    }
  }

  /* ---------- Kursleitung ---------- */

  function fotoSetzen(nr) {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "image/*";
    input.addEventListener("change", async () => {
      const datei = input.files && input.files[0];
      if (!datei) return;
      try {
        melden("Foto wird hochgeladen …");
        const bild = await fotoVerkleinern(datei);
        const r = await fetch(API + "?nr=" + nr, {
          method: "PUT",
          headers: { "Content-Type": "application/json", "x-lehrer-code": lehrerCode() || "" },
          body: JSON.stringify({ bild })
        });
        const j = await r.json().catch(() => ({}));
        if (!r.ok) { melden(j.fehler || "Das Foto hat nicht geklappt."); return; }
        await laden();
        allesZeichnen(true);
        karteZeigen(nr);
        melden("Foto gespeichert.");
      } catch (err) {
        melden(err.message || "Das Foto hat nicht geklappt.");
      }
    });
    input.click();
  }

  async function fotoEntfernen(nr) {
    if (!confirm("Nur das Foto entfernen? Der Text bleibt erhalten.")) return;
    const r = await fetch(API + "?nr=" + nr + "&nur=bild", { method: "DELETE", headers: { "x-lehrer-code": lehrerCode() || "" } });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { melden(j.fehler || "Entfernen hat nicht geklappt."); return; }
    await laden();
    allesZeichnen(true);
    karteZeigen(nr);
    melden("Foto entfernt. Der Text ist unverändert.");
  }

  const anmelden = $("anmelden");

  $("anmelden-knopf").addEventListener("click", () => {
    if (Z.lehrer) { melden("Sie sind schon als Kursleitung angemeldet."); return; }
    $("anmelden-fehler").textContent = "";
    $("anmelden-form").reset();
    anmelden.showModal();
  });
  $("anmelden-abbrechen").addEventListener("click", () => anmelden.close());

  $("anmelden-form").addEventListener("submit", async (ev) => {
    ev.preventDefault();
    const code = ev.target.elements.code.value.trim();
    if (!code) return;
    schreib("advent-lehrercode", code, sessionStorage);
    await laden();
    if (Z.lehrer) {
      anmelden.close();
      allesZeichnen(true);
      melden("Angemeldet. Sie sehen jetzt alle Texte.");
    } else {
      schreib("advent-lehrercode", null, sessionStorage);
      $("anmelden-fehler").textContent = Z.modus === "live" ? "Der Lehrercode stimmt nicht." : Z.grund;
    }
  });

  $("abmelden").addEventListener("click", async () => {
    schreib("advent-lehrercode", null, sessionStorage);
    await laden();
    allesZeichnen(true);
    melden("Abgemeldet.");
  });

  $("sicherung").addEventListener("click", () => {
    const daten = Object.values(Z.fenster).sort((a, b) => a.datum - b.datum);
    const blob = new Blob([JSON.stringify({ jahr: Z.jahr, fenster: daten }, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "adventskalender-" + Z.jahr + ".json";
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  });

  $("karte-loeschen").addEventListener("click", async () => {
    const e = Z.fenster[aktuell];
    if (!e) return;
    if (!confirm("Eintrag von " + e.name + " (" + e.datum + ". Dezember) wirklich löschen? Das lässt sich nicht rückgängig machen.")) return;
    const r = await fetch(API + "?nr=" + e.nr, { method: "DELETE", headers: { "x-lehrer-code": lehrerCode() || "" } });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { melden(j.fehler || "Löschen hat nicht geklappt."); return; }
    karte.close();
    await laden();
    allesZeichnen(true);
    melden("Eintrag gelöscht. Das Fenster ist wieder frei.");
  });

  /* ---------- Zurücksetzen ---------- */

  $("zuruecksetzen").addEventListener("click", () => {
    schreib(offenKey(), null);
    Object.values(plaetze).forEach((li) => li.classList.remove("platz--offen"));
    melden("Alle Fenster sind wieder geschlossen.");
  });

  /* ---------- Girlande ---------- */

  const girlandenBreite = {};
  function girlande(id, fein) {
    const box = $(id);
    if (!box) return;
    const W = document.documentElement.clientWidth;
    if (W === girlandenBreite[id]) return;
    girlandenBreite[id] = W;

    const klein = W < 600;
    const spannen = Math.max(3, Math.round(W / (fein ? (klein ? 100 : 140) : (klein ? 120 : 180))));
    const S = W / spannen;
    const durch = fein ? (klein ? 12 : 16) : (klein ? 18 : 26);
    const proSpanne = fein ? 3 : (klein ? 3 : 4);
    const FARBEN = ["#FF4D5E", "#FFD15C", "#4CD18A", "#5CB8FF"];
    const gross = fein ? (klein ? 0.9 : 1.05) : (klein ? 1.05 : 1.3);
    const filterId = "schein-" + id;

    let draht = "";
    let lampen = "";
    let n = 0;
    for (let i = 0; i < spannen; i++) {
      const x0 = i * S, x1 = (i + 1) * S, cx = x0 + S / 2, cy = durch * 2;
      draht += "M" + x0.toFixed(1) + " 0Q" + cx.toFixed(1) + " " + cy + " " + x1.toFixed(1) + " 0";
      for (let j = 0; j < proSpanne; j++) {
        const t = (j + 0.5) / proSpanne;
        const x = (1 - t) * (1 - t) * x0 + 2 * (1 - t) * t * cx + t * t * x1;
        const y = 2 * (1 - t) * t * cy;
        const dx = 2 * (1 - t) * (cx - x0) + 2 * t * (x1 - cx);
        const dy = 2 * (1 - t) * cy - 2 * t * cy;
        const w = Math.atan2(dy, dx) * 180 / Math.PI * 0.55;
        const farbe = FARBEN[n % FARBEN.length];
        const dauer = (2.2 + ((n * 7) % 5) * 0.35).toFixed(2);
        const verz = (-((n * 13) % 17) * 0.23).toFixed(2);
        lampen +=
          '<g transform="translate(' + x.toFixed(1) + " " + (y - 1).toFixed(1) + ") rotate(" + w.toFixed(1) + ") scale(" + gross + ')">' +
            '<g class="lampe" style="--d:' + dauer + "s;--v:" + verz + 's">' +
              '<circle class="lampe__schein" cy="12" r="9" fill="' + farbe + '" filter="url(#' + filterId + ')"/>' +
              '<path class="lampe__glas" fill="' + farbe + '" d="M0 3.5C4.6 3.5 5 9 4.4 12.5 3.8 16 1.8 18 0 18-1.8 18-3.8 16-4.4 12.5-5 9-4.6 3.5 0 3.5Z"/>' +
              '<ellipse class="lampe__licht" cx="-1.6" cy="9" rx="1" ry="2.4"/>' +
            "</g>" +
            '<rect class="lampe__fassung" x="-2.6" y="-0.5" width="5.2" height="5" rx="1"/>' +
          "</g>";
        n++;
      }
    }
    const H = durch + 34;
    box.innerHTML =
      '<svg width="' + W + '" height="' + H + '" viewBox="0 -2 ' + W + " " + H + '">' +
        '<defs><filter id="' + filterId + '" x="-1" y="-1" width="3" height="3"><feGaussianBlur stdDeviation="4"/></filter></defs>' +
        '<path class="girlande__draht" d="' + draht + '"/>' + lampen +
      "</svg>";
  }

  function girlanden() {
    girlande("girlande");
    girlande("girlande-fuss", true);
  }

  let groesseTimer;
  window.addEventListener("resize", () => {
    clearTimeout(groesseTimer);
    groesseTimer = setTimeout(girlanden, 150);
  });

  /* ---------- Schneefall ---------- */

  function schneefall() {
    const c = $("schnee");
    if (!c || !c.getContext) return;
    const ctx = c.getContext("2d");
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    let W = 0, H = 0, flocken = [], laeuft = false;

    function neu(irgendwo) {
      const r = Math.random() * 1.7 + 0.6;
      return {
        x: Math.random() * W,
        y: irgendwo ? Math.random() * H : -4,
        r: r,
        v: 0.18 + r * 0.2,
        a: Math.random() * Math.PI * 2,
        w: 0.004 + Math.random() * 0.01,
        o: 0.3 + Math.random() * 0.5
      };
    }

    function groesse() {
      const r = c.parentNode.getBoundingClientRect();
      if (Math.round(r.width) === W && Math.round(r.height) === H) return;
      W = Math.round(r.width);
      H = Math.round(r.height);
      c.width = W * dpr;
      c.height = H * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const anzahl = Math.min(140, Math.round(W * H / 14000));
      flocken = Array.from({ length: anzahl }, () => neu(true));
      if (!LANGSAM) malen();
    }

    function malen() {
      ctx.clearRect(0, 0, W, H);
      ctx.fillStyle = "#fff";
      for (const f of flocken) {
        ctx.globalAlpha = f.o;
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    function schritt() {
      if (document.hidden) { laeuft = false; return; }
      for (const f of flocken) {
        f.y += f.v;
        f.a += f.w;
        f.x += Math.sin(f.a) * 0.35;
        if (f.y > H + 4) Object.assign(f, neu(false));
      }
      malen();
      requestAnimationFrame(schritt);
    }

    function starten() {
      if (laeuft || !LANGSAM) return;
      laeuft = true;
      requestAnimationFrame(schritt);
    }

    groesse();
    if (window.ResizeObserver) new ResizeObserver(groesse).observe(c.parentNode);
    else window.addEventListener("resize", groesse);
    document.addEventListener("visibilitychange", () => { if (!document.hidden) starten(); });
    starten();
  }

  /* ---------- Alles zeichnen ---------- */

  function allesZeichnen(kacheln) {
    document.querySelectorAll('[data-feld="jahr"]').forEach((el) => { el.textContent = Z.jahr; });
    if (kacheln) alleKacheln();
    hinweis();
    zaehler();
    monat();
    $("admin-leiste").hidden = !Z.lehrer;
  }

  girlanden();
  schneefall();
  alleKacheln();
  allesZeichnen(false);

  laden().then(() => allesZeichnen(true));

  // Neue Einträge der anderen nachladen, solange kein Dialog offen ist
  async function auffrischen() {
    if (document.hidden || karte.open || anmelden.open) return;
    await laden();
    if (!karte.open) allesZeichnen(true);
  }
  setInterval(auffrischen, 120000);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) auffrischen(); });
})();
