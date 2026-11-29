(function () {
  "use strict";

  /* ---------- Daten ---------- */

  var daten = window.KALENDER || { tage: [] };

  // Vorschau aus dem Editor (editor.html → „Vorschau“)
  if (/[?&]vorschau\b/.test(location.search)) {
    try {
      var entwurf = JSON.parse(localStorage.getItem("hd-advent-entwurf"));
      if (entwurf && entwurf.tage) daten = entwurf;
    } catch (e) { /* ignorieren */ }
  }

  var JAHR = Number(daten.jahr) || new Date().getFullYear();
  var SPERRE = Boolean(daten.sperreBisDatum);
  var SPEICHER = "hd-advent-" + JAHR + "-offen";

  var tage = {};
  for (var i = 1; i <= 24; i++) tage[i] = { tag: i };
  (daten.tage || []).forEach(function (t) {
    if (t && t.tag >= 1 && t.tag <= 24) tage[t.tag] = t;
  });

  // Feste, „zufällige“ Reihenfolge wie bei einem echten Adventskalender
  var REIHENFOLGE = [
    7, 15, 1, 22, 10, 18,
    3, 24, 12, 5, 20, 9,
    16, 2, 19, 11, 23, 6,
    13, 21, 8, 17, 4, 14
  ];

  /* ---------- Hilfsfunktionen ---------- */

  function $(id) { return document.getElementById(id); }

  var PFEIL = '<svg class="pfeil" viewBox="0 0 16 12" aria-hidden="true"><path d="M0 6h14.5M9.5 1l5 5-5 5"/></svg>';

  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }

  function leer(s) { return !s || !String(s).trim(); }

  function datum(tag) { return new Date(JAHR, 11, tag); }

  function wochentag(tag, kurz) {
    return datum(tag).toLocaleDateString("de-DE", { weekday: kurz ? "short" : "long" }).replace(".", "");
  }

  function heute() {
    var d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), d.getDate());
  }

  function istHeute(tag) { return heute().getTime() === datum(tag).getTime(); }

  function erlaubt(tag) { return !SPERRE || heute() >= datum(tag); }

  // Adventssonntage und Heiligabend bekommen rote Läden
  function rot(tag) { return tag === 24 || datum(tag).getDay() === 0; }

  function geoeffnet() {
    try { return JSON.parse(localStorage.getItem(SPEICHER)) || []; }
    catch (e) { return []; }
  }

  function merken(tag) {
    var liste = geoeffnet();
    if (liste.indexOf(tag) === -1) {
      liste.push(tag);
      try { localStorage.setItem(SPEICHER, JSON.stringify(liste)); } catch (e) { /* privat */ }
    }
  }

  var meldungTimer;
  function melden(text) {
    var m = $("meldung");
    m.textContent = text;
    m.classList.add("meldung--sichtbar");
    clearTimeout(meldungTimer);
    meldungTimer = setTimeout(function () { m.classList.remove("meldung--sichtbar"); }, 2600);
  }

  function gesperrtMelden(tag, el) {
    melden("Noch etwas Geduld – dieses Fenster öffnet sich am " + tag + ". Dezember.");
    if (el) {
      el.classList.remove("wackeln");
      void el.offsetWidth;
      el.classList.add("wackeln");
    }
  }

  /* ---------- Kopfzeilen-Felder ---------- */

  document.querySelectorAll('[data-feld="jahr"]').forEach(function (el) { el.textContent = JAHR; });
  if (!leer(daten.kurs)) {
    document.querySelectorAll('[data-feld="kurs"]').forEach(function (el) { el.textContent = daten.kurs; });
  }

  /* ---------- Fassade ---------- */

  var raster = $("raster");
  var offen = geoeffnet();
  var plaetze = {};

  REIHENFOLGE.forEach(function (tag) {
    var t = tages(tag);
    var li = document.createElement("li");
    li.className = "platz";
    if (istHeute(tag)) li.classList.add("platz--heute");
    if (rot(tag)) li.classList.add("platz--rot");
    if (!erlaubt(tag)) li.classList.add("platz--gesperrt");
    if (offen.indexOf(tag) !== -1 && erlaubt(tag)) li.classList.add("platz--offen");

    var innen = '<span class="innen__tag">' + tag + "</span>" + PFEIL;
    if (!leer(t.land) || !leer(t.name)) {
      innen +=
        (leer(t.land) ? "" : '<span class="innen__land">' + esc(t.land) + "</span>") +
        (leer(t.name) ? "" : '<span class="innen__name">' + esc(t.name) + "</span>");
    } else {
      innen += '<span class="innen__leer">noch frei</span>';
    }

    li.innerHTML =
      '<button type="button" class="fenster" aria-label="' + tag + '. Dezember öffnen">' +
        '<span class="innen" aria-hidden="true">' + innen + "</span>" +
        '<span class="laden laden--l" aria-hidden="true"><span class="nummer">' + tag +
          (istHeute(tag) ? "<small>Heute</small>" : "") + "</span></span>" +
        '<span class="laden laden--r" aria-hidden="true"></span>' +
      "</button>";

    li.querySelector(".fenster").addEventListener("click", function () { oeffnen(tag); });
    plaetze[tag] = li;
    raster.appendChild(li);
  });

  function tages(tag) { return tage[tag] || { tag: tag }; }

  function oeffnen(tag) {
    var li = plaetze[tag];
    if (!erlaubt(tag)) { gesperrtMelden(tag, li.querySelector(".fenster")); return; }

    if (li.classList.contains("platz--offen")) { karteZeigen(tag); return; }

    li.classList.add("platz--offen");
    merken(tag);
    var langsam = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    setTimeout(function () { karteZeigen(tag); }, langsam ? 700 : 0);
  }

  // Hinweis unter dem Kalender
  (function () {
    var h = $("hinweis");
    var jetzt = heute();
    var tagMs = 864e5;
    if (jetzt < datum(1) && jetzt.getFullYear() === JAHR) {
      var bis = Math.round((datum(1) - jetzt) / tagMs);
      h.textContent = bis === 1
        ? "Morgen ist der 1. Dezember – dann geht es los."
        : "Noch " + bis + " Tage bis zum 1. Dezember.";
    } else if (jetzt.getFullYear() === JAHR && jetzt.getMonth() === 11) {
      var t = jetzt.getDate();
      if (t < 24) {
        var rest = 24 - t;
        h.textContent = "Heute ist der " + t + ". Dezember. Noch " + rest + (rest === 1 ? " Tag" : " Tage") + " bis Heiligabend.";
      } else if (t === 24) {
        h.textContent = "Heiligabend. Frohe Weihnachten!";
      } else {
        h.textContent = "Frohe Weihnachten und einen guten Rutsch ins neue Jahr!";
      }
    } else {
      h.textContent = "Klicken Sie auf ein Fenster, um es zu öffnen.";
    }
  })();

  /* ---------- Plan „Wer schreibt wann?“ ---------- */

  var plan = $("plan");
  for (var d = 1; d <= 24; d++) {
    (function (tag) {
      var t = tages(tag);
      var frei = leer(t.name);
      var li = document.createElement("li");
      li.className = "plan__eintrag" + (frei ? " plan__eintrag--frei" : "");
      li.innerHTML =
        '<button type="button" class="plan__knopf">' +
          '<span class="plan__datum">' + tag + ".</span>" +
          '<span class="plan__wt">' + esc(wochentag(tag, true)) + "</span>" +
          '<span class="plan__name">' + (frei ? "noch frei" : esc(t.name)) + "</span>" +
          '<span class="plan__land">' + esc(t.land || "") + "</span>" +
        "</button>";
      li.querySelector("button").addEventListener("click", function () {
        if (!erlaubt(tag)) { gesperrtMelden(tag); return; }
        plaetze[tag].classList.add("platz--offen");
        merken(tag);
        karteZeigen(tag);
      });
      plan.appendChild(li);
    })(d);
  }

  /* ---------- Karte ---------- */

  var karte = $("karte");
  var aktuell = 1;

  function absaetze(text) {
    return String(text).trim().split(/\n\s*\n/).map(function (p) {
      return "<p>" + esc(p.trim()).replace(/\n/g, "<br>") + "</p>";
    }).join("");
  }

  function karteZeigen(tag) {
    aktuell = tag;
    var t = tages(tag);

    $("karte-tag").textContent = tag;
    $("karte-wochentag").textContent = wochentag(tag);
    karte.classList.toggle("karte--rot", rot(tag));

    var html = "";
    var kicker = [];
    if (!leer(t.land)) kicker.push("<b>" + esc(t.land) + "</b>");
    if (!leer(t.name)) kicker.push("von " + esc(t.name));
    if (kicker.length) html += '<p class="karte__kicker">' + kicker.join(" · ") + "</p>";

    if (leer(t.text)) {
      html += '<h2 class="karte__titel" id="karte-titel">' + esc(leer(t.titel) ? "Bald hier" : t.titel) + "</h2>";
      if (leer(t.name)) {
        html += '<p class="karte__leer">Dieser Tag ist noch frei. Möchten Sie ihn übernehmen? ' +
                "Sagen Sie Ihrer Kursleitung Bescheid.</p>";
      } else {
        html += '<p class="karte__leer">Hier erzählt bald <strong>' + esc(t.name) + "</strong>" +
                (leer(t.land) ? "" : " aus " + esc(t.land)) +
                ", wie man dort Weihnachten oder Neujahr feiert.</p>";
      }
    } else {
      if (!leer(t.titel)) html += '<h2 class="karte__titel" id="karte-titel">' + esc(t.titel) + "</h2>";
      else html += '<h2 class="karte__titel" id="karte-titel">' + tag + ". Dezember</h2>";

      if (!leer(t.gruss)) {
        html += '<div class="karte__gruss">' +
          "<small>Festtagsgruß" + (leer(t.gruss_sprache) ? "" : " auf " + esc(t.gruss_sprache)) + "</small>" +
          "<p>" + esc(t.gruss) + "</p></div>";
      }
      html += '<div class="karte__text">' + absaetze(t.text) + "</div>";
      if (!leer(t.bild)) {
        html += '<figure class="karte__bild"><img src="' + esc(t.bild) + '" alt="' +
          esc(t.bild_text || t.titel || "") + '" loading="lazy">' +
          (leer(t.bild_text) ? "" : "<figcaption>" + esc(t.bild_text) + "</figcaption>") +
          "</figure>";
      }
    }

    $("karte-text").innerHTML = html;
    navSetzen();

    if (!karte.open) karte.showModal();
    karte.querySelector(".karte__inhalt").scrollTop = 0;
  }

  function navSetzen() {
    var zurueck = $("karte-zurueck");
    var weiter = $("karte-weiter");
    zurueck.hidden = aktuell <= 1;
    zurueck.innerHTML = PFEIL + (aktuell - 1) + ". Dezember";
    var naechster = aktuell + 1;
    weiter.hidden = naechster > 24 || !erlaubt(naechster);
    weiter.innerHTML = naechster + ". Dezember" + PFEIL;
  }

  function wechseln(tag) {
    if (tag < 1 || tag > 24 || !erlaubt(tag)) return;
    plaetze[tag].classList.add("platz--offen");
    merken(tag);
    karteZeigen(tag);
  }

  $("karte-zurueck").addEventListener("click", function () { wechseln(aktuell - 1); });
  $("karte-weiter").addEventListener("click", function () { wechseln(aktuell + 1); });
  $("karte-zu").addEventListener("click", function () { karte.close(); });

  // Klick auf den abgedunkelten Hintergrund schließt die Karte
  karte.addEventListener("click", function (e) {
    if (e.target !== karte) return;
    var r = karte.getBoundingClientRect();
    var drinnen = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
    if (!drinnen) karte.close();
  });

  karte.addEventListener("keydown", function (e) {
    if (e.key === "ArrowRight") wechseln(aktuell + 1);
    if (e.key === "ArrowLeft") wechseln(aktuell - 1);
  });

  karte.addEventListener("close", function () {
    var btn = plaetze[aktuell] && plaetze[aktuell].querySelector(".fenster");
    if (btn) btn.focus({ preventScroll: true });
  });

  /* ---------- Zurücksetzen ---------- */

  $("zuruecksetzen").addEventListener("click", function () {
    try { localStorage.removeItem(SPEICHER); } catch (e) { /* egal */ }
    Object.keys(plaetze).forEach(function (k) { plaetze[k].classList.remove("platz--offen"); });
    melden("Alle Fenster sind wieder geschlossen.");
  });
})();
