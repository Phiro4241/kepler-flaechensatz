/* Die interaktive Animation („Labor“): Bahn, Flächen, Bedienung.
   Alles, was man sieht, wird aus dem Zustand z (vor allem z.zeit) berechnet.
   Abspielen, Schritt und Schieberegler verändern nur z.zeit. */
(function () {
  "use strict";

  var P = window.Physik;
  var labor = document.querySelector(".labor");
  var svg = document.getElementById("buehne");
  if (!P || !labor || !svg) return;

  var T = P.UMLAUFZEIT;
  var NS = "http://www.w3.org/2000/svg";
  var BASIS = 1 / 1.5; // Monate pro Sekunde bei Tempo 1× (ein Umlauf = 18 s)
  var ZEITRAFFER = 6; // so viel schneller läuft die Zeit zwischen A und B
  var V_SKALA = 90; // km/s für die volle Tempo-Skala
  var EPS = 1e-6;

  var reduziert = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  var z = {
    modus: "vergleich", // vergleich | tempo | umlauf
    art: "nacheinander", // nacheinander | gleichzeitig
    e: 0.6,
    dauer: 1,
    startA: -0.5,
    startB: 5.5,
    anzahl: 12,
    tempo: 1,
    zeit: -0.5,
    laeuft: false,
    ziel: null,
    umrundet: false,
  };

  /* ---------- Hilfen ---------- */
  function $(sel) { return labor.querySelector(sel); }
  function $$(sel) { return Array.prototype.slice.call(labor.querySelectorAll(sel)); }

  function zahl(x, stellen) {
    return x.toLocaleString("de-DE", { minimumFractionDigits: stellen, maximumFractionDigits: stellen });
  }

  function dauerText(d) {
    if (Math.abs(d - 0.5) < EPS) return "½ Monat";
    if (Math.abs(d - 1) < EPS) return "1 Monat";
    if (Math.abs(d - 1.5) < EPS) return "1,5 Monate";
    return zahl(d, 0) + " Monate";
  }

  function el(name, attrs, eltern) {
    var n = document.createElementNS(NS, name);
    for (var k in attrs) if (Object.prototype.hasOwnProperty.call(attrs, k)) n.setAttribute(k, attrs[k]);
    if (eltern) eltern.appendChild(n);
    return n;
  }

  function setze(n, attrs) {
    for (var k in attrs) if (Object.prototype.hasOwnProperty.call(attrs, k)) n.setAttribute(k, attrs[k]);
  }

  /* ---------- Zeitachse je Modus ---------- */
  function gleichzeitig() { return z.modus === "vergleich" && z.art === "gleichzeitig"; }
  function nacheinander() { return z.modus === "vergleich" && z.art === "nacheinander"; }

  function bereich() {
    if (gleichzeitig()) return [0, z.dauer];
    if (z.modus === "vergleich") return [z.startA, z.startA + T];
    return [0, T];
  }

  /* Hier hält die Wiedergabe von selbst an (null = läuft endlos) */
  function ende() {
    if (gleichzeitig()) return z.dauer;
    if (z.modus === "vergleich") return z.startB + z.dauer;
    if (z.modus === "umlauf") return T;
    return null;
  }

  function imZeitraffer(t) {
    return nacheinander() && t >= z.startA + z.dauer - EPS && t < z.startB - EPS;
  }

  function schrittZiel(t) {
    if (gleichzeitig()) {
      var q = z.dauer / 4;
      return Math.min(z.dauer, (Math.floor(t / q + EPS) + 1) * q);
    }
    if (z.modus === "vergleich") return t < z.startA + z.dauer - EPS ? z.startA + z.dauer : z.startB + z.dauer;
    if (z.modus === "tempo") return (Math.floor(t / 0.5 + EPS) + 1) * 0.5;
    var d = T / z.anzahl;
    return Math.min(T, (Math.floor(t / d + EPS) + 1) * d);
  }

  /* ---------- Geometrie: Physik-Koordinaten → Bildschirm ---------- */
  var g = { w: 300, h: 200, s: 100, mx: 150, my: 100 };

  function geometrie() {
    var box = svg.getBoundingClientRect();
    var w = Math.max(200, Math.round(box.width));
    var h = Math.max(140, Math.round(box.height));
    var b = P.halbachseB(z.e);
    var rand = Math.max(16, Math.min(w, h) * 0.075);
    g.w = w;
    g.h = h;
    g.s = Math.min((w - 2 * rand) / 2, (h - 2 * rand) / (2 * b));
    g.mx = w / 2;
    g.my = h / 2;
    svg.setAttribute("viewBox", "0 0 " + w + " " + h);
    g.fs = Math.max(12, Math.min(15.5, w / 46));
    svg.style.setProperty("--fs", g.fs + "px");
    svg.style.setProperty("--fs-gross", Math.round(g.fs * 1.25) + "px");
  }

  /* Perihel links, Bewegung gegen den Uhrzeigersinn (wie von Norden gesehen) */
  function bx(x) { return g.mx - (x + z.e) * g.s; }
  function by(y) { return g.my + y * g.s; }

  function punkt(t) {
    var s = P.zustand(t, z.e);
    return { x: bx(s.x), y: by(s.y), r: s.r, v: s.v, rx: -s.richtung.x, ry: s.richtung.y };
  }

  function sektorPfad(t1, t2) {
    if (t2 - t1 < 1e-9) return "";
    var pts = P.sektorPolygon(t1, t2, z.e);
    var d = "M" + bx(pts[0][0]).toFixed(1) + " " + by(pts[0][1]).toFixed(1);
    for (var i = 1; i < pts.length; i++) d += "L" + bx(pts[i][0]).toFixed(1) + " " + by(pts[i][1]).toFixed(1);
    return d + "Z";
  }

  function flaeche(t1, t2) {
    return t2 - t1 < 1e-9 ? 0 : P.polygonFlaeche(P.sektorPolygon(t1, t2, z.e));
  }

  function weg(t1, t2) {
    return t2 - t1 < 1e-9 ? 0 : P.weglaenge(t1, t2, z.e);
  }

  /* ---------- Aufbau der Bühne (bei Wechsel von Modus, Form, Größe) ---------- */
  var n = {}; // Verweise auf SVG-Elemente
  var cache = {}; // vorberechnete Werte

  function aufbauen() {
    geometrie();
    while (svg.firstChild) svg.removeChild(svg.firstChild);
    n = {};

    var defs = el("defs", {}, svg);
    var grad = el("radialGradient", { id: "sonnenschein" }, defs);
    el("stop", { offset: "0", "stop-color": "#ffc857", "stop-opacity": "0.55" }, grad);
    el("stop", { offset: "0.45", "stop-color": "#ffb02e", "stop-opacity": "0.16" }, grad);
    el("stop", { offset: "1", "stop-color": "#ffb02e", "stop-opacity": "0" }, grad);

    var b = P.halbachseB(z.e);
    var xP = bx(1 - z.e);
    var xA = bx(-1 - z.e);
    var xS = bx(0);

    el("line", { class: "b-achse", x1: xA, y1: g.my, x2: xP, y2: g.my }, svg);
    el("ellipse", { class: "b-bahn", cx: g.mx, cy: g.my, rx: g.s, ry: b * g.s }, svg);

    n.ebeneFlaechen = el("g", {}, svg);
    n.ebeneUmrisse = el("g", {}, svg);
    n.ebeneMarken = el("g", {}, svg);
    n.ebeneZeiger = el("g", {}, svg);

    // Beschriftung Perihel / Aphel mit senkrechter Hinweislinie
    var hText = g.my - b * g.s * 0.86;
    el("line", { class: "b-achse", x1: xP, y1: hText + 6, x2: xP, y2: g.my - 5 }, svg);
    el("line", { class: "b-achse", x1: xA, y1: hText + 6, x2: xA, y2: g.my - 5 }, svg);
    el("text", { class: "b-text", x: xP - 2, y: hText }, svg).textContent = "Perihel";
    el("text", { class: "b-text", x: xA + 2, y: hText, "text-anchor": "end" }, svg).textContent = "Aphel";

    // Sonne
    el("circle", { class: "b-sonne-schein", cx: xS, cy: g.my, r: 30 }, svg);
    el("circle", { class: "b-sonne", cx: xS, cy: g.my, r: 8.5 }, svg);
    el("text", { class: "b-text b-text-sonne", x: xS + 11, y: g.my - 11 }, svg).textContent = "Sonne";

    n.ebenePlaneten = el("g", {}, svg);
    n.zeitraffer = el("text", { class: "b-text b-zeitraffer", x: g.mx + 0.12 * g.s, y: g.my + b * g.s * 0.5, "text-anchor": "middle" }, svg);

    cache = {};
    if (z.modus === "vergleich") aufbauenVergleich();
    else if (z.modus === "tempo") aufbauenTempo();
    else aufbauenUmlauf();
  }

  function planetErzeugen(klasse) {
    var gruppe = el("g", {}, n.ebenePlaneten);
    var strahl = el("line", { class: "b-fahrstrahl" + (klasse ? " " + klasse : "") }, n.ebeneZeiger);
    var hof = el("circle", { class: "b-planet-hof", r: 11 }, gruppe);
    var kern = el("circle", { class: "b-planet", r: 6.5 }, gruppe);
    return { strahl: strahl, hof: hof, kern: kern };
  }

  function planetSetzen(pl, t) {
    var p = punkt(t);
    setze(pl.strahl, { x1: bx(0), y1: g.my, x2: p.x, y2: p.y });
    setze(pl.hof, { cx: p.x, cy: p.y });
    setze(pl.kern, { cx: p.x, cy: p.y });
    return p;
  }

  function beschriftungFlaeche(t1, t2, buchstabe, klasse) {
    var pts = P.sektorPolygon(t1, t2, z.e);
    // Schwerpunkt des Sektors (Dreiecke ab der Sonne)
    var A = 0, sx = 0, sy = 0;
    for (var i = 1; i < pts.length - 1; i++) {
      var x1 = pts[i][0], y1 = pts[i][1], x2 = pts[i + 1][0], y2 = pts[i + 1][1];
      var a = (x1 * y2 - x2 * y1) / 2;
      A += a;
      sx += (a * (x1 + x2)) / 3;
      sy += (a * (y1 + y2)) / 3;
    }
    var cx = bx(sx / A), cy = by(sy / A);
    // schmaler Keil: Buchstabe daneben setzen
    var p1 = pts[1], p2 = pts[pts.length - 1];
    var winkel = Math.abs(Math.atan2(p1[0] * p2[1] - p2[0] * p1[1], p1[0] * p2[0] + p1[1] * p2[1]));
    if (winkel < 0.7) {
      // Buchstabe neben den Keil setzen, auf die höher liegende Seite
      var dx = cx - bx(0), dy = cy - g.my, len = Math.hypot(dx, dy) || 1;
      var nx = -dy / len, ny = dx / len;
      if (ny > 0) { nx = -nx; ny = -ny; }
      cx += nx * (g.fs + 9);
      cy += ny * (g.fs + 9);
    }
    var t = el("text", { class: "b-text b-text-flaeche " + klasse, x: cx, y: cy + 5, "text-anchor": "middle" }, svg);
    t.textContent = buchstabe;
    return t;
  }

  function aufbauenVergleich() {
    var d = z.dauer;
    cache.voll = (P.ellipsenFlaeche(z.e) * d) / T;
    cache.ellipse = P.ellipsenFlaeche(z.e);
    cache.wegA = weg(z.startA, z.startA + d);
    cache.wegB = weg(z.startB, z.startB + d);
    cache.rA = P.zustand(z.startA + d / 2, z.e).r;
    cache.rB = P.zustand(z.startB + d / 2, z.e).r;

    el("path", { class: "b-umriss b-umriss-a", d: sektorPfad(z.startA, z.startA + d) }, n.ebeneUmrisse);
    el("path", { class: "b-umriss b-umriss-b", d: sektorPfad(z.startB, z.startB + d) }, n.ebeneUmrisse);
    n.flaecheA = el("path", { class: "b-flaeche-a" }, n.ebeneFlaechen);
    n.flaecheB = el("path", { class: "b-flaeche-b" }, n.ebeneFlaechen);
    beschriftungFlaeche(z.startA, z.startA + d, "A", "b-text-a");
    beschriftungFlaeche(z.startB, z.startB + d, "B", "b-text-b");

    n.planet = planetErzeugen("");
    if (gleichzeitig()) {
      n.planet2 = planetErzeugen("b-fahrstrahl-2");
      n.planet.hof.setAttribute("style", "stroke: var(--a)");
      n.planet2.hof.setAttribute("style", "stroke: var(--b)");
    }
  }

  function aufbauenTempo() {
    cache.marken = [];
    for (var k = 0; k < 24; k++) {
      var p = punkt(k * 0.5);
      cache.marken.push(el("circle", { class: "b-marke", cx: p.x, cy: p.y, r: 2.6 }, n.ebeneMarken));
    }
    n.pfeil = el("line", { class: "b-pfeil" }, n.ebeneZeiger);
    n.pfeilSpitze = el("path", { class: "b-pfeilspitze" }, n.ebeneZeiger);
    n.planet = planetErzeugen("");
  }

  function aufbauenUmlauf() {
    var N = z.anzahl, d = T / N;
    cache.sektoren = [];
    cache.flaechen = [];
    cache.wege = [];
    for (var k = 0; k < N; k++) {
      var p = punkt(k * d);
      el("line", { class: "b-speiche", x1: bx(0), y1: g.my, x2: p.x, y2: p.y }, n.ebeneUmrisse);
      cache.sektoren.push(el("path", { class: "b-sektor b-sektor-" + (k % 2) }, n.ebeneFlaechen));
      cache.flaechen.push(flaeche(k * d, (k + 1) * d));
      cache.wege.push(weg(k * d, (k + 1) * d));
    }
    cache.wegMax = Math.max.apply(null, cache.wege);
    cache.wegMin = Math.min.apply(null, cache.wege);
    cache.gezeichnet = -1;
    n.planet = planetErzeugen("");

    var fl = document.getElementById("diagramm-flaeche");
    var wg = document.getElementById("diagramm-weg");
    fl.innerHTML = "";
    wg.innerHTML = "";
    cache.balkenF = [];
    cache.balkenW = [];
    for (var i = 0; i < N; i++) {
      cache.balkenF.push(fl.appendChild(document.createElement("span")));
      cache.balkenW.push(wg.appendChild(document.createElement("span")));
    }
  }

  /* ---------- Zeichnen (jedes Bild) ---------- */
  var ui = {
    play: document.getElementById("knopf-play"),
    playText: $(".play-text"),
    zeit: document.getElementById("zeit"),
    zeitWert: document.getElementById("zeit-wert"),
    erklaerung: document.getElementById("erklaerung"),
    hinweis: document.getElementById("buehne-hinweis"),
    e: document.getElementById("exzentrizitaet"),
    eWert: document.getElementById("e-wert"),
  };

  function zeichne() {
    if (z.modus === "vergleich") zeichneVergleich();
    else if (z.modus === "tempo") zeichneTempo();
    else zeichneUmlauf();

    var br = bereich();
    ui.zeit.min = br[0];
    ui.zeit.max = br[1];
    ui.zeit.value = z.zeit;
    var anteil = ((z.zeit - br[0]) / (br[1] - br[0])) * 100;
    ui.zeit.style.setProperty("--fortschritt", Math.max(0, Math.min(100, anteil)) + "%");
    var rel = z.zeit - br[0];
    var text = zahl(rel, 1) + (Math.abs(rel - 1) < 0.05 ? " Monat" : " Monate");
    if (ui.zeitWert.textContent !== text) ui.zeitWert.textContent = text;
    ui.zeit.setAttribute("aria-valuetext", text);

    n.zeitraffer.textContent = z.laeuft && imZeitraffer(z.zeit) ? "Zeitraffer bis Abschnitt B" : "";

    var satz = erklaerung();
    if (ui.erklaerung.textContent !== satz) ui.erklaerung.textContent = satz;
  }

  var anzeige = {
    fuellA: $('[data-flaeche="a"] .vz-fuellung'),
    fuellB: $('[data-flaeche="b"] .vz-fuellung'),
    prozA: $('[data-flaeche="a"] .vz-prozent'),
    prozB: $('[data-flaeche="b"] .vz-prozent'),
    wegA: $(".vd-weg-a"),
    wegB: $(".vd-weg-b"),
    box: $(".anzeige-vergleich"),
    abstand: $(".mw-abstand"),
    tempo: $(".mw-tempo"),
    tempoFuell: $(".tempo-fuellung"),
  };

  function fortschrittVergleich() {
    var d = z.dauer, eA, eB;
    if (gleichzeitig()) {
      eA = z.startA + z.zeit;
      eB = z.startB + z.zeit;
    } else {
      eA = Math.max(z.startA, Math.min(z.zeit, z.startA + d));
      eB = Math.max(z.startB, Math.min(z.zeit, z.startB + d));
    }
    return { eA: eA, eB: eB };
  }

  function zeichneVergleich() {
    var f = fortschrittVergleich();
    n.flaecheA.setAttribute("d", sektorPfad(z.startA, f.eA));
    n.flaecheB.setAttribute("d", sektorPfad(z.startB, f.eB));

    if (gleichzeitig()) {
      planetSetzen(n.planet, f.eA);
      planetSetzen(n.planet2, f.eB);
    } else {
      planetSetzen(n.planet, z.zeit);
    }

    var fA = flaeche(z.startA, f.eA), fB = flaeche(z.startB, f.eB);
    cache.prozA = (fA / cache.ellipse) * 100;
    cache.prozB = (fB / cache.ellipse) * 100;
    anzeige.fuellA.style.width = Math.min(100, (fA / cache.voll) * 100) + "%";
    anzeige.fuellB.style.width = Math.min(100, (fB / cache.voll) * 100) + "%";
    anzeige.prozA.textContent = zahl(cache.prozA, 1);
    anzeige.prozB.textContent = zahl(cache.prozB, 1);
    anzeige.wegA.textContent = zahl(weg(z.startA, f.eA) * P.AE_IN_MIO_KM, 0) + " Mio. km";
    anzeige.wegB.textContent = zahl(weg(z.startB, f.eB) * P.AE_IN_MIO_KM, 0) + " Mio. km";
    anzeige.box.classList.toggle("ist-fertig", z.zeit >= ende() - EPS);
  }

  function zeichneTempo() {
    var p = planetSetzen(n.planet, z.zeit);
    for (var k = 0; k < cache.marken.length; k++) {
      cache.marken[k].style.display = z.umrundet || k * 0.5 <= z.zeit + EPS ? "" : "none";
    }
    // Geschwindigkeitspfeil: Länge proportional zur Geschwindigkeit
    var L = p.v * 0.0075 * g.s + 6;
    var ex = p.x + p.rx * L, ey = p.y + p.ry * L;
    var sx = p.x + p.rx * 9, sy = p.y + p.ry * 9;
    setze(n.pfeil, { x1: sx, y1: sy, x2: ex - p.rx * 6, y2: ey - p.ry * 6 });
    var nx = -p.ry, ny = p.rx;
    n.pfeilSpitze.setAttribute(
      "d",
      "M" + ex + " " + ey + "L" + (ex - p.rx * 10 + nx * 5.5) + " " + (ey - p.ry * 10 + ny * 5.5) +
        "L" + (ex - p.rx * 10 - nx * 5.5) + " " + (ey - p.ry * 10 - ny * 5.5) + "Z"
    );
    anzeige.abstand.textContent = zahl(p.r * P.AE_IN_MIO_KM, 0);
    anzeige.tempo.textContent = zahl(p.v, 1);
    anzeige.tempoFuell.style.width = Math.min(100, (p.v / V_SKALA) * 100) + "%";
  }

  function zeichneUmlauf() {
    var N = z.anzahl, d = T / N;
    planetSetzen(n.planet, z.zeit);
    for (var k = 0; k < N; k++) {
      var start = k * d, ende_ = Math.min(z.zeit, (k + 1) * d);
      var aktiv = start < z.zeit - 1e-9;
      var voll = z.zeit >= (k + 1) * d - 1e-9;
      // fertige Sektoren nur einmal zeichnen
      if (voll && k <= cache.gezeichnet) continue;
      cache.sektoren[k].setAttribute("d", aktiv ? sektorPfad(start, ende_) : "");
      var fA = aktiv ? (voll ? cache.flaechen[k] : flaeche(start, ende_)) : 0;
      var wA = aktiv ? (voll ? cache.wege[k] : weg(start, ende_)) : 0;
      cache.balkenF[k].style.height = (fA / cache.flaechen[k]) * 100 + "%";
      cache.balkenW[k].style.height = (wA / cache.wegMax) * 100 + "%";
    }
    cache.gezeichnet = -1;
    for (var j = 0; j < N; j++) {
      if (z.zeit >= (j + 1) * d - 1e-9) cache.gezeichnet = j;
      else break;
    }
  }

  /* ---------- Erklärtexte ---------- */
  function lage(r1, r2) {
    if (Math.abs(r1 - r2) < 0.03) return "gleich";
    return r1 < r2 ? "nah" : "fern";
  }

  function ergebnisVergleich() {
    var pA = zahl(cache.prozA, 1), pB = zahl(cache.prozB, 1);
    var satz = "Gleiche Zeit, gleiche Fläche: " + (pA === pB ? "A und B sind je " + pA + " % der Ellipse." : "A hat " + pA + " %, B hat " + pB + " % der Ellipse.");
    var lang = Math.max(cache.wegA, cache.wegB), kurz = Math.min(cache.wegA, cache.wegB);
    var v = lang / kurz;
    if (v >= 1.15) {
      var x = cache.wegA > cache.wegB ? "A" : "B", y = x === "A" ? "B" : "A";
      satz += " Dabei war der Weg in " + x + " " + zahl(v, 1) + "-mal so lang wie in " + y + ".";
    } else if (z.e === 0) {
      satz += " Auf der Kreisbahn sind auch die Wege gleich lang.";
    } else if (z.e < 0.1) {
      satz += " Weil die Bahn fast ein Kreis ist, sind auch die Wege fast gleich lang.";
    } else {
      satz += " Die Wege sind fast gleich lang, weil beide Abschnitte ähnlich weit von der Sonne entfernt sind.";
    }
    return satz;
  }

  function erklaerung() {
    if (z.modus === "vergleich") {
      var d = z.dauer, t = z.zeit;
      if (gleichzeitig()) {
        if (t <= EPS) return "Beide Abschnitte laufen gleichzeitig ab: zweimal derselbe Planet, nur zu verschiedenen Zeitpunkten. Drück auf „Abspielen“.";
        if (t < d - EPS) {
          var v = Math.max(cache.wegA, cache.wegB) / Math.min(cache.wegA, cache.wegB);
          return "Die Uhr läuft für A und B gleich. Achte auf die Balken: Beide Flächen wachsen im selben Tempo" +
            (v >= 1.15 ? ", obwohl ein Planet viel schneller ist." : ".");
        }
        return ergebnisVergleich();
      }
      if (t <= z.startA + EPS) return "Zwei Zeitabschnitte, beide genau " + dauerText(d) + " lang. Drück auf „Abspielen“ und vergleiche die Flächen A und B.";
      var la = lage(cache.rA, cache.rB);
      if (t < z.startA + d - EPS) {
        if (la === "nah") return "Abschnitt A: Der Planet ist nah an der Sonne und schnell. Der Fahrstrahl ist kurz.";
        if (la === "fern") return "Abschnitt A: Der Planet ist weit weg von der Sonne und langsam. Der Fahrstrahl ist lang.";
        return "Abschnitt A: Beide Abschnitte sind etwa gleich weit von der Sonne entfernt.";
      }
      if (t < z.startB - EPS) {
        return z.laeuft ? "Zeitraffer bis Abschnitt B …" : "Abschnitt A ist fertig. Weiter mit „Schritt“ oder „Abspielen“.";
      }
      if (t < z.startB + d - EPS) {
        if (la === "fern") return "Abschnitt B: Der Planet ist nah an der Sonne und schnell. Der Fahrstrahl ist kurz.";
        if (la === "nah") return "Abschnitt B: In Sonnenferne ist der Planet langsam. Dafür ist der Fahrstrahl lang.";
        return "Abschnitt B: Beide Abschnitte sind etwa gleich weit von der Sonne entfernt.";
      }
      return ergebnisVergleich();
    }

    if (z.modus === "tempo") {
      if (z.e === 0) return "Kreisbahn: Der Abstand zur Sonne bleibt gleich, also bleibt auch die Geschwindigkeit gleich.";
      if (z.e < 0.05) return "Fast eine Kreisbahn: Abstand und Geschwindigkeit ändern sich nur ein kleines bisschen.";
      var r = P.zustand(z.zeit, z.e).r;
      if (r < 1 - 0.6 * z.e) return "In Sonnennähe bewegt sich der Planet schneller. Die Punkte liegen weit auseinander.";
      if (r > 1 + 0.6 * z.e) return "In Sonnenferne ist seine Bahngeschwindigkeit geringer. Die Punkte liegen dicht beieinander.";
      var tm = ((z.zeit % T) + T) % T;
      return tm < T / 2 ? "Auf dem Weg weg von der Sonne wird der Planet immer langsamer." : "Auf dem Weg zur Sonne wird der Planet immer schneller.";
    }

    var N = z.anzahl;
    if (z.zeit <= EPS) return "Der Umlauf ist in " + N + " gleich lange Zeitabschnitte geteilt, je " + dauerText(T / N) + ". Drück auf „Abspielen“.";
    if (z.zeit < T - EPS) return "Alle Abschnitte dauern gleich lang. Vergleiche die Wege: Sie sind sehr verschieden, die Flächen aber gleich groß.";
    var p = zahl((cache.flaechen[0] / P.ellipsenFlaeche(z.e)) * 100, 1);
    var satz = "Alle " + N + " Flächen sind gleich groß, je " + p + " % der Ellipse.";
    var v2 = cache.wegMax / cache.wegMin;
    if (v2 >= 1.15) satz += " Die Wege dagegen sind sehr verschieden: Der längste ist " + zahl(v2, 1) + "-mal so lang wie der kürzeste.";
    else satz += " Auf dieser fast runden Bahn sind auch die Wege ähnlich lang.";
    return satz;
  }

  function hinweisText() {
    var e = zahl(z.e, z.e < 0.05 && z.e > 0 ? 3 : 2);
    if (z.e === 0) return "Kreisbahn: Der Planet ist immer gleich weit von der Sonne entfernt.";
    if (z.e < 0.05) return "So ähnlich ist die echte Erdbahn (e = " + e + "): fast ein Kreis, die Sonne sitzt nur knapp neben der Mitte.";
    if (z.e < 0.3) return "Bahn mit e = " + e + ". Zum Vergleich: Die Merkurbahn hat e = 0,21, die Erdbahn e = 0,017.";
    return "Zur Verdeutlichung ist die Bahn stark gestreckt (e = " + e + "). Echte Planetenbahnen sind fast kreisförmig.";
  }

  /* ---------- Wiedergabe ---------- */
  var raf = null, letzte = null;

  function playKnopf() {
    labor.classList.toggle("laeuft", z.laeuft);
    ui.play.setAttribute("aria-label", z.laeuft ? "Pause" : "Abspielen");
    ui.playText.textContent = z.laeuft ? "Pause" : "Abspielen";
  }

  function starten() {
    z.laeuft = true;
    letzte = null;
    playKnopf();
    if (!raf) raf = requestAnimationFrame(tick);
  }

  function anhalten() {
    z.laeuft = false;
    z.ziel = null;
    playKnopf();
  }

  function amEnde() {
    var e = ende();
    return e !== null && z.zeit >= e - EPS;
  }

  function abspielen() {
    if (amEnde()) zuruecksetzen();
    z.ziel = null;
    starten();
  }

  function schritt() {
    if (amEnde()) zuruecksetzen();
    z.ziel = schrittZiel(z.zeit);
    starten();
  }

  function tick(jetzt) {
    if (!z.laeuft) {
      raf = null;
      zeichne();
      return;
    }
    if (letzte === null) letzte = jetzt;
    var dt = Math.min(0.1, (jetzt - letzte) / 1000);
    letzte = jetzt;

    var faktor = imZeitraffer(z.zeit) ? ZEITRAFFER : 1;
    var neu = z.zeit + dt * BASIS * z.tempo * faktor;
    // nicht im Zeitraffer in Abschnitt B hineinschießen
    if (nacheinander() && z.zeit < z.startB - EPS && neu > z.startB) neu = z.startB;

    var stopp = z.ziel !== null ? z.ziel : ende();
    var halt = stopp !== null && neu >= stopp - 1e-9;
    if (halt) neu = stopp;
    z.zeit = neu;

    if (z.modus === "tempo" && z.zeit >= T - 1e-9) {
      z.zeit -= T;
      z.umrundet = true;
    }
    if (halt) anhalten();
    zeichne();
    raf = z.laeuft ? requestAnimationFrame(tick) : null;
  }

  function zuruecksetzen() {
    anhalten();
    z.zeit = bereich()[0];
    z.umrundet = false;
    zeichne();
  }

  /* ---------- Bedienelemente ---------- */
  function sichtbarkeit() {
    $$("[data-nur]").forEach(function (elem) {
      elem.hidden = elem.getAttribute("data-nur") !== z.modus;
    });
    labor.setAttribute("data-modus", z.modus);
    labor.setAttribute("data-art", z.art);
  }

  function radioSetzen(gruppe, attr, wert) {
    gruppe.forEach(function (b) {
      b.setAttribute("aria-checked", String(parseFloat(b.getAttribute(attr)) === wert || b.getAttribute(attr) === wert));
    });
  }

  function neuAufbauen() {
    aufbauen();
    zuruecksetzen();
  }

  var tabs = $$(".modus");
  function modusWaehlen(modus, fokus) {
    z.modus = modus;
    tabs.forEach(function (t) {
      var an = t.getAttribute("data-modus") === modus;
      t.setAttribute("aria-selected", String(an));
      t.tabIndex = an ? 0 : -1;
      if (an) {
        document.getElementById("labor-flaeche").setAttribute("aria-labelledby", t.id);
        if (fokus) t.focus();
      }
    });
    sichtbarkeit();
    neuAufbauen();
  }

  tabs.forEach(function (t, i) {
    t.addEventListener("click", function () { modusWaehlen(t.getAttribute("data-modus")); });
    t.addEventListener("keydown", function (ev) {
      var neu = null;
      if (ev.key === "ArrowRight") neu = tabs[(i + 1) % tabs.length];
      if (ev.key === "ArrowLeft") neu = tabs[(i - 1 + tabs.length) % tabs.length];
      if (ev.key === "Home") neu = tabs[0];
      if (ev.key === "End") neu = tabs[tabs.length - 1];
      if (neu) {
        ev.preventDefault();
        modusWaehlen(neu.getAttribute("data-modus"), true);
      }
    });
  });

  ui.play.addEventListener("click", function () {
    if (z.laeuft) anhalten();
    else abspielen();
  });
  document.getElementById("knopf-zurueck").addEventListener("click", zuruecksetzen);
  document.getElementById("knopf-schritt").addEventListener("click", schritt);

  var tempoKnoepfe = $$("[data-tempo]");
  tempoKnoepfe.forEach(function (b) {
    b.addEventListener("click", function () {
      z.tempo = parseFloat(b.getAttribute("data-tempo"));
      radioSetzen(tempoKnoepfe, "data-tempo", z.tempo);
    });
  });

  ui.zeit.addEventListener("input", function () {
    anhalten();
    z.zeit = parseFloat(ui.zeit.value);
    zeichne();
  });

  var artKnoepfe = $$("[data-art]").filter(function (b) { return b.tagName === "BUTTON"; });
  artKnoepfe.forEach(function (b) {
    b.addEventListener("click", function () {
      z.art = b.getAttribute("data-art");
      artKnoepfe.forEach(function (x) { x.setAttribute("aria-checked", String(x === b)); });
      sichtbarkeit();
      neuAufbauen();
    });
  });

  document.getElementById("knopf-wuerfeln").addEventListener("click", function () {
    var ab = P.zufallsAbschnitte(z.dauer);
    z.startA = ab[0];
    z.startB = ab[1] < ab[0] ? ab[1] + T : ab[1];
    neuAufbauen();
    if (!reduziert) abspielen();
  });

  var dauerKnoepfe = $$("[data-dauer]");
  dauerKnoepfe.forEach(function (b) {
    b.addEventListener("click", function () {
      z.dauer = parseFloat(b.getAttribute("data-dauer"));
      z.startA = -z.dauer / 2;
      z.startB = T / 2 - z.dauer / 2;
      radioSetzen(dauerKnoepfe, "data-dauer", z.dauer);
      neuAufbauen();
    });
  });

  var anzahlKnoepfe = $$("[data-anzahl]");
  anzahlKnoepfe.forEach(function (b) {
    b.addEventListener("click", function () {
      z.anzahl = parseInt(b.getAttribute("data-anzahl"), 10);
      radioSetzen(anzahlKnoepfe, "data-anzahl", z.anzahl);
      neuAufbauen();
    });
  });

  var chips = $$(".chip");
  function formSetzen(e) {
    z.e = Math.round(e * 1000) / 1000;
    ui.e.value = z.e;
    ui.e.style.setProperty("--fortschritt", (z.e / 0.8) * 100 + "%");
    ui.eWert.textContent = "e = " + zahl(z.e, z.e > 0 && z.e < 0.05 ? 3 : 2);
    ui.hinweis.textContent = hinweisText();
    chips.forEach(function (c) {
      c.setAttribute("aria-pressed", String(Math.abs(parseFloat(c.getAttribute("data-e")) - z.e) < 0.0005));
    });
    var laeuft = z.laeuft;
    aufbauen();
    zeichne();
    if (laeuft && !raf) starten();
  }
  ui.e.addEventListener("input", function () { formSetzen(parseFloat(ui.e.value)); });
  chips.forEach(function (c) {
    c.addEventListener("click", function () { formSetzen(parseFloat(c.getAttribute("data-e"))); });
  });

  // Tastatur auf der Bühne
  svg.addEventListener("keydown", function (ev) {
    if (ev.key === " " || ev.key === "k") {
      ev.preventDefault();
      if (z.laeuft) anhalten();
      else abspielen();
    } else if (ev.key === "ArrowRight") {
      ev.preventDefault();
      schritt();
    } else if (ev.key === "Home" || ev.key === "r") {
      ev.preventDefault();
      zuruecksetzen();
    }
  });

  // Größe der Bühne folgt dem Bildschirm
  var letzteBreite = 0;
  function groesse() {
    var w = Math.round(svg.getBoundingClientRect().width);
    if (w === letzteBreite) return;
    letzteBreite = w;
    aufbauen();
    zeichne();
  }
  if ("ResizeObserver" in window) new ResizeObserver(groesse).observe(svg);
  else window.addEventListener("resize", groesse);

  // Außerhalb des Bildschirms anhalten
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(function (eintraege) {
      eintraege.forEach(function (e) {
        if (!e.isIntersecting && z.laeuft) anhalten();
      });
    }, { threshold: 0.05 }).observe(svg);
  }

  /* ---------- Start ---------- */
  sichtbarkeit();
  formSetzen(z.e);
  zuruecksetzen();
  letzteBreite = Math.round(svg.getBoundingClientRect().width);
})();
