/* Physik-Tests: prüfen, dass die Animation das 2. Keplersche Gesetz exakt erfüllt.
   Starten mit:  npm test  oder  node --test tests/*.test.js   (kein npm install nötig) */
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const P = require("../js/physik.js");

const EXZENTRIZITAETEN = [0, 0.0167, 0.2, 0.6, 0.8];
const nahe = (ist, soll, tol, text) =>
  assert.ok(Math.abs(ist - soll) <= tol, `${text}: ist ${ist}, soll ${soll} (±${tol})`);

test("Kepler-Gleichung M = E − e·sin E wird genau gelöst (auch für M < 0 und M > 2π)", () => {
  for (const e of [0, 0.0167, 0.6, 0.8, 0.95]) {
    for (let M = -7; M <= 14; M += 0.37) {
      const E = P.loeseKepler(M, e);
      nahe(E - e * Math.sin(E), M, 1e-12, `e=${e}, M=${M}`);
    }
  }
});

test("Perihel bei t = 0 (Abstand a·(1−e)), Aphel nach halber Umlaufzeit (a·(1+e))", () => {
  for (const e of EXZENTRIZITAETEN) {
    nahe(P.zustand(0, e).r, 1 - e, 1e-12, `Perihel e=${e}`);
    nahe(P.zustand(P.UMLAUFZEIT / 2, e).r, 1 + e, 1e-12, `Aphel e=${e}`);
  }
});

test("Die Sonne steht im Brennpunkt: Abstand r passt zu den Koordinaten", () => {
  for (const e of EXZENTRIZITAETEN) {
    for (let t = 0; t < 12; t += 0.7) {
      const s = P.zustand(t, e);
      nahe(Math.hypot(s.x, s.y), s.r, 1e-12, `e=${e}, t=${t}`);
      // Punkt liegt auf der Ellipse um den Mittelpunkt (−a·e | 0)
      const b = Math.sqrt(1 - e * e);
      nahe(((s.x + e) ** 2) / 1 + (s.y ** 2) / (b * b), 1, 1e-9, `Ellipse e=${e}, t=${t}`);
    }
  }
});

test("Gleich lange Zeitabschnitte überstreichen gleich große Flächen (Perihel vs. Aphel)", () => {
  for (const e of EXZENTRIZITAETEN) {
    const A = P.polygonFlaeche(P.sektorPolygon(-0.5, 0.5, e));
    const B = P.polygonFlaeche(P.sektorPolygon(5.5, 6.5, e));
    nahe(A / B, 1, 1e-3, `e=${e}`);
  }
});

test("Gleiche Flächen auch für beliebig gelegte Abschnitte, über den Jahreswechsel hinweg", () => {
  const e = 0.6;
  const referenz = P.polygonFlaeche(P.sektorPolygon(0, 1, e));
  for (const start of [-3.2, 0.13, 2.9, 7.77, 11.5, 15.1]) {
    const F = P.polygonFlaeche(P.sektorPolygon(start, start + 1, e));
    nahe(F / referenz, 1, 1e-3, `Start ${start}`);
  }
});

test("Fläche ist proportional zur Zeit: 1 Monat = 1/12 der Ellipsenfläche", () => {
  for (const e of EXZENTRIZITAETEN) {
    const anteil = P.polygonFlaeche(P.sektorPolygon(2, 3, e)) / P.ellipsenFlaeche(e);
    nahe(anteil, 1 / 12, 1e-4, `e=${e}`);
    const doppelt = P.polygonFlaeche(P.sektorPolygon(4, 6, e)) / P.ellipsenFlaeche(e);
    nahe(doppelt, 2 / 12, 2e-4, `2 Monate, e=${e}`);
  }
});

test("Zwölf Monatsflächen ergeben zusammen die ganze Ellipse π·a·b", () => {
  for (const e of EXZENTRIZITAETEN) {
    let summe = 0;
    for (let m = 0; m < 12; m++) summe += P.polygonFlaeche(P.sektorPolygon(m, m + 1, e));
    nahe(summe / P.ellipsenFlaeche(e), 1, 1e-3, `e=${e}`);
  }
});

test("Geschwindigkeit: Perihel/Aphel-Verhältnis ist (1+e)/(1−e)", () => {
  for (const e of [0.0167, 0.2, 0.6, 0.8]) {
    const vP = P.zustand(0, e).v;
    const vA = P.zustand(6, e).v;
    nahe(vP / vA, (1 + e) / (1 - e), 1e-9, `e=${e}`);
  }
});

test("Erdbahn (e = 0,0167): reale Geschwindigkeiten ≈ 30,3 und ≈ 29,3 km/s", () => {
  nahe(P.zustand(0, 0.0167).v, 30.29, 0.03, "Perihel");
  nahe(P.zustand(6, 0.0167).v, 29.29, 0.03, "Aphel");
});

test("Kreisbahn (e = 0): konstante Geschwindigkeit und gleich lange Wege", () => {
  const v0 = P.zustand(0, 0).v;
  nahe(v0, 29.78, 0.01, "Kreisbahngeschwindigkeit");
  for (let t = 0; t < 12; t += 1.3) nahe(P.zustand(t, 0).v, v0, 1e-9, `t=${t}`);
  nahe(P.weglaenge(0, 1, 0) / P.weglaenge(6, 7, 0), 1, 1e-6, "Wege");
});

test("Weg in Sonnennähe ist bei e = 0,6 rund viermal so lang wie in Sonnenferne", () => {
  const verhaeltnis = P.weglaenge(-0.5, 0.5, 0.6) / P.weglaenge(5.5, 6.5, 0.6);
  assert.ok(verhaeltnis > 3 && verhaeltnis < 4.2, `Verhältnis ${verhaeltnis}`);
});

test("Zufällige Abschnitte: gleich lang, ohne Überlappung, mit Abstand", () => {
  let zahl = 0.123;
  const zufall = () => (zahl = (zahl * 9301 + 49297) % 233280 / 233280);
  for (const dauer of [0.5, 1, 2]) {
    for (let i = 0; i < 300; i++) {
      const [a, b] = P.zufallsAbschnitte(dauer, zufall);
      assert.ok(a >= 0 && a < 12 && b >= 0 && b < 12, "Start innerhalb eines Umlaufs");
      const abstand = Math.min(((b - a) % 12 + 12) % 12, ((a - b) % 12 + 12) % 12);
      assert.ok(abstand >= dauer + 0.5, `Abschnitte zu nah: ${a}, ${b}, Dauer ${dauer}`);
    }
  }
});
