/* Bahnberechnung für die Animation – exakt nach Kepler, ohne Näherung.

   Modell: große Halbachse a = 1 AE (Größe der Erdbahn), Umlaufzeit 12 Monate.
   Die Sonne steht im Ursprung (Brennpunkt), das Perihel liegt auf der +x-Achse,
   die Zeit t wird in Monaten ab dem Periheldurchgang gezählt.

   Läuft im Browser (window.Physik) und in Node (require) – ohne Build-Schritt. */
(function (global) {
  "use strict";

  var UMLAUFZEIT = 12; // Monate
  var AE_IN_MIO_KM = 149.6;
  var V_KREIS = 29.78; // km/s: Bahngeschwindigkeit auf einer Kreisbahn mit r = 1 AE

  /* Kepler-Gleichung M = E − e·sin E nach E auflösen (Newton-Verfahren).
     Funktioniert für jedes M (auch < 0 oder > 2π) und liefert ein stetiges E. */
  function loeseKepler(M, e) {
    var E = e < 0.8 ? M : M + 0.85 * e * (Math.sin(M) >= 0 ? 1 : -1);
    for (var i = 0; i < 50; i++) {
      var d = (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E));
      E -= d;
      if (Math.abs(d) < 1e-14) break;
    }
    return E;
  }

  function halbachseB(e) {
    return Math.sqrt(1 - e * e);
  }

  function exzentrischeAnomalie(t, e) {
    return loeseKepler((2 * Math.PI * t) / UMLAUFZEIT, e);
  }

  function ortAusE(E, e) {
    return { x: Math.cos(E) - e, y: halbachseB(e) * Math.sin(E) };
  }

  /* Bahngeschwindigkeit aus dem Abstand r (in AE), Vis-viva-Gleichung */
  function geschwindigkeit(r) {
    return V_KREIS * Math.sqrt(2 / r - 1);
  }

  /* Zustand des Planeten zur Zeit t (Monate seit Perihel) */
  function zustand(t, e) {
    var E = exzentrischeAnomalie(t, e);
    var p = ortAusE(E, e);
    var r = 1 - e * Math.cos(E);
    var b = halbachseB(e);
    // Richtung der Bewegung (Ableitung nach E), normiert
    var dx = -Math.sin(E);
    var dy = b * Math.cos(E);
    var n = Math.hypot(dx, dy) || 1;
    return {
      x: p.x,
      y: p.y,
      r: r,
      E: E,
      v: geschwindigkeit(r),
      richtung: { x: dx / n, y: dy / n },
    };
  }

  /* Punkte entlang der Bahn zwischen t1 und t2 (t2 > t1), gleichmäßig in E verteilt */
  function bogenPunkte(t1, t2, e) {
    var E1 = exzentrischeAnomalie(t1, e);
    var E2 = exzentrischeAnomalie(t2, e);
    var n = Math.max(2, Math.ceil(Math.abs(E2 - E1) / 0.02));
    var punkte = [];
    for (var i = 0; i <= n; i++) {
      var p = ortAusE(E1 + ((E2 - E1) * i) / n, e);
      punkte.push([p.x, p.y]);
    }
    return punkte;
  }

  /* Überstrichene Fläche zwischen t1 und t2: Sonne + gekrümmtes Bahnstück */
  function sektorPolygon(t1, t2, e) {
    return [[0, 0]].concat(bogenPunkte(t1, t2, e));
  }

  /* Flächeninhalt eines Polygons (Gaußsche Trapezformel) */
  function polygonFlaeche(punkte) {
    var s = 0;
    for (var i = 0; i < punkte.length; i++) {
      var p = punkte[i];
      var q = punkte[(i + 1) % punkte.length];
      s += p[0] * q[1] - q[0] * p[1];
    }
    return Math.abs(s) / 2;
  }

  function ellipsenFlaeche(e) {
    return Math.PI * halbachseB(e);
  }

  /* Zurückgelegter Weg zwischen t1 und t2 (in AE) */
  function weglaenge(t1, t2, e) {
    var punkte = bogenPunkte(t1, t2, e);
    var s = 0;
    for (var i = 1; i < punkte.length; i++) {
      s += Math.hypot(punkte[i][0] - punkte[i - 1][0], punkte[i][1] - punkte[i - 1][1]);
    }
    return s;
  }

  /* Zwei gleich lange, sich nicht überlappende Zeitabschnitte an zufälliger Stelle.
     Rückgabe: Startzeiten [a, b] in Monaten (0 ≤ a, b < 12). */
  function zufallsAbschnitte(dauer, zufall) {
    zufall = zufall || Math.random;
    var luecke = 0.5; // Mindestabstand zwischen den Abschnitten (Monate)
    var a = zufall() * UMLAUFZEIT;
    var frei = UMLAUFZEIT - 2 * dauer - 2 * luecke;
    var b = (a + dauer + luecke + zufall() * frei) % UMLAUFZEIT;
    return [a, b];
  }

  var Physik = {
    UMLAUFZEIT: UMLAUFZEIT,
    AE_IN_MIO_KM: AE_IN_MIO_KM,
    loeseKepler: loeseKepler,
    halbachseB: halbachseB,
    zustand: zustand,
    bogenPunkte: bogenPunkte,
    sektorPolygon: sektorPolygon,
    polygonFlaeche: polygonFlaeche,
    ellipsenFlaeche: ellipsenFlaeche,
    weglaenge: weglaenge,
    zufallsAbschnitte: zufallsAbschnitte,
  };

  if (typeof module !== "undefined" && module.exports) module.exports = Physik;
  else global.Physik = Physik;
})(this);
