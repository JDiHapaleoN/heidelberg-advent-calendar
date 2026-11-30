/* ==========================================================================
   Das Kätzchen: läuft über die Fensterbänke, springt, putzt sich, schläft,
   schnurrt beim Streicheln und kommt zum Mauszeiger, um sich anzuschmiegen.
   Läuft mit requestAnimationFrame und transform (60 fps).
   ========================================================================== */
(function () {
  "use strict";

  const kalender = document.getElementById("kalender");
  const raster = document.getElementById("raster");
  if (!kalender || !raster) return;

  const RUHIG = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const rnd = (a, b) => a + Math.random() * (b - a);
  const klemm = (v, a, b) => Math.max(a, Math.min(b, v));
  const mix = (a, b, u) => a + (b - a) * u;
  const weich = (u) => u * u * (3 - 2 * u);

  /* ---------- Figur ---------- */

  const box = document.createElement("div");
  box.className = "kater";
  box.setAttribute("aria-hidden", "true");
  box.innerHTML =
    '<svg viewBox="-34 -50 68 54" width="68" height="54">' +
      '<g class="k-dreh"><g class="k-quetsch">' +
        '<ellipse class="k-schatten" cx="0" cy="0.4" rx="15" ry="2"/>' +
        '<line class="k-bein k-bein--fern" data-bein="hf"/><line class="k-bein k-bein--fern" data-bein="vf"/>' +
        '<circle class="k-pfote k-pfote--fern" data-pfote="hf" r="2.4"/><circle class="k-pfote k-pfote--fern" data-pfote="vf" r="2.4"/>' +
        '<g class="k-koerper">' +
          '<g class="k-schwanz">' +
            '<path class="k-schwanz__fell" d="M-14 -15C-22 -15 -27 -22 -25 -31"/>' +
            '<path class="k-schwanz__spitze" d="M-25.4 -27.6C-25.7 -29 -25.6 -30 -25 -31"/>' +
          "</g>" +
          '<ellipse class="k-fell" cx="-1" cy="-15" rx="15.5" ry="8.5"/>' +
          '<ellipse class="k-bauch" cx="1.5" cy="-10.6" rx="10" ry="3.8"/>' +
          '<path class="k-streifen" d="M-10 -23.2q1.8 2.8 0 5.6M-5 -23.9q1.8 2.8 0 5.6M0 -23.7q1.6 2.6 0 5"/>' +
          '<g class="k-kopf">' +
            '<path class="k-fell" d="M7 -31 8.6 -41.6 14 -34.6Z"/><path class="k-ohr" d="M8.7 -33 9.4 -38.4 12.3 -34.5Z"/>' +
            '<path class="k-fell" d="M16 -35 22 -42.6 24.6 -30.6Z"/><path class="k-ohr" d="M17.7 -34.4 21.6 -39.3 23 -31.9Z"/>' +
            '<circle class="k-fell" cx="15" cy="-25" r="10.5"/>' +
            '<path class="k-streifen" d="M12 -35.2v3M15 -35.6v3.4M18 -35.2v3"/>' +
            '<ellipse class="k-wange" cx="9.4" cy="-21.6" rx="2" ry="1.15"/><ellipse class="k-wange" cx="21" cy="-21.6" rx="2" ry="1.15"/>' +
            '<g class="k-auge k-auge--auf">' +
              '<ellipse cx="11.8" cy="-25.4" rx="1.95" ry="2.7"/><ellipse cx="19.2" cy="-25.4" rx="1.95" ry="2.7"/>' +
              '<circle class="k-glanz" cx="12.5" cy="-26.5" r="0.8"/><circle class="k-glanz" cx="19.9" cy="-26.5" r="0.8"/>' +
            "</g>" +
            '<path class="k-auge k-auge--froh" d="M9.9 -25.1Q11.8 -27.5 13.7 -25.1M17.3 -25.1Q19.2 -27.5 21.1 -25.1"/>' +
            '<path class="k-auge k-auge--zu" d="M9.9 -25.6Q11.8 -23.8 13.7 -25.6M17.3 -25.6Q19.2 -23.8 21.1 -25.6"/>' +
            '<path class="k-nase" d="M14.3 -21.9h1.8l-0.9 1.1Z"/>' +
            '<path class="k-mund" d="M13.5 -20.5q0.85 1 1.7 0q0.85 1 1.7 0"/>' +
            '<path class="k-bart" d="M7.6 -22.2 3 -23.2M7.6 -21 3.2 -20.4M22.6 -22.2 27 -23.2M22.6 -21 26.8 -20.4"/>' +
          "</g>" +
          '<path class="k-schal" d="M4.6 -17.4Q11 -13.4 18.6 -16.4L19 -13Q11 -9.8 4.9 -14Z"/>' +
          '<path class="k-schal" d="M7.6 -13.8 11 -13.3 10.4 -6.4 7 -6.7Z"/>' +
          '<path class="k-schal__streifen" d="M7.4 -10.6 10.7 -10.2M7.2 -8.4 10.5 -8.1"/>' +
        "</g>" +
        '<line class="k-bein" data-bein="hn"/><line class="k-bein" data-bein="vn"/>' +
        '<circle class="k-pfote" data-pfote="hn" r="2.6"/><circle class="k-pfote" data-pfote="vn" r="2.6"/>' +
      "</g></g>" +
      '<ellipse class="k-ziel" cx="0" cy="-22" rx="27" ry="23"/>' +
    "</svg>";
  kalender.appendChild(box);

  const $ = (s) => box.querySelector(s);
  const T = {
    dreh: $(".k-dreh"), quetsch: $(".k-quetsch"), koerper: $(".k-koerper"),
    kopf: $(".k-kopf"), schwanz: $(".k-schwanz"), schatten: $(".k-schatten"), ziel: $(".k-ziel"),
    bein: {}, pfote: {}
  };
  ["hf", "vf", "hn", "vn"].forEach((k) => {
    T.bein[k] = $('[data-bein="' + k + '"]');
    T.pfote[k] = $('[data-pfote="' + k + '"]');
  });

  /* ---------- Skelett ---------- */

  const DREH = [-9, -9];      // Drehpunkt des Körpers (Hüfte)
  const HALS = [10, -19];     // Drehpunkt des Kopfes
  const SCHWANZ = [-14, -15]; // Ansatz des Schwanzes
  const HUEFTE = { hf: [-7, -10], hn: [-10.5, -10], vf: [11, -10], vn: [8, -10] };

  function drehe(p, um, grad) {
    const r = grad * Math.PI / 180, c = Math.cos(r), s = Math.sin(r);
    const x = p[0] - um[0], y = p[1] - um[1];
    return [um[0] + x * c - y * s, um[1] + x * s + y * c];
  }

  // Eine Pose besteht nur aus Zahlen, damit sich Übergänge mischen lassen
  function huefte(k, winkel, hub) {
    const h = drehe(HUEFTE[k], DREH, winkel);
    return [h[0], h[1] + hub];
  }

  function pose(z, t, tau) {
    const p = { hub: 0, winkel: 0, kopf: 0, kopfY: 0, schwanz: 6, quetsch: 1, schatten: 1, augen: "auf", fuss: {} };
    const fuesse = (f) => ["hf", "hn", "vf", "vn"].forEach((k) => {
      const h = huefte(k, p.winkel, p.hub);
      p.fuss[k] = f(k, h);
    });

    switch (z) {
      case "laufen": {
        const ph = K.schritt;
        p.hub = -Math.abs(Math.sin(ph)) * 0.9;
        p.winkel = Math.sin(ph * 2) * 1.2;
        p.kopf = Math.sin(ph * 2) * 1.6;
        p.schwanz = 4 + Math.sin(t * 5) * 7;
        fuesse((k, h) => {
          const gegen = k === "hf" || k === "vn" ? Math.PI : 0;
          return [h[0] + Math.sin(ph + gegen) * 4.6, -Math.max(0, Math.cos(ph + gegen)) * 2.5];
        });
        break;
      }
      case "sitzen":
      case "putzen":
      case "schnurren": {
        p.winkel = -26;
        p.hub = 0.6;
        p.kopf = 22 + Math.sin(t * 0.9) * 4;
        p.schwanz = -44 + Math.sin(t * 1.4) * 10;
        fuesse((k, h) => (k[0] === "h" ? [h[0] + 4, 0] : [h[0] + 0.6, 0]));
        if (z === "putzen") {
          p.kopf = 34 + Math.sin(t * 11) * 4;
          p.augen = "zu";
          const h = huefte("vn", p.winkel, p.hub);
          p.fuss.vn = [h[0] + 3.2, h[1] - 5.5 + Math.sin(t * 11) * 1.2];
        }
        if (z === "schnurren") {
          p.augen = "froh";
          p.hub += Math.sin(t * 52) * 0.28;
          p.kopf = 14 + Math.sin(t * 2.2) * 5;
          p.schwanz = -20 + Math.sin(t * 8) * 7;
        }
        break;
      }
      case "reiben": {
        const w = Math.sin(t * 4.2);
        p.winkel = w * 4;
        p.kopf = -8 + w * 9;
        p.augen = "froh";
        p.schwanz = 14 + Math.sin(t * 11) * 5;
        fuesse((k, h) => [h[0] + (k[0] === "h" ? -0.5 : 0.5), 0]);
        break;
      }
      case "hocke":
        p.winkel = 7;
        p.hub = 3;
        p.kopf = -8;
        p.schwanz = 12;
        p.quetsch = 0.9;
        fuesse((k, h) => [h[0], 0]);
        break;
      case "flug": {
        const u = klemm(tau / K.sprung.dauer, 0, 1);
        p.winkel = mix(-16, 16, u);
        p.kopf = mix(-6, 6, u);
        p.schwanz = mix(24, -8, u);
        p.schatten = 0;
        fuesse((k, h) => (k[0] === "h" ? [h[0] - 6, h[1] + 6.5] : [h[0] + 6, h[1] + 6.5]));
        break;
      }
      case "landen":
        p.hub = 2;
        p.winkel = 4;
        p.kopf = -4;
        p.quetsch = mix(0.8, 1, klemm(tau / 0.16, 0, 1));
        fuesse((k, h) => [h[0], 0]);
        break;
      case "schlafen":
        p.hub = 4.6 + Math.sin(t * 2) * 0.45;
        p.kopf = 17;
        p.kopfY = 2.5;
        p.schwanz = -76 + Math.sin(t * 0.8) * 3;
        p.augen = "zu";
        fuesse((k, h) => [h[0] + 2, h[1] + 2.4]);
        break;
      case "strecken": {
        const e = Math.sin(klemm(tau / K.dauer, 0, 1) * Math.PI);
        p.winkel = 17 * e;
        p.hub = -0.4 * e;
        p.kopf = -14 * e;
        p.schwanz = 6 + 26 * e;
        p.augen = e > 0.5 ? "zu" : "auf";
        fuesse((k, h) => (k[0] === "v" ? [h[0] + 8 * e, 0] : [h[0] - 1.5 * e, 0]));
        break;
      }
      default: // stehen
        p.kopf = Math.sin(t * 1.1) * 2.5;
        p.schwanz = 4 + Math.sin(t * 1.6) * 9;
        fuesse((k, h) => [h[0] + (k[0] === "h" ? -0.5 : 0.5), 0]);
    }
    return p;
  }

  function mischPose(a, b, u) {
    const p = { fuss: {}, augen: b.augen };
    ["hub", "winkel", "kopf", "kopfY", "schwanz", "quetsch", "schatten"].forEach((k) => { p[k] = mix(a[k], b[k], u); });
    ["hf", "hn", "vf", "vn"].forEach((k) => { p.fuss[k] = [mix(a.fuss[k][0], b.fuss[k][0], u), mix(a.fuss[k][1], b.fuss[k][1], u)]; });
    return p;
  }

  let letzteAugen = "";
  function zeichnen(p) {
    T.dreh.setAttribute("transform", "scale(" + K.blick + " 1)");
    const sx = 1 + (1 - p.quetsch) * 0.6;
    T.quetsch.setAttribute("transform", "scale(" + sx.toFixed(3) + " " + p.quetsch.toFixed(3) + ")");
    T.koerper.setAttribute("transform", "translate(0 " + p.hub.toFixed(2) + ") rotate(" + p.winkel.toFixed(2) + " " + DREH + ")");
    T.kopf.setAttribute("transform", "translate(0 " + p.kopfY.toFixed(2) + ") rotate(" + p.kopf.toFixed(2) + " " + HALS + ")");
    T.schwanz.setAttribute("transform", "rotate(" + p.schwanz.toFixed(2) + " " + SCHWANZ + ")");
    T.schatten.setAttribute("opacity", (0.28 * p.schatten).toFixed(2));
    ["hf", "hn", "vf", "vn"].forEach((k) => {
      const h = huefte(k, p.winkel, p.hub);
      const f = p.fuss[k];
      const b = T.bein[k];
      b.setAttribute("x1", h[0].toFixed(2)); b.setAttribute("y1", h[1].toFixed(2));
      b.setAttribute("x2", f[0].toFixed(2)); b.setAttribute("y2", (f[1] - 1.6).toFixed(2));
      T.pfote[k].setAttribute("cx", f[0].toFixed(2)); T.pfote[k].setAttribute("cy", (f[1] - 1.4).toFixed(2));
    });
    const augen = K.blinzeln > 0 && p.augen === "auf" ? "zu" : p.augen;
    if (augen !== letzteAugen) {
      box.classList.toggle("kater--froh", augen === "froh");
      box.classList.toggle("kater--zu", augen === "zu");
      letzteAugen = augen;
    }
    const s = groesse();
    const wackel = K.zustand === "reiben" ? Math.sin(zeit * 4.2) * 1.6 * K.blick : 0;
    box.style.transform = "translate3d(" + (K.x + wackel).toFixed(2) + "px," + K.y.toFixed(2) + "px,0) scale(" + s + ")";
  }

  /* ---------- Fensterbänke ---------- */

  let bank = [];
  function messen() {
    const k = kalender.getBoundingClientRect();
    const liste = [...raster.children].map((li, i) => {
      const r = li.getBoundingClientRect();
      return { i, x0: r.left - k.left, x1: r.right - k.left, y: r.top - k.top - 4 };
    });
    const reihen = [...new Set(liste.map((b) => Math.round(b.y)))].sort((a, b) => a - b);
    liste.forEach((b) => { b.reihe = reihen.indexOf(Math.round(b.y)); });
    reihen.forEach((_, r) => {
      liste.filter((b) => b.reihe === r).sort((a, b) => a.x0 - b.x0).forEach((b, c) => { b.spalte = c; });
    });
    bank = liste;
  }
  function finde(reihe, spalte) {
    const b = bank.find((x) => x.reihe === reihe && x.spalte === spalte);
    return b ? b.i : null;
  }
  function groesse() { return document.documentElement.clientWidth < 600 ? 0.88 : 1.2; }
  function rand() { return 13 * groesse(); }

  /* ---------- Zustand & Plan ---------- */

  const K = {
    bi: 0, x: 0, y: 0, blick: 1,
    zustand: "sitzen", seit: 0, dauer: 3,
    ziel: 0, schritt: 0, sprung: null, plan: [],
    blinzeln: 0, naechstesBlinzeln: 2.5
  };
  let zeit = 0;
  let vorher = null;        // Pose beim Zustandswechsel (zum Überblenden)
  let letzte = null;        // zuletzt gezeichnete Pose

  function setzeZustand(z, dauer) {
    vorher = letzte;
    K.zustand = z;
    K.seit = 0;
    K.dauer = dauer || 0;
  }

  function naechster() {
    if (K.plan.length) { ausfuehren(K.plan.shift()); return; }
    denken();
  }

  function ausfuehren(s) {
    if (s.art === "laufen") {
      if (Math.abs(s.x - K.x) < 2) { naechster(); return; }
      K.ziel = s.x;
      K.blick = s.x > K.x ? 1 : -1;
      setzeZustand("laufen");
    } else if (s.art === "sprung") {
      const nach = bank[s.nach];
      const von = [K.x, K.y], zu = [s.x, nach.y];
      const dx = zu[0] - von[0], dy = zu[1] - von[1];
      const hoch = dy < 0 ? -dy / 2 + 26 * groesse() : 18 * groesse();
      K.sprung = { von, zu, nach: s.nach, hoch, dauer: 0.34 + Math.hypot(dx, dy) / 760 };
      if (Math.abs(dx) > 3) K.blick = dx > 0 ? 1 : -1;
      setzeZustand("hocke", 0.17);
    } else {
      if (s.blick) K.blick = s.blick;
      setzeZustand(s.art, s.dauer);
    }
  }

  // Weg von Fensterbank a zu b: Schritt für Schritt zum Nachbarfenster
  function geheZu(b, x, danach) {
    K.plan = [];
    let cur = K.bi, curX = K.x;
    for (let n = 0; n < 14 && cur !== b; n++) {
      const A = bank[cur], B = bank[b];
      let nx;
      if (A.reihe !== B.reihe) {
        const r = A.reihe + Math.sign(B.reihe - A.reihe);
        nx = finde(r, A.spalte + Math.sign(B.spalte - A.spalte));
        if (nx == null) nx = finde(r, A.spalte);
      } else {
        nx = finde(A.reihe, A.spalte + Math.sign(B.spalte - A.spalte));
      }
      if (nx == null) break;
      const N = bank[nx], m = rand();
      let ab, an;
      if (N.reihe === A.reihe) {
        const rechts = N.spalte > A.spalte;
        ab = rechts ? A.x1 - m : A.x0 + m;
        an = rechts ? N.x0 + m : N.x1 - m;
      } else if (N.spalte === A.spalte) {
        an = klemm(curX, N.x0 + m, N.x1 - m);
        ab = klemm(an, A.x0 + m, A.x1 - m);
      } else {
        const rechts = N.spalte > A.spalte;
        ab = rechts ? A.x1 - m : A.x0 + m;
        an = rechts ? N.x0 + m * 1.3 : N.x1 - m * 1.3;
      }
      K.plan.push({ art: "laufen", x: ab }, { art: "sprung", nach: nx, x: an });
      cur = nx; curX = an;
    }
    const Z = bank[cur];
    K.plan.push({ art: "laufen", x: klemm(x, Z.x0 + rand(), Z.x1 - rand()) });
    if (danach) K.plan.push(danach);
    naechster();
  }

  let letzteZuwendung = -100;
  function denken() {
    const r = Math.random();
    const B = bank[K.bi];
    if (r < 0.36) {
      const kandidaten = bank.filter((b) => b.i !== K.bi && Math.abs(b.reihe - B.reihe) <= 1 && Math.abs(b.spalte - B.spalte) <= 2);
      const z = kandidaten[Math.floor(Math.random() * kandidaten.length)] || B;
      geheZu(z.i, rnd(z.x0, z.x1), Math.random() < 0.6 ? { art: "sitzen", dauer: rnd(2.5, 5) } : { art: "stehen", dauer: rnd(1, 2.2) });
    } else if (r < 0.5) {
      geheZu(K.bi, rnd(B.x0, B.x1), { art: "stehen", dauer: rnd(0.8, 1.8) });
    } else if (r < 0.66) {
      ausfuehren({ art: "sitzen", dauer: rnd(3, 6) });
    } else if (r < 0.77) {
      K.plan = [{ art: "putzen", dauer: rnd(2.4, 3.8) }, { art: "sitzen", dauer: rnd(1, 2) }];
      ausfuehren({ art: "sitzen", dauer: 0.5 });
    } else if (r < 0.85) {
      ausfuehren({ art: "strecken", dauer: 1.8 });
    } else if (r < 0.93 && zeit - letzteZuwendung > 25) {
      K.plan = [{ art: "strecken", dauer: 1.6 }];
      ausfuehren({ art: "schlafen", dauer: rnd(8, 14) });
    } else {
      const heute = raster.querySelector(".platz--heute");
      const i = heute ? [...raster.children].indexOf(heute) : -1;
      if (i >= 0 && i !== K.bi) geheZu(i, rnd(bank[i].x0, bank[i].x1), { art: "sitzen", dauer: rnd(4, 7) });
      else ausfuehren({ art: "sitzen", dauer: rnd(2, 4) });
    }
  }

  /* ---------- Herzen, Zzz, Miau ---------- */

  function kopfPunkt() {
    const s = groesse();
    return [K.x + 14 * s * K.blick, K.y - 36 * s];
  }

  function teilchen(klasse, html, x, y) {
    const e = document.createElement("span");
    e.className = klasse;
    e.innerHTML = html;
    e.style.left = x + "px";
    e.style.top = y + "px";
    e.style.setProperty("--dx", rnd(-14, 14).toFixed(1) + "px");
    e.addEventListener("animationend", () => e.remove());
    kalender.appendChild(e);
    if (RUHIG) setTimeout(() => e.remove(), 1200);
  }
  const HERZ = '<svg viewBox="0 0 20 18"><path d="M10 17.5C4 13 0 9.6 0 5.4 0 2.4 2.3 0 5.2 0 7.2 0 9 1.1 10 2.8 11 1.1 12.8 0 14.8 0 17.7 0 20 2.4 20 5.4 20 9.6 16 13 10 17.5Z"/></svg>';
  function herz() { const p = kopfPunkt(); teilchen("kater-herz", HERZ, p[0] + rnd(-6, 6), p[1]); }
  function zzz() { const p = kopfPunkt(); teilchen("kater-z", "z", p[0] + 4 * K.blick, p[1] - 2); }
  function miau() {
    const p = kopfPunkt();
    box.parentNode.querySelectorAll(".kater-blase").forEach((e) => e.remove());
    teilchen("kater-blase", "Miau!", p[0], p[1] - 16);
  }

  /* ---------- Streicheln & Mauszeiger ---------- */

  let gestreichelt = false, losgelassen = 0;
  const zeiger = { x: 0, y: 0, drin: false, bewegt: 0, maus: false };

  function inDerLuft() { return K.zustand === "hocke" || K.zustand === "flug" || K.zustand === "landen"; }

  T.ziel.addEventListener("pointerenter", (e) => {
    if (e.pointerType !== "mouse") return;
    gestreichelt = true;
    letzteZuwendung = zeit;
    if (inDerLuft()) return;
    K.plan = [];
    if (K.zustand === "schlafen") { K.plan = [{ art: "schnurren" }]; ausfuehren({ art: "strecken", dauer: 1.4 }); return; }
    if (K.zustand !== "schnurren") ausfuehren({ art: "schnurren" });
  });
  T.ziel.addEventListener("pointerleave", () => { gestreichelt = false; losgelassen = zeit; });

  T.ziel.addEventListener("click", (e) => {
    e.stopPropagation();
    letzteZuwendung = zeit;
    miau();
    for (let i = 0; i < 3; i++) setTimeout(herz, i * 140);
    if (RUHIG || inDerLuft()) return;
    K.plan = [{ art: "schnurren", dauer: 2.2 }];
    ausfuehren({ art: "sprung", nach: K.bi, x: K.x });
  });

  document.addEventListener("pointermove", (e) => {
    zeiger.maus = e.pointerType === "mouse";
    if (!zeiger.maus) return;
    const k = kalender.getBoundingClientRect();
    const x = e.clientX - k.left, y = e.clientY - k.top;
    const drin = x >= 0 && y >= -40 && x <= k.width && y <= k.height;
    if (Math.hypot(x - zeiger.x, y - zeiger.y) > 6) zeiger.bewegt = zeit;
    zeiger.x = x; zeiger.y = y; zeiger.drin = drin;
  }, { passive: true });

  function naechsteBank(x, y) {
    let best = null, d = Infinity;
    bank.forEach((b) => {
      const dx = x < b.x0 ? b.x0 - x : x > b.x1 ? x - b.x1 : 0;
      const dy = y < b.y ? (b.y - y) * 1.6 : Math.max(0, y - (b.y + (b.x1 - b.x0) * 1.2)) + (y - b.y) * 0.2;
      const dd = dx + dy;
      if (dd < d) { d = dd; best = b; }
    });
    return best;
  }

  // Zeiger ist dicht beim Kätzchen: daneben, darüber oder auf seinem Fenster darunter
  function nahAmZeiger(puffer) {
    const s = groesse();
    return Math.abs(zeiger.x - K.x) < (58 + puffer) * s &&
      zeiger.y > K.y - (70 + puffer) * s && zeiger.y < K.y + (150 + puffer) * s;
  }

  let letzteVerfolgung = -100;
  function zeigerPruefen() {
    if (!zeiger.drin || !zeiger.maus || gestreichelt || inDerLuft()) return;
    if (K.zustand === "reiben" || K.zustand === "schlafen") return;
    const ruhig = zeit - zeiger.bewegt;

    if (nahAmZeiger(0) && ruhig > 0.35) {
      K.plan = [];
      K.blick = zeiger.x >= K.x ? 1 : -1;
      letzteZuwendung = zeit;
      ausfuehren({ art: "reiben" });
      return;
    }
    if (ruhig > 0.9 && !nahAmZeiger(30) && zeit - letzteVerfolgung > 3) {
      const b = naechsteBank(zeiger.x, zeiger.y);
      if (!b) return;
      letzteVerfolgung = zeit;
      const seite = Math.sign(zeiger.x - (b.x0 + b.x1) / 2) || 1;
      geheZu(b.i, zeiger.x - 24 * groesse() * seite, { art: "sitzen", dauer: 2 });
    }
  }

  /* ---------- Schleife ---------- */

  function tick(dt) {
    zeit += dt;
    K.seit += dt;

    K.naechstesBlinzeln -= dt;
    if (K.naechstesBlinzeln <= 0) { K.blinzeln = 0.13; K.naechstesBlinzeln = rnd(2.2, 5.5); }
    if (K.blinzeln > 0) K.blinzeln -= dt;

    zeigerPruefen();

    switch (K.zustand) {
      case "laufen": {
        const tempo = 54 * groesse();
        const d = K.ziel - K.x;
        const s = Math.min(Math.abs(d), tempo * dt);
        K.x += Math.sign(d) * s;
        K.schritt += (s / (9 * groesse())) * Math.PI;
        if (Math.abs(K.ziel - K.x) < 0.5) { K.x = K.ziel; naechster(); }
        break;
      }
      case "hocke":
        if (K.seit >= K.dauer) setzeZustand("flug");
        break;
      case "flug": {
        const S = K.sprung, u = klemm(K.seit / S.dauer, 0, 1);
        K.x = mix(S.von[0], S.zu[0], u);
        K.y = mix(S.von[1], S.zu[1], u) - S.hoch * 4 * u * (1 - u);
        if (u >= 1) {
          K.bi = S.nach;
          K.x = S.zu[0];
          K.y = bank[K.bi].y;
          setzeZustand("landen", 0.17);
        }
        break;
      }
      case "schnurren":
        if (Math.random() < dt * 1.6) herz();
        if (!gestreichelt && (K.dauer ? K.seit > K.dauer : zeit - losgelassen > 0.8)) naechster();
        break;
      case "reiben": {
        if (Math.random() < dt * 1.3) herz();
        if (Math.abs(zeiger.x - K.x) > 6) K.blick = zeiger.x >= K.x ? 1 : -1;
        if (!zeiger.drin || !nahAmZeiger(30) || gestreichelt) naechster();
        break;
      }
      case "schlafen":
        if (Math.random() < dt * 0.7) zzz();
        if (K.seit > K.dauer) naechster();
        break;
      default:
        if (K.dauer && K.seit > K.dauer) naechster();
    }

    const ziel = pose(K.zustand, zeit, K.seit);
    const u = vorher ? weich(klemm(K.seit / 0.2, 0, 1)) : 1;
    const p = u < 1 ? mischPose(vorher, ziel, u) : ziel;
    letzte = p;
    zeichnen(p);
  }

  /* ---------- Start ---------- */

  function start() {
    messen();
    if (!bank.length) return;
    const b = bank[0];
    K.bi = 0;
    K.x = b.x0 + (b.x1 - b.x0) * 0.4;
    K.y = b.y;
    letzte = pose(RUHIG ? "schlafen" : "sitzen", 0, 0);
    if (RUHIG) { K.zustand = "schlafen"; zeichnen(letzte); return; }
    K.zustand = "sitzen";
    K.dauer = 2.5;
    zeichnen(letzte);
    schleife();
  }

  let sichtbar = true, laeuft = false, vorige = 0;
  function bild(jetzt) {
    if (!sichtbar || document.hidden) { laeuft = false; return; }
    const dt = Math.min(0.05, (jetzt - vorige) / 1000 || 0.016);
    vorige = jetzt;
    tick(dt);
    requestAnimationFrame(bild);
  }
  function schleife() {
    if (laeuft || RUHIG) return;
    laeuft = true;
    vorige = performance.now();
    requestAnimationFrame(bild);
  }

  // Bei Größenänderung Fensterbänke neu vermessen und das Kätzchen mitnehmen
  function neuVermessen() {
    const alt = bank[K.bi];
    const anteil = alt ? (K.x - alt.x0) / Math.max(1, alt.x1 - alt.x0) : 0.5;
    messen();
    const b = bank[K.bi] || bank[0];
    if (!b) return;
    if (inDerLuft()) { K.plan = []; K.zustand = "stehen"; K.dauer = 1; K.seit = 0; }
    K.x = klemm(b.x0 + anteil * (b.x1 - b.x0), b.x0 + rand(), b.x1 - rand());
    K.y = b.y;
    K.plan = K.plan.filter((s) => s.art !== "laufen" && s.art !== "sprung");
    if (RUHIG) zeichnen(letzte);
  }
  if (window.ResizeObserver) new ResizeObserver(neuVermessen).observe(raster);
  else window.addEventListener("resize", neuVermessen);

  if (window.IntersectionObserver) {
    new IntersectionObserver((e) => {
      sichtbar = e[0].isIntersecting;
      if (sichtbar) schleife();
    }).observe(kalender);
  }
  document.addEventListener("visibilitychange", () => { if (!document.hidden) schleife(); });

  if (document.readyState === "complete") start();
  else window.addEventListener("load", start);
})();
