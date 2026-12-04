/* Live-Animationen für die Präsentation (Canvas).

   Jede Szene zeichnet in logischen Pixeln (w × h) und wird aus der Zeit
   berechnet: Bild f = Sekunden · 30, in Schleife. Alle Bahnen kommen aus
   physik.js (Kepler-Gleichung), die Flächenwerte werden gemessen.

   Nur die Szenen der sichtbaren Folie laufen. Bei „Bewegung reduzieren“
   steht jede Szene als Standbild und startet erst per Klick. */
(function () {
  "use strict";
  var P = window.Physik;
  var F = {
    nacht: "#0a1330", karte: "#0c1738", linie: "#26386a", linieHell: "#3a5089",
    text: "#e9eef8", text2: "#a8b4d2", sonne: "#ffc857", a: "#ff8461", b: "#3fd8c4",
    umlauf: "#a898ff", planet: "#dde8ff", bahn: "#7f93c8", erde: "#6fb3ff",
  };
  var BPS = 30; // Bilder pro Sekunde der Szenen-Zeitpläne
  var ctx = null;

  var zahl = function (x, n) { return x.toLocaleString("de-DE", { minimumFractionDigits: n, maximumFractionDigits: n }); };
  var clamp = function (x, a, b) { return Math.max(a, Math.min(b, x)); };
  var ease = function (u) { return 0.5 - 0.5 * Math.cos(Math.PI * clamp(u, 0, 1)); };
  var mod = function (x, m) { return ((x % m) + m) % m; };

  /* ---------- Zeichenhelfer ---------- */
  function text(t, x, y, o) {
    o = o || {};
    var px = o.px || 24, gewicht = o.gewicht || 500;
    ctx.font = gewicht + " " + px + "px Archivo, system-ui, sans-serif";
    if ("fontStretch" in ctx) ctx.fontStretch = o.breit ? "expanded" : "normal";
    ctx.textAlign = o.anker || "left";
    ctx.textBaseline = "alphabetic";
    if (o.halo) { ctx.lineWidth = 6; ctx.strokeStyle = "rgba(12,23,56,0.95)"; ctx.lineJoin = "round"; ctx.strokeText(t, x, y); }
    ctx.fillStyle = o.farbe || F.text;
    ctx.fillText(t, x, y);
  }

  function rundRechteck(x, y, w, h, r) {
    ctx.beginPath();
    if (ctx.roundRect) { ctx.roundRect(x, y, w, h, r); return; }
    var rr = Array.isArray(r) ? r[0] : r;
    ctx.moveTo(x + rr, y); ctx.arcTo(x + w, y, x + w, y + h, rr); ctx.arcTo(x + w, y + h, x, y + h, rr);
    ctx.arcTo(x, y + h, x, y, rr); ctx.arcTo(x, y, x + w, y, rr); ctx.closePath();
  }

  function karte(w, h) {
    rundRechteck(1, 1, w - 2, h - 2, 22);
    ctx.fillStyle = F.karte; ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = F.linie; ctx.stroke();
  }

  function kreis(x, y, r, farbe) { ctx.fillStyle = farbe; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); }

  function sonne(x, y, r) {
    var g = ctx.createRadialGradient(x, y, 0, x, y, r * 3.6);
    g.addColorStop(0, "rgba(255,200,87,0.55)"); g.addColorStop(0.45, "rgba(255,176,46,0.16)"); g.addColorStop(1, "rgba(255,176,46,0)");
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r * 3.6, 0, Math.PI * 2); ctx.fill();
    kreis(x, y, r, F.sonne);
  }

  function pfeil(x1, y1, x2, y2, farbe, breite) {
    breite = breite || 4;
    var dx = x2 - x1, dy = y2 - y1, l = Math.hypot(dx, dy) || 1, ux = dx / l, uy = dy / l, nx = -uy, ny = ux;
    var k = Math.min(16, l * 0.6);
    ctx.lineWidth = breite; ctx.lineCap = "round"; ctx.strokeStyle = farbe;
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2 - ux * k * 0.8, y2 - uy * k * 0.8); ctx.stroke();
    ctx.fillStyle = farbe; ctx.beginPath(); ctx.moveTo(x2, y2);
    ctx.lineTo(x2 - ux * k + nx * k * 0.55, y2 - uy * k + ny * k * 0.55);
    ctx.lineTo(x2 - ux * k - nx * k * 0.55, y2 - uy * k - ny * k * 0.55); ctx.closePath(); ctx.fill();
  }

  function balken(x, y, w, h, anteil, farbe, rahmen) {
    rundRechteck(x, y, w, h, h / 2); ctx.fillStyle = "rgba(255,255,255,0.07)"; ctx.fill();
    if (anteil > 0.002) { rundRechteck(x, y, Math.max(h, w * Math.min(anteil, 1)), h, h / 2); ctx.fillStyle = farbe; ctx.fill(); }
    if (rahmen) { rundRechteck(x - 4, y - 4, w + 8, h + 8, (h + 8) / 2); ctx.lineWidth = 3; ctx.strokeStyle = rahmen; ctx.stroke(); }
  }

  /* Bahn in Bildkoordinaten: Perihel links, Bewegung gegen den Uhrzeigersinn.
     s = große Halbachse in Pixeln, (cx, cy) = Mittelpunkt der Ellipse. */
  function bahn(e, cx, cy, s) {
    var b = Math.sqrt(1 - e * e);
    var X = function (x) { return cx - (x + e) * s; }, Y = function (y) { return cy + y * s; };
    var o = { e: e, b: b, s: s, cx: cx, cy: cy, X: X, Y: Y, sonne: { x: X(0), y: Y(0) } };
    o.punkt = function (t) {
      var z = P.zustand(t, e);
      return { x: X(z.x), y: Y(z.y), v: z.v, r: z.r, rx: -z.richtung.x, ry: z.richtung.y };
    };
    o.pfad = function (t1, t2) {
      var pts = P.sektorPolygon(t1, t2, e);
      ctx.beginPath();
      pts.forEach(function (p, i) { if (i) ctx.lineTo(X(p[0]), Y(p[1])); else ctx.moveTo(X(p[0]), Y(p[1])); });
      ctx.closePath();
    };
    o.ellipse = function (farbe, breite) {
      ctx.beginPath(); ctx.ellipse(cx, cy, s, b * s, 0, 0, Math.PI * 2);
      ctx.lineWidth = breite || 2.5; ctx.strokeStyle = farbe || F.bahn; ctx.stroke();
    };
    o.achse = function () {
      ctx.save(); ctx.setLineDash([4, 7]); ctx.lineWidth = 1.5; ctx.strokeStyle = F.linieHell;
      ctx.beginPath(); ctx.moveTo(cx - s, cy); ctx.lineTo(cx + s, cy); ctx.stroke(); ctx.restore();
    };
    o.sektor = function (t1, t2, fuell, rand, alpha) {
      if (t2 - t1 < 1e-6) return;
      ctx.globalAlpha = alpha === undefined ? 1 : alpha;
      o.pfad(t1, t2); ctx.fillStyle = fuell; ctx.fill();
      if (rand) { ctx.lineWidth = 2; ctx.lineJoin = "round"; ctx.strokeStyle = rand; ctx.stroke(); }
      ctx.globalAlpha = 1;
    };
    o.umriss = function (t1, t2, farbe) {
      ctx.save(); ctx.setLineDash([6, 6]); o.pfad(t1, t2); ctx.lineWidth = 2; ctx.strokeStyle = farbe; ctx.stroke(); ctx.restore();
    };
    o.sonneZeichnen = function (r) { sonne(o.sonne.x, o.sonne.y, r || 13); };
    o.planetZeichnen = function (t, opt) {
      opt = opt || {};
      var p = o.punkt(t), r = opt.r || 9;
      if (opt.strahl !== false) {
        ctx.lineWidth = 3; ctx.lineCap = "round"; ctx.strokeStyle = "rgba(233,238,248,0.95)";
        ctx.beginPath(); ctx.moveTo(o.sonne.x, o.sonne.y); ctx.lineTo(p.x, p.y); ctx.stroke();
      }
      ctx.lineWidth = 2.5; ctx.strokeStyle = "rgba(221,232,255,0.4)"; ctx.beginPath(); ctx.arc(p.x, p.y, r + 6, 0, Math.PI * 2); ctx.stroke();
      kreis(p.x, p.y, r, opt.farbe || F.planet);
      ctx.lineWidth = 2.5; ctx.strokeStyle = F.nacht; ctx.stroke();
      return p;
    };
    return o;
  }

  /* ---------- Szenen ---------- */
  var S = {};

  /* Titel: ein Umlauf, die 12 Monatsflächen färben sich abwechselnd ein */
  S.titel = {
    w: 900, h: 700, frames: 240, standbild: 215,
    zeichne: function (f) {
      var o = bahn(0.6, 470, 350, 380);
      var umlauf = 200, t = f < umlauf ? (f / umlauf) * 12 : 12;
      var alpha = f < umlauf + 20 ? 1 : 1 - (f - umlauf - 20) / 20;
      for (var k = 0; k < 12; k++) {
        var bis = Math.min(t, k + 1);
        if (bis > k) o.sektor(k, bis, k % 2 ? "rgba(63,216,196,0.42)" : "rgba(255,132,97,0.48)", k % 2 ? "rgba(63,216,196,0.9)" : "rgba(255,132,97,0.9)", alpha);
      }
      o.ellipse("#8a9dd0", 2.5); o.sonneZeichnen(14);
      o.planetZeichnen(f < umlauf ? t : 0);
    },
  };

  /* Begriffe: Fahrstrahl wischt mit, die Fläche des letzten Monats wandert mit.
     Ihre Größe wird laufend gemessen und bleibt immer 8,3 %. */
  S.begriffe = {
    w: 840, h: 720, frames: 480, standbild: 120,
    zeichne: function (f) {
      var W = this.w, e = 0.6;
      karte(W, this.h);
      var o = bahn(e, 440, 345, 300);
      var t = 0.6 + (f / this.frames) * 12; // 12 Monate in 16 s
      o.achse(); o.ellipse("#8a9dd0", 3);
      o.sektor(t - 1, t, "rgba(255,132,97,0.45)", F.a);
      // Perihel und Aphel
      kreis(o.cx - o.s, o.cy, 6, F.text2); kreis(o.cx + o.s, o.cy, 6, F.text2);
      text("Perihel", o.cx - o.s - 14, o.cy + 8, { px: 24, farbe: F.text2, anker: "right" });
      text("Aphel", o.cx + o.s + 14, o.cy + 8, { px: 24, farbe: F.text2 });
      o.sonneZeichnen(14);
      var pl = o.planetZeichnen(t, { r: 11 });
      text("Sonne", o.sonne.x, o.sonne.y - 30, { px: 24, gewicht: 600, farbe: F.sonne, anker: "center", halo: true });
      // Beschriftungen folgen dem Planeten
      var mx = (o.sonne.x + pl.x) / 2, my = (o.sonne.y + pl.y) / 2;
      var nx = -(pl.y - o.sonne.y), ny = pl.x - o.sonne.x, nl = Math.hypot(nx, ny) || 1;
      var seite = ny / nl < 0 ? 1 : -1; // Beschriftung auf der Außenseite der Fläche
      text("Fahrstrahl", mx + (seite * nx / nl) * 26, my + (seite * ny / nl) * 26 + 8, { px: 24, gewicht: 600, anker: "center", halo: true });
      var aussen = Math.hypot(pl.x - o.cx, pl.y - o.cy) || 1;
      text("Planet", pl.x + ((pl.x - o.cx) / aussen) * 46, pl.y + ((pl.y - o.cy) / aussen) * 40 + 8, { px: 24, gewicht: 600, anker: "center", halo: true });
      // Messwert unten
      var anteil = P.polygonFlaeche(P.sektorPolygon(t - 1, t, e)) / P.ellipsenFlaeche(e);
      rundRechteck(40, 640, 26, 26, 6); ctx.fillStyle = "rgba(255,132,97,0.6)"; ctx.fill();
      text("überstrichene Fläche in 1 Monat:", 80, 662, { px: 26, gewicht: 600, farbe: F.a });
      text(zahl(anteil * 100, 1) + " %", W - 40, 662, { px: 30, gewicht: 650, anker: "right", breit: true });
      text("Bahn stark gestreckt dargestellt", 40, 52, { px: 20, farbe: F.text2 });
    },
  };

  /* Vergleich: A in Sonnennähe, Zeitraffer, B in Sonnenferne, Ergebnis */
  S.vergleich = {
    w: 1120, h: 720, frames: 260, standbild: 200,
    zeichne: function (f) {
      karte(this.w, this.h);
      var e = 0.6, o = bahn(e, 370, 395, 300);
      var A0 = -0.5, B0 = 5.5, D = 1, t, phase;
      if (f < 20) { t = A0; phase = "start"; }
      else if (f < 75) { t = A0 + ((f - 20) / 55) * D; phase = "A"; }
      else if (f < 110) { t = A0 + D + ease((f - 75) / 35) * (B0 - A0 - D); phase = "raffer"; }
      else if (f < 165) { t = B0 + ((f - 110) / 55) * D; phase = "B"; }
      else if (f < 240) { t = B0 + D; phase = "fertig"; }
      else { t = B0 + D + ease((f - 240) / 20) * (12 + A0 - B0 - D); phase = "zurueck"; }
      var alpha = phase === "zurueck" ? 1 - (f - 240) / 20 : 1;
      var eA = clamp(t, A0, A0 + D), eB = phase === "zurueck" ? B0 + D : clamp(t, B0, B0 + D);

      o.achse(); o.ellipse();
      o.umriss(A0, A0 + D, "rgba(255,132,97,0.8)"); o.umriss(B0, B0 + D, "rgba(63,216,196,0.8)");
      o.sektor(A0, eA, "rgba(255,132,97,0.55)", F.a, alpha);
      o.sektor(B0, eB, "rgba(63,216,196,0.5)", F.b, alpha);
      o.sonneZeichnen(12);
      text("A", o.X(0.2), o.Y(0) + 11, { px: 30, gewicht: 700, farbe: F.a, anker: "center", breit: true, halo: true });
      text("B", o.X(-1.05), o.Y(0) - 26, { px: 30, gewicht: 700, farbe: F.b, anker: "center", breit: true, halo: true });
      text("Sonne", o.sonne.x + 16, o.sonne.y + 36, { px: 20, gewicht: 600, farbe: F.sonne, halo: true });
      o.planetZeichnen(t);

      var kopf = { start: "Zwei Zeitabschnitte, beide genau 1 Monat", A: "Abschnitt A: nah an der Sonne", raffer: "Zeitraffer bis Abschnitt B …", B: "Abschnitt B: weit weg von der Sonne", fertig: "Gleiche Zeit, gleiche Fläche!", zurueck: "Gleiche Zeit, gleiche Fläche!" }[phase];
      var ok = phase === "fertig" || phase === "zurueck";
      text(kopf, 40, 56, { px: 28, gewicht: 650, farbe: ok ? F.sonne : F.text, breit: true });

      var ell = P.ellipsenFlaeche(e), voll = ell / 12;
      var fA = eA > A0 ? P.polygonFlaeche(P.sektorPolygon(A0, eA, e)) : 0;
      var fB = eB > B0 ? P.polygonFlaeche(P.sektorPolygon(B0, eB, e)) : 0;
      var wA = eA > A0 ? P.weglaenge(A0, eA, e) * P.AE_IN_MIO_KM : 0;
      var wB = eB > B0 ? P.weglaenge(B0, eB, e) * P.AE_IN_MIO_KM : 0;
      var x0 = 720;
      text("Überstrichene Fläche", x0, 170, { px: 22, farbe: F.text2 });
      text("(Anteil an der ganzen Ellipse)", x0, 198, { px: 18, gewicht: 400, farbe: F.text2 });
      [["A", fA, wA, F.a, 260], ["B", fB, wB, F.b, 400]].forEach(function (z) {
        text(z[0], x0, z[4] + 24, { px: 34, gewicht: 700, farbe: z[3], breit: true });
        balken(x0 + 48, z[4], 200, 26, (z[1] / voll) * alpha, z[3], ok ? "rgba(110,231,160,0.75)" : null);
        text(zahl((z[1] / ell) * 100 * alpha, 1) + " %", 1086, z[4] + 24, { px: 32, gewicht: 650, anker: "right" });
        text("Weg: " + zahl(z[2] * alpha, 0) + " Mio. km", x0 + 48, z[4] + 66, { px: 20, farbe: z[3] });
      });
      text("Dauer je Abschnitt: 1 Monat", x0, 560, { px: 22, gewicht: 600 });
      if (phase === "raffer") text("Zeitraffer", o.cx + 40, o.cy + 150, { px: 22, gewicht: 600, farbe: F.text2, anker: "center" });
      text("Bahn zur Verdeutlichung stark gestreckt", x0, 680, { px: 16, gewicht: 400, farbe: F.text2 });
    },
  };

  /* Umlauf: 12 gleich lange Monate, gleich große Flächen, verschiedene Wege */
  S.umlauf = {
    w: 920, h: 720, frames: 300, standbild: 250,
    zeichne: function (f) {
      karte(this.w, this.h);
      var e = 0.6, o = bahn(e, 460, 285, 262), umlauf = 200, start = 15, k;
      var t = f < start ? 0 : f < start + umlauf ? ((f - start) / umlauf) * 12 : 12;
      var alpha = f < 280 ? 1 : 1 - (f - 280) / 20;
      for (k = 0; k < 12; k++) {
        var p = o.punkt(k);
        ctx.save(); ctx.setLineDash([3, 6]); ctx.strokeStyle = "rgba(168,152,255,0.5)"; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(o.sonne.x, o.sonne.y); ctx.lineTo(p.x, p.y); ctx.stroke(); ctx.restore();
      }
      var flaechen = [], wege = [], wMax = 0;
      for (k = 0; k < 12; k++) {
        var bis = Math.min(t, k + 1);
        var voll = P.polygonFlaeche(P.sektorPolygon(k, k + 1, e));
        wMax = Math.max(wMax, P.weglaenge(k, k + 1, e));
        if (bis > k) {
          o.sektor(k, bis, k % 2 ? "rgba(168,152,255,0.28)" : "rgba(168,152,255,0.6)", "rgba(168,152,255,0.95)", alpha);
          flaechen.push(P.polygonFlaeche(P.sektorPolygon(k, bis, e)) / voll); wege.push(P.weglaenge(k, bis, e));
        } else { flaechen.push(0); wege.push(0); }
      }
      o.ellipse(); o.sonneZeichnen(11);
      o.planetZeichnen(f < start + umlauf ? t : 0);
      var monat = Math.min(12, Math.floor(t) + 1);
      var fertig = f >= start + umlauf;
      text(f < start ? "Ein Umlauf = 12 gleich lange Monate" : !fertig ? "Monat " + monat + " von 12" : "Alle 12 Flächen sind gleich groß!", 36, 52, { px: 26, gewicht: 650, farbe: fertig ? F.sonne : F.text, breit: true });
      [["Fläche je Monat", 40, flaechen.map(function (x) { return x * 0.8; })], ["Weg je Monat", 490, wege.map(function (x) { return x / wMax; })]].forEach(function (d, j) {
        text(d[0], d[1], 590, { px: 20, gewicht: 600, farbe: F.text2 });
        var bw = 28, gap = 5, hMax = 90, yb = 700;
        ctx.strokeStyle = F.linieHell; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(d[1], yb + 1); ctx.lineTo(d[1] + 12 * (bw + gap) - gap, yb + 1); ctx.stroke();
        d[2].forEach(function (v, i) {
          var h = hMax * v * alpha; if (h <= 0.5) return;
          ctx.fillStyle = j === 0 ? (i % 2 ? "rgba(168,152,255,0.65)" : F.umlauf) : (i % 2 ? "rgba(168,180,210,0.6)" : F.text2);
          rundRechteck(d[1] + i * (bw + gap), yb - h, bw, h, [4, 4, 0, 0]); ctx.fill();
        });
      });
    },
  };

  /* Tempo: Geschwindigkeitspfeil, Zeitmarken jeden halben Monat, Messwerte */
  S.tempo = {
    w: 1120, h: 720, frames: 290, standbild: 160,
    zeichne: function (f) {
      karte(this.w, this.h);
      var e = 0.6, o = bahn(e, 370, 395, 300), umlauf = 250, t0 = 6;
      var t = f < umlauf ? t0 + (f / umlauf) * 12 : t0 + 12;
      var alpha = f < umlauf + 25 ? 1 : 1 - (f - umlauf - 25) / 15;
      o.achse(); o.ellipse(); o.sonneZeichnen(12);
      text("Sonne", o.sonne.x + 16, o.sonne.y + 36, { px: 20, gewicht: 600, farbe: F.sonne, halo: true });
      text("Perihel", o.X(1 - e) - 4, o.cy - o.b * o.s * 0.9, { px: 20, farbe: F.text2 });
      text("Aphel", o.X(-1 - e) + 4, o.cy - o.b * o.s * 0.9, { px: 20, farbe: F.text2, anker: "right" });
      ctx.globalAlpha = clamp(alpha, 0, 1);
      for (var k = 0; k * 0.5 <= t - t0 + 1e-6; k++) { var m = o.punkt(t0 + k * 0.5); kreis(m.x, m.y, 5, F.text); }
      ctx.globalAlpha = 1;
      var p = o.planetZeichnen(t);
      var L = 14 + p.v * 2.1;
      pfeil(p.x + p.rx * 16, p.y + p.ry * 16, p.x + p.rx * (16 + L), p.y + p.ry * (16 + L), F.text, 4.5);
      var tm = mod(t, 12), kopf;
      if (p.r < 0.6) kopf = "Nah an der Sonne: am schnellsten";
      else if (p.r > 1.45) kopf = "Weit weg von der Sonne: am langsamsten";
      else kopf = tm > 6 ? "Auf dem Weg zur Sonne: wird schneller" : "Auf dem Weg weg: wird langsamer";
      text(kopf, 40, 56, { px: 28, gewicht: 650, breit: true });
      var x0 = 780;
      text("Abstand zur Sonne", x0, 190, { px: 22, farbe: F.text2 });
      text(zahl(p.r * P.AE_IN_MIO_KM, 0) + " Mio. km", x0, 234, { px: 36, gewicht: 650 });
      text("Geschwindigkeit", x0, 320, { px: 22, farbe: F.text2 });
      text(zahl(p.v, 1) + " km/s", x0, 364, { px: 36, gewicht: 650 });
      balken(x0, 386, 280, 18, p.v / 65, p.v > 35 ? F.a : F.b);
      kreis(x0 + 8, 476, 6, F.text);
      text("Position jeden halben Monat", x0 + 24, 484, { px: 20, farbe: F.text2 });
      text("Punkte weit auseinander = schnell", x0, 530, { px: 20, farbe: F.text2 });
      text("Punkte dicht beieinander = langsam", x0, 560, { px: 20, farbe: F.text2 });
      text("Bahn zur Verdeutlichung stark gestreckt", x0, 680, { px: 16, gewicht: 400, farbe: F.text2 });
    },
  };

  /* Erde: Bahn fast ein Kreis, Perihel Anfang Januar */
  S.erde = {
    w: 464, h: 300, frames: 360, standbild: 40,
    zeichne: function (f) {
      var o = bahn(0.0167, 232, 150, 92);
      o.ellipse("#8a9dd0", 2.5); o.sonneZeichnen(12);
      var jan = o.punkt(0), jul = o.punkt(6);
      kreis(jan.x, jan.y, 4, F.text2); kreis(jul.x, jul.y, 4, F.text2);
      text("Januar:", jan.x - 18, jan.y - 4, { px: 22, gewicht: 600, anker: "right" });
      text("schnell", jan.x - 18, jan.y + 22, { px: 22, gewicht: 600, farbe: F.a, anker: "right" });
      text("Juli:", jul.x + 18, jul.y - 4, { px: 22, gewicht: 600 });
      text("langsamer", jul.x + 18, jul.y + 22, { px: 22, gewicht: 600, farbe: F.b });
      var p = o.punkt((f / this.frames) * 12);
      kreis(p.x, p.y, 11, F.erde);
      ctx.lineWidth = 2.5; ctx.strokeStyle = F.karte; ctx.stroke();
    },
  };

  /* Komet: Bahn wie der Halleysche Komet (e = 0,967) – rast an der Sonne vorbei */
  S.komet = {
    w: 464, h: 300, frames: 300, standbild: 292,
    zeichne: function (f) {
      var o = bahn(0.967, 232, 135, 208);
      o.ellipse("#8a9dd0", 2.5); o.sonneZeichnen(11);
      var t = 6 + (f / this.frames) * 12; // Start in Sonnenferne
      var p = o.punkt(t);
      var dx = p.x - o.sonne.x, dy = p.y - o.sonne.y, d = Math.hypot(dx, dy) || 1;
      var schweif = clamp(80 - d * 0.25, 12, 70); // Schweif zeigt von der Sonne weg, nah an der Sonne länger
      var g = ctx.createLinearGradient(p.x, p.y, p.x + (dx / d) * schweif, p.y + (dy / d) * schweif);
      g.addColorStop(0, "rgba(221,232,255,0.85)"); g.addColorStop(1, "rgba(221,232,255,0)");
      ctx.strokeStyle = g; ctx.lineWidth = 6; ctx.lineCap = "round";
      ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x + (dx / d) * schweif, p.y + (dy / d) * schweif); ctx.stroke();
      kreis(p.x, p.y, 8, F.planet);
      text("nah: rasend schnell", 14, 266, { px: 22, gewicht: 600, farbe: F.a });
      text("weit weg: kriecht", 450, 266, { px: 22, gewicht: 600, farbe: F.b, anker: "right" });
    },
  };

  /* Satellit auf elliptischer Bahn um einen Planeten */
  S.satellit = {
    w: 464, h: 300, frames: 240, standbild: 100,
    zeichne: function (f) {
      var a = 140, o = bahn(0.5, 190 + 0.5 * a, 138, a);
      o.ellipse("#8a9dd0", 2.5);
      var px = o.sonne.x, py = o.sonne.y;
      var g = ctx.createRadialGradient(px - 12, py - 12, 6, px, py, 44);
      g.addColorStop(0, "#7fc4ff"); g.addColorStop(1, "#2a5fb8");
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(px, py, 38, 0, Math.PI * 2); ctx.fill();
      var s = o.punkt((f / this.frames) * 12);
      var w = Math.atan2(s.ry, s.rx);
      ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(w + Math.PI / 2);
      ctx.fillStyle = F.planet; ctx.fillRect(-22, -3, 44, 6);
      kreis(0, 0, 9, F.text2);
      ctx.restore();
      text("nah: schnell", 14, 290, { px: 20, gewicht: 600, farbe: F.a });
      text("weit weg: langsam", 450, 290, { px: 20, gewicht: 600, farbe: F.b, anker: "right" });
    },
  };

  /* Zusammenfassung: 12 gleich große Flächen, der Planet läuft darüber */
  S.zwoelf = {
    w: 520, h: 700, frames: 360, standbild: 60,
    zeichne: function (f) {
      karte(this.w, this.h);
      var o = bahn(0.6, 260, 300, 215);
      for (var k = 0; k < 12; k++) o.sektor(k, k + 1, k % 2 ? "rgba(168,152,255,0.3)" : "rgba(168,152,255,0.62)", "rgba(168,152,255,0.95)");
      o.ellipse(); o.sonneZeichnen(11);
      o.planetZeichnen((f / this.frames) * 12);
      text("12 Monate,", 260, 572, { px: 28, gewicht: 600, anker: "center" });
      text("12 gleich große Flächen", 260, 610, { px: 28, gewicht: 600, anker: "center" });
      text("ΔA / Δt = konstant", 260, 660, { px: 28, gewicht: 650, farbe: F.sonne, anker: "center", breit: true });
    },
  };

  /* ---------- Steuerung ---------- */
  var reduziert = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var eintraege = [];
  var letzteZeit = 0;
  var laeuft = false;

  function zeichne(e) {
    ctx = e.ctx;
    ctx.setTransform(e.faktor, 0, 0, e.faktor, 0, 0);
    ctx.clearRect(0, 0, e.s.w, e.s.h);
    ctx.globalAlpha = 1;
    e.s.zeichne(e.f);
  }

  function knopfAktualisieren(e) {
    e.rahmen.classList.toggle("pausiert", e.pausiert);
    e.knopf.setAttribute("aria-label", e.pausiert ? "Animation abspielen" : "Animation anhalten");
    e.knopf.setAttribute("aria-pressed", e.pausiert ? "true" : "false");
  }

  function schleife(jetzt) {
    var dt = Math.min(0.1, (jetzt - letzteZeit) / 1000);
    letzteZeit = jetzt;
    var aktiv = false;
    eintraege.forEach(function (e) {
      if (!e.sichtbar || e.pausiert) return;
      aktiv = true;
      e.f = mod(e.f + dt * BPS, e.s.frames);
      zeichne(e);
    });
    laeuft = aktiv;
    if (aktiv) requestAnimationFrame(schleife);
  }

  function anstossen() {
    if (laeuft) return;
    laeuft = true;
    letzteZeit = performance.now();
    requestAnimationFrame(schleife);
  }

  function umschalten(e) {
    e.pausiert = !e.pausiert;
    knopfAktualisieren(e);
    zeichne(e);
    if (!e.pausiert) anstossen();
  }

  var Szenen = {
    liste: S,
    reduziert: reduziert,

    /* Alle canvas[data-szene] im Bereich vorbereiten */
    einrichten: function (wurzel) {
      wurzel.querySelectorAll("canvas[data-szene]").forEach(function (cv) {
        var s = S[cv.dataset.szene];
        if (!s) return;
        cv.style.width = s.w + "px";
        cv.style.height = s.h + "px";
        var rahmen = document.createElement("div");
        rahmen.className = "szene";
        rahmen.style.width = s.w + "px";
        rahmen.style.height = s.h + "px";
        cv.parentNode.insertBefore(rahmen, cv);
        rahmen.appendChild(cv);
        var knopf = document.createElement("button");
        knopf.type = "button";
        knopf.className = "szene-knopf";
        knopf.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path class="i-play" d="M8 5v14l11-7z"/><path class="i-pause" d="M7 5h4v14H7zM13 5h4v14h-4z"/></svg>';
        rahmen.appendChild(knopf);
        var e = { cv: cv, s: s, ctx: cv.getContext("2d"), faktor: 1, f: reduziert ? s.standbild : 0, pausiert: reduziert, sichtbar: false, rahmen: rahmen, knopf: knopf, folie: cv.closest(".folie") };
        knopf.addEventListener("click", function (ev) { ev.stopPropagation(); umschalten(e); });
        cv.addEventListener("click", function () { umschalten(e); });
        knopfAktualisieren(e);
        eintraege.push(e);
      });
    },

    /* Auflösung an die tatsächliche Darstellungsgröße anpassen (scharf auf Beamer und Retina) */
    aufloesung: function (skala) {
      var f = clamp(skala * (window.devicePixelRatio || 1), 0.5, 3);
      eintraege.forEach(function (e) {
        var w = Math.round(e.s.w * f), h = Math.round(e.s.h * f);
        if (e.cv.width !== w || e.cv.height !== h) { e.cv.width = w; e.cv.height = h; }
        e.faktor = w / e.s.w;
        zeichne(e);
      });
    },

    /* Szenen einer Folie von vorn starten, alle anderen anhalten */
    aktivieren: function (folie) {
      eintraege.forEach(function (e) {
        var an = e.folie === folie;
        if (an && !e.sichtbar) { e.f = reduziert ? e.s.standbild : 0; e.pausiert = reduziert; knopfAktualisieren(e); zeichne(e); }
        e.sichtbar = an;
      });
      anstossen();
    },

    /* Alle Szenen der sichtbaren Folie anhalten oder weiterlaufen lassen */
    alleUmschalten: function () {
      var sichtbare = eintraege.filter(function (e) { return e.sichtbar; });
      if (!sichtbare.length) return;
      var pausieren = sichtbare.some(function (e) { return !e.pausiert; });
      sichtbare.forEach(function (e) { if (e.pausiert !== pausieren) umschalten(e); });
    },

    neuZeichnen: function () { eintraege.forEach(zeichne); },
  };

  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { Szenen.neuZeichnen(); });
  window.FolienSzenen = Szenen;
})();
