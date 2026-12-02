/* Erklärgrafiken: Begriffe, Dreieck „kurzer Fahrstrahl – langer Weg“, Anziehungskraft.
   Alle Bahnen werden mit dem Physik-Modul exakt berechnet. */
(function () {
  "use strict";

  var P = window.Physik;
  if (!P) return;
  var NS = "http://www.w3.org/2000/svg";

  function el(name, attrs, eltern, text) {
    var n = document.createElementNS(NS, name);
    for (var k in attrs) if (Object.prototype.hasOwnProperty.call(attrs, k)) n.setAttribute(k, attrs[k]);
    if (text !== undefined) n.textContent = text;
    if (eltern) eltern.appendChild(n);
    return n;
  }

  /* Gemeinsame Ellipsen-Skizze: Perihel links, Bewegung gegen den Uhrzeigersinn */
  function skizze(svg, opt) {
    var e = opt.e, a = opt.a, mx = opt.mx, my = opt.my;
    var b = P.halbachseB(e);
    svg.setAttribute("viewBox", "0 0 " + opt.w + " " + opt.h);
    var k = {
      e: e,
      x: function (x) { return mx - (x + e) * a; },
      y: function (y) { return my + y * a; },
      sonne: { x: mx - e * a, y: my },
    };
    k.punkt = function (t) {
      var s = P.zustand(t, e);
      return { x: k.x(s.x), y: k.y(s.y), v: s.v, rx: -s.richtung.x, ry: s.richtung.y };
    };
    k.sektor = function (t1, t2) {
      return "M" + P.sektorPolygon(t1, t2, e).map(function (p) {
        return k.x(p[0]).toFixed(1) + " " + k.y(p[1]).toFixed(1);
      }).join("L") + "Z";
    };
    if (opt.achse !== false) el("line", { class: "g-achse", x1: mx - a, y1: my, x2: mx + a, y2: my }, svg);
    el("ellipse", { class: "g-bahn", cx: mx, cy: my, rx: a, ry: b * a }, svg);
    return k;
  }

  function pfeil(svg, x1, y1, x2, y2, klasse) {
    var dx = x2 - x1, dy = y2 - y1, l = Math.hypot(dx, dy) || 1;
    var ux = dx / l, uy = dy / l, nx = -uy, ny = ux;
    el("line", { class: klasse, x1: x1, y1: y1, x2: x2 - ux * 8, y2: y2 - uy * 8 }, svg);
    var farbe = klasse.indexOf("kraft") >= 0 ? "var(--sonne)" : "var(--text)";
    el("path", {
      d: "M" + x2 + " " + y2 + "L" + (x2 - ux * 13 + nx * 7) + " " + (y2 - uy * 13 + ny * 7) +
        "L" + (x2 - ux * 13 - nx * 7) + " " + (y2 - uy * 13 - ny * 7) + "Z",
      fill: farbe,
    }, svg);
  }

  /* 1. Begriffe */
  var begriffe = document.getElementById("grafik-begriffe");
  if (begriffe) {
    var k = skizze(begriffe, { e: 0.6, a: 170, mx: 260, my: 168, w: 520, h: 336 });
    var t1 = 1.25, t2 = 2.1;
    el("path", { class: "g-flaeche", d: k.sektor(t1, t2) }, begriffe);
    var pl = k.punkt(t2);
    el("line", { class: "g-fahrstrahl", x1: k.sonne.x, y1: k.sonne.y, x2: pl.x, y2: pl.y }, begriffe);

    // zweiter Brennpunkt
    var f2 = 260 + 0.6 * 170;
    el("path", { class: "g-brennpunkt", d: "M" + (f2 - 6) + " " + (168 - 6) + "l12 12M" + (f2 + 6) + " " + (168 - 6) + "l-12 12" }, begriffe);
    el("text", { class: "g-text", x: f2, y: 168 - 16, "text-anchor": "middle" }, begriffe, "2. Brennpunkt");

    el("circle", { class: "g-sonne", cx: k.sonne.x, cy: k.sonne.y, r: 11 }, begriffe);
    el("text", { class: "g-text g-text-sonne", x: k.sonne.x + 4, y: k.sonne.y - 20, "text-anchor": "middle" }, begriffe, "Sonne (Brennpunkt)");
    el("circle", { class: "g-planet", cx: pl.x, cy: pl.y, r: 9 }, begriffe);
    el("text", { class: "g-text g-text-hell", x: pl.x + 14, y: pl.y + 24 }, begriffe, "Planet");

    // „Fahrstrahl“ an die Linie schreiben
    var mxF = (k.sonne.x + pl.x) / 2, myF = (k.sonne.y + pl.y) / 2;
    el("text", { class: "g-text g-text-hell", x: mxF + 12, y: myF - 2 }, begriffe, "Fahrstrahl");

    // überstrichene Fläche mit Hinweislinie
    var mid = P.zustand((t1 + t2) / 2, 0.6);
    var fx = k.sonne.x + (k.x(mid.x) - k.sonne.x) * 0.62, fy = k.sonne.y + (k.y(mid.y) - k.sonne.y) * 0.62;
    el("line", { class: "g-leit", x1: fx, y1: fy, x2: 40, y2: 312 }, begriffe);
    el("text", { class: "g-text", x: 8, y: 330 }, begriffe, "überstrichene Fläche");

    el("text", { class: "g-text", x: 84, y: 168 + 30, "text-anchor": "end" }, begriffe, "Perihel");
    el("text", { class: "g-text", x: 436, y: 168 + 30 }, begriffe, "Aphel");
  }

  /* 2. Dreieck: Fläche ½ · r · s bleibt gleich */
  var dreieck = document.getElementById("grafik-dreieck");
  var regler = document.getElementById("dreieck-r");
  if (dreieck && regler) {
    var KASTEN = 34, X0 = 40, Y0 = 254;
    dreieck.setAttribute("viewBox", "0 0 330 290");
    for (var i = 0; i <= 7; i++) {
      el("line", { class: "g-raster", x1: X0 + i * KASTEN, y1: Y0, x2: X0 + i * KASTEN, y2: Y0 - 6.5 * KASTEN }, dreieck);
    }
    for (var j = 0; j <= 6; j++) {
      el("line", { class: "g-raster", x1: X0, y1: Y0 - j * KASTEN, x2: X0 + 7 * KASTEN, y2: Y0 - j * KASTEN }, dreieck);
    }
    var flaecheD = el("path", { class: "g-dreieck" }, dreieck);
    var basis = el("line", { class: "g-fahrstrahl" }, dreieck);
    var wegLinie = el("line", { class: "g-weg" }, dreieck);
    el("circle", { class: "g-sonne", cx: X0, cy: Y0, r: 10 }, dreieck);
    el("text", { class: "g-text g-text-sonne", x: X0, y: Y0 + 30, "text-anchor": "middle" }, dreieck, "Sonne");
    var rText = el("text", { class: "g-text g-text-hell", "text-anchor": "middle" }, dreieck, "r");
    var sText = el("text", { class: "g-text g-text-a" }, dreieck, "s");
    var planetD = el("circle", { class: "g-planet", r: 8 }, dreieck);

    var rWert = document.getElementById("dreieck-r-wert");
    var sWert = document.getElementById("dreieck-s-wert");

    var zeichneDreieck = function () {
      var r = parseFloat(regler.value), s = 12 / r;
      var px = X0 + r * KASTEN, qy = Y0 - s * KASTEN;
      flaecheD.setAttribute("d", "M" + X0 + " " + Y0 + "L" + px + " " + Y0 + "L" + px + " " + qy + "Z");
      basis.setAttribute("x1", X0); basis.setAttribute("y1", Y0);
      basis.setAttribute("x2", px); basis.setAttribute("y2", Y0);
      wegLinie.setAttribute("x1", px); wegLinie.setAttribute("y1", Y0);
      wegLinie.setAttribute("x2", px); wegLinie.setAttribute("y2", qy);
      planetD.setAttribute("cx", px); planetD.setAttribute("cy", qy);
      rText.setAttribute("x", (X0 + px) / 2); rText.setAttribute("y", Y0 + 24);
      sText.setAttribute("x", px + 12); sText.setAttribute("y", (Y0 + qy) / 2 + 7);
      rWert.textContent = r.toLocaleString("de-DE", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
      sWert.textContent = s.toLocaleString("de-DE", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
      regler.style.setProperty("--fortschritt", ((r - 2) / 4) * 100 + "%");
      regler.setAttribute("aria-valuetext", "r = " + rWert.textContent + " Kästchen, s = " + sWert.textContent + " Kästchen");
    };
    regler.addEventListener("input", zeichneDreieck);
    zeichneDreieck();
  }

  /* 3. Anziehungskraft: zieht mit (schneller) oder bremst (langsamer) */
  var kraft = document.getElementById("grafik-kraft");
  if (kraft) {
    var kk = skizze(kraft, { e: 0.6, a: 170, mx: 260, my: 178, w: 520, h: 380 });
    el("circle", { class: "g-sonne", cx: kk.sonne.x, cy: kk.sonne.y, r: 11 }, kraft);
    el("text", { class: "g-text g-text-sonne", x: kk.sonne.x, y: kk.sonne.y + 32, "text-anchor": "middle" }, kraft, "Sonne");

    [
      { t: 9.4, text: "wird schneller", dx: 16, dy: -16, anker: "start" },
      { t: 2.6, text: "wird langsamer", dx: -8, dy: 36, anker: "end" },
    ].forEach(function (f) {
      var p = kk.punkt(f.t);
      var L = 34 + p.v * 1.8;
      pfeil(kraft, p.x, p.y, p.x + p.rx * L, p.y + p.ry * L, "g-pfeil-tempo");
      var dx = kk.sonne.x - p.x, dy = kk.sonne.y - p.y, l = Math.hypot(dx, dy);
      pfeil(kraft, p.x, p.y, p.x + (dx / l) * 66, p.y + (dy / l) * 66, "g-pfeil-kraft");
      el("circle", { class: "g-planet", cx: p.x, cy: p.y, r: 9 }, kraft);
      el("text", { class: "g-text g-text-hell", x: p.x + f.dx, y: p.y + f.dy, "text-anchor": f.anker }, kraft, f.text);
    });
  }

  /* Für das Quiz: kleine Skizze mit zwei gleich großen Flächen */
  window.KeplerGrafik = {
    zweiFlaechen: function (svg) {
      var q = skizze(svg, { e: 0.6, a: 170, mx: 210, my: 150, w: 420, h: 300, achse: false });
      el("path", { class: "g-flaeche", d: q.sektor(-0.8, 0.2) }, svg);
      el("path", { class: "g-flaeche-b", d: q.sektor(7.4, 8.4) }, svg);
      el("circle", { class: "g-sonne", cx: q.sonne.x, cy: q.sonne.y, r: 9 }, svg);
      var a = P.zustand(-0.3, 0.6), b = P.zustand(7.9, 0.6);
      el("text", { class: "g-text g-text-a", x: q.sonne.x + (q.x(a.x) - q.sonne.x) * 0.55 - 6, y: q.sonne.y + (q.y(a.y) - q.sonne.y) * 0.55 + 7, "text-anchor": "middle" }, svg, "A");
      el("text", { class: "g-text g-text-b", x: q.sonne.x + (q.x(b.x) - q.sonne.x) * 0.62 + 14, y: q.sonne.y + (q.y(b.y) - q.sonne.y) * 0.62 + 2, "text-anchor": "middle" }, svg, "B");
    },
  };
})();
