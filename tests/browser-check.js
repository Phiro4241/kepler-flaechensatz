/* Browser-Prüfung der fertigen Website (optional, braucht Playwright).

   Startet einen kleinen Server, der die Seite – wie GitHub Pages – nur unter
   dem Unterpfad /kepler-flaechensatz/ ausliefert. So fallen absolute Pfade auf.

   Einmalig: npm install --no-save playwright && npx playwright install chromium
   Starten:  node tests/browser-check.js
   Ergebnis: Liste der Prüfungen, Exit-Code 1 bei einem Fehler. */
"use strict";
const http = require("http");
const fs = require("fs");
const path = require("path");
const { chromium, devices } = require("playwright");

const WURZEL = path.join(__dirname, "..");
const PRAEFIX = "/kepler-flaechensatz/";
const TYPEN = { ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".png": "image/png", ".txt": "text/plain" };

function server() {
  return new Promise((ok) => {
    const s = http.createServer((req, res) => {
      const url = decodeURIComponent(req.url.split("?")[0]);
      if (!url.startsWith(PRAEFIX)) { res.writeHead(404); return res.end("nicht unter " + PRAEFIX); }
      let datei = path.join(WURZEL, url.slice(PRAEFIX.length));
      if (!datei.startsWith(WURZEL)) { res.writeHead(403); return res.end(); }
      if (fs.existsSync(datei) && fs.statSync(datei).isDirectory()) datei = path.join(datei, "index.html");
      if (!fs.existsSync(datei)) { res.writeHead(404); return res.end("fehlt"); }
      res.writeHead(200, { "Content-Type": TYPEN[path.extname(datei)] || "application/octet-stream" });
      fs.createReadStream(datei).pipe(res);
    });
    s.listen(0, () => ok(s));
  });
}

let fehlerZahl = 0;
function pruefe(bedingung, text, details) {
  if (bedingung) console.log("  ✓ " + text);
  else { fehlerZahl++; console.log("  ✗ " + text + (details !== undefined ? "  → " + JSON.stringify(details) : "")); }
}

const GERAETE = [
  ["iPhone SE", { ...devices["iPhone SE"] }],
  ["iPhone 13", { ...devices["iPhone 13"] }],
  ["iPhone 13 quer", { ...devices["iPhone 13 landscape"] }],
  ["Pixel 7", { ...devices["Pixel 7"] }],
  ["iPad", { ...devices["iPad (gen 7)"] }],
  ["iPad quer", { ...devices["iPad (gen 7) landscape"] }],
  ["Laptop 1366", { viewport: { width: 1366, height: 768 } }],
  ["Desktop 1920", { viewport: { width: 1920, height: 1080 } }],
];

async function neueSeite(browser, opt, url) {
  const ctx = await browser.newContext({ ...opt, reducedMotion: "reduce" });
  const page = await ctx.newPage();
  const probleme = [];
  page.on("console", (m) => { if (m.type() === "error" || m.type() === "warning") probleme.push(m.type() + ": " + m.text()); });
  page.on("pageerror", (e) => probleme.push("Skriptfehler: " + e.message));
  page.on("requestfailed", (r) => probleme.push("Anfrage fehlgeschlagen: " + r.url()));
  page.on("response", (r) => { if (r.status() >= 400) probleme.push(r.status() + " " + r.url()); });
  const extern = [];
  page.on("request", (r) => { if (!r.url().startsWith(url.slice(0, url.indexOf(PRAEFIX)))) extern.push(r.url()); });
  await page.goto(url, { waitUntil: "networkidle" });
  return { ctx, page, probleme, extern };
}

const text = (page, sel) => page.locator(sel).first().innerText();
const warteBisFertig = (page) => page.waitForFunction(() => !document.querySelector(".labor").classList.contains("laeuft"), null, { timeout: 30000 });

(async () => {
  const s = await server();
  const url = "http://localhost:" + s.address().port + PRAEFIX;
  const browser = await chromium.launch();

  /* 1. Darstellung auf allen Geräten */
  for (const [name, opt] of GERAETE) {
    console.log("\n" + name);
    const { ctx, page, probleme, extern } = await neueSeite(browser, opt, url);
    pruefe(probleme.length === 0, "keine Konsolenfehler, keine fehlenden Dateien", probleme);
    pruefe(extern.length === 0, "keine Anfragen an fremde Server", extern);
    const breite = await page.evaluate(() => ({ doc: document.documentElement.scrollWidth, fenster: window.innerWidth }));
    pruefe(breite.fenster === opt.viewport.width, "Seite passt genau in die Bildschirmbreite (kein Herauszoomen)", { ...breite, display: opt.viewport.width });
    pruefe(breite.doc <= breite.fenster, "kein seitliches Scrollen", breite);
    const schrift = await page.evaluate(async () => { await document.fonts.ready; return document.fonts.check('16px "Archivo"'); });
    pruefe(schrift, "Schrift Archivo geladen");
    await page.locator("#labor").evaluate((e) => e.scrollIntoView({ block: "start", behavior: "instant" }));
    const lage = await page.evaluate(() => {
      const r = (s) => document.querySelector(s).getBoundingClientRect();
      return { buehneH: Math.round(r("#buehne").height), buehneW: Math.round(r("#buehne").width), playUnten: Math.round(r("#knopf-play").bottom), ergebnisUnten: Math.round(r(".anzeige-vergleich").bottom), erklaerungUnten: Math.round(r("#erklaerung").bottom), fenster: window.innerHeight };
    });
    pruefe(lage.buehneH >= 180 && lage.buehneW >= Math.min(280, opt.viewport.width - 50), "Bühne groß genug", lage);
    if (/quer/.test(name)) pruefe(lage.ergebnisUnten <= lage.fenster, "Querformat: Bühne und Ergebnis auf einem Bildschirm", lage);
    else if (lage.fenster < 640) pruefe(lage.playUnten + 60 <= lage.fenster, "kleines Handy: Bühne, Knöpfe und Ergebnisbalken auf einem Bildschirm", lage);
    else pruefe(lage.erklaerungUnten <= lage.fenster, "Bühne, Knöpfe, Ergebnis und Erklärtext auf einem Bildschirm", lage);
    const kleineZiele = await page.evaluate(() => Array.from(document.querySelectorAll(".labor button, .quiz button")).filter((b) => b.offsetParent && (b.getBoundingClientRect().height < 36 || b.getBoundingClientRect().width < 36)).map((b) => b.textContent.trim()));
    pruefe(kleineZiele.length === 0, "alle Knöpfe mindestens 36 px groß (gut antippbar)", kleineZiele);
    await ctx.close();
  }

  /* 2. Funktionen der Animation */
  console.log("\nAnimation (iPhone 13)");
  {
    const { ctx, page, probleme } = await neueSeite(browser, devices["iPhone 13"], url);
    await page.click('button[data-tempo="2"]');
    pruefe((await page.getAttribute('button[data-tempo="2"]', "aria-checked")) === "true", "Tempo 2× wählbar");

    // Nacheinander komplett abspielen
    await page.click("#knopf-play");
    pruefe(await page.locator(".labor.laeuft").count() === 1, "Abspielen startet die Animation");
    await warteBisFertig(page);
    const a = await text(page, '[data-flaeche="a"] .vz-prozent'), b = await text(page, '[data-flaeche="b"] .vz-prozent');
    pruefe(a === "8,3" && b === "8,3", "nach 1 Monat: A und B je 8,3 %", { a, b });
    const wegA = parseInt((await text(page, ".vd-weg-a")).replace(/\D/g, ""), 10), wegB = parseInt((await text(page, ".vd-weg-b")).replace(/\D/g, ""), 10);
    pruefe(wegA > 3 * wegB, "Weg in Sonnennähe deutlich länger als in Sonnenferne", { wegA, wegB });
    pruefe(/Gleiche Zeit, gleiche Fläche/.test(await text(page, "#erklaerung")), "Erklärtext nennt das Ergebnis");

    // Zurücksetzen und Schritt
    await page.click("#knopf-zurueck");
    pruefe((await text(page, '[data-flaeche="a"] .vz-prozent')) === "0,0", "Zurücksetzen leert die Flächen");
    await page.click("#knopf-schritt");
    await warteBisFertig(page);
    pruefe((await text(page, '[data-flaeche="a"] .vz-prozent')) === "8,3" && (await text(page, '[data-flaeche="b"] .vz-prozent')) === "0,0", "1. Schritt: genau Abschnitt A");
    await page.click("#knopf-schritt");
    await warteBisFertig(page);
    pruefe((await text(page, '[data-flaeche="b"] .vz-prozent')) === "8,3", "2. Schritt: Abschnitt B");

    // Pause
    await page.click("#knopf-zurueck");
    await page.click("#knopf-play");
    await page.waitForTimeout(300);
    await page.click("#knopf-play");
    const z1 = await page.inputValue("#zeit");
    await page.waitForTimeout(400);
    pruefe(z1 === (await page.inputValue("#zeit")) && (await page.locator(".labor.laeuft").count()) === 0, "Pause hält die Animation an");

    // Zeit-Schieberegler
    await page.fill("#zeit", "0.5");
    const halb = await text(page, '[data-flaeche="a"] .vz-prozent');
    pruefe(halb === "8,3", "Schieberegler bewegt den Planeten (Ende von A)", halb);
    await page.fill("#zeit", "0");
    pruefe((await text(page, '[data-flaeche="a"] .vz-prozent')) === "4,2", "Schieberegler: halber Abschnitt = halbe Fläche (4,2 %)");

    // Gleichzeitig
    await page.click('button[data-art="gleichzeitig"]');
    for (let i = 0; i < 2; i++) { await page.click("#knopf-schritt"); await warteBisFertig(page); }
    const ga = await text(page, '[data-flaeche="a"] .vz-prozent'), gb = await text(page, '[data-flaeche="b"] .vz-prozent');
    pruefe(ga === gb && ga === "4,2", "gleichzeitig: Flächen wachsen gleich schnell (je 4,2 % nach halber Zeit)", { ga, gb });
    pruefe((await page.locator("#buehne .b-planet").count()) === 2, "gleichzeitig: zwei Planeten-Markierungen");
    await page.click('button[data-art="nacheinander"]');

    // Andere Abschnitte (bei „Bewegung reduzieren“ ohne Autostart)
    for (let i = 0; i < 3; i++) {
      await page.click("#knopf-wuerfeln");
      await page.click("#knopf-play");
      await warteBisFertig(page);
      const ra = await text(page, '[data-flaeche="a"] .vz-prozent'), rb = await text(page, '[data-flaeche="b"] .vz-prozent');
      pruefe(ra === "8,3" && rb === "8,3", "zufällige Abschnitte " + (i + 1) + ": wieder je 8,3 %", { ra, rb });
    }

    // Abschnittslänge 2 Monate
    await page.click(".einstellungen summary");
    await page.click('button[data-dauer="2"]');
    await page.click("#knopf-play");
    await warteBisFertig(page);
    pruefe((await text(page, '[data-flaeche="a"] .vz-prozent')) === "16,7" && (await text(page, '[data-flaeche="b"] .vz-prozent')) === "16,7", "2 Monate: je 16,7 %");
    await page.click('button[data-dauer="1"]');

    // Kreisbahn
    await page.click('.chip[data-e="0"]');
    pruefe((await text(page, "#e-wert")) === "e = 0,00", "Schnellwahl Kreis setzt e = 0");
    await page.click("#knopf-play");
    await warteBisFertig(page);
    const kA = await text(page, ".vd-weg-a"), kB = await text(page, ".vd-weg-b");
    pruefe(kA === kB, "Kreisbahn: gleiche Wege", { kA, kB });
    await page.click('.chip[data-e="0.6"]');

    // Bahnform-Regler
    await page.fill("#exzentrizitaet", "0.3");
    pruefe((await text(page, "#e-wert")) === "e = 0,30", "Bahnform-Regler ändert e");
    await page.fill("#exzentrizitaet", "0.6");

    // Modus Tempo
    await page.click("#tab-tempo");
    pruefe(await page.locator('.anzeige-tempo').isVisible(), "Tempo-Ansicht sichtbar");
    const v0 = parseFloat((await text(page, ".mw-tempo")).replace(",", "."));
    pruefe(Math.abs(v0 - 59.6) < 0.1, "Tempo im Perihel 59,6 km/s (e = 0,6)", v0);
    await page.fill("#zeit", "6");
    const v6 = parseFloat((await text(page, ".mw-tempo")).replace(",", "."));
    pruefe(Math.abs(v6 - 14.9) < 0.1, "Tempo im Aphel 14,9 km/s", v6);
    await page.click("#knopf-zurueck");
    await page.click("#knopf-schritt");
    await warteBisFertig(page);
    pruefe((await page.inputValue("#zeit")) === "0.5", "Schritt im Tempo-Modus = ½ Monat");
    const marken = await page.evaluate(() => Array.from(document.querySelectorAll(".b-marke")).filter((m) => m.style.display !== "none").length);
    pruefe(marken === 2, "Zeitmarken erscheinen, wo der Planet war", marken);

    // Modus Umlauf
    await page.click("#tab-umlauf");
    await page.click('button[data-anzahl="4"]');
    await page.click("#knopf-play");
    await warteBisFertig(page);
    pruefe(/Alle 4 Flächen sind gleich groß, je 25,0 %/.test(await text(page, "#erklaerung")), "Umlauf mit 4 Abschnitten: je 25,0 %");
    const hoehen = await page.evaluate(() => Array.from(document.querySelectorAll("#diagramm-flaeche span")).map((s) => Math.round(parseFloat(s.style.height))));
    pruefe(hoehen.length === 4 && hoehen.every((h) => h === 100), "Flächen-Balken alle gleich hoch", hoehen);

    // Tastatur auf der Bühne
    await page.click("#tab-vergleich");
    await page.focus("#buehne");
    await page.keyboard.press(" ");
    pruefe(await page.locator(".labor.laeuft").count() === 1, "Leertaste startet die Animation");
    await page.keyboard.press(" ");
    pruefe(await page.locator(".labor.laeuft").count() === 0, "Leertaste hält sie wieder an");

    // Dreieck-Regler
    await page.fill("#dreieck-r", "2");
    pruefe((await text(page, "#dreieck-s-wert")) === "6,0", "Dreieck: r = 2 → s = 6 (Fläche bleibt 6)");

    pruefe(probleme.length === 0, "keine Fehler während der Bedienung", probleme);
    await ctx.close();
  }

  /* 3. Quiz */
  console.log("\nQuiz (Pixel 7)");
  {
    const { ctx, page, probleme } = await neueSeite(browser, devices["Pixel 7"], url);
    const richtigeTexte = ["Für beide gleich lang.", "Er muss in dem Monat einen längeren Weg zurücklegen, ist also schneller.", "20 Tage", "Sie ist überall gleich groß.", "Im Januar ist die Erde auf ihrer Bahn am schnellsten unterwegs."];
    pruefe((await page.locator(".quiz-bild svg path").count()) >= 2, "Frage 1 zeigt die Skizze mit zwei Flächen");
    for (let i = 0; i < 5; i++) {
      pruefe((await text(page, ".quiz-fortschritt")).includes("Frage " + (i + 1) + " von 5"), "Frage " + (i + 1) + " wird angezeigt");
      await page.locator(".quiz-antwort", { hasText: richtigeTexte[i] }).click();
      pruefe((await text(page, ".quiz-rueckmeldung-titel")) === "Richtig!", "richtige Antwort wird als richtig erkannt");
      pruefe((await page.locator(".quiz-antwort:disabled").count()) === 4, "nach der Antwort sind alle Antworten gesperrt");
      await page.click(".quiz-weiter");
    }
    pruefe((await text(page, ".quiz-ergebnis-zahl")).startsWith("5"), "Auswertung: 5 von 5");
    await page.click("text=Quiz neu starten");
    pruefe((await text(page, ".quiz-fortschritt")).includes("Frage 1 von 5"), "Neustart beginnt wieder bei Frage 1");
    for (let i = 0; i < 5; i++) {
      await page.locator(".quiz-antwort", { hasNotText: richtigeTexte[i] }).first().click();
      pruefe((await text(page, ".quiz-rueckmeldung-titel")) === "Leider nicht richtig.", "falsche Antwort " + (i + 1) + " erkannt");
      pruefe((await text(page, ".quiz-rueckmeldung")).includes("Richtig ist:"), "Erklärung nennt die richtige Antwort");
      await page.click(".quiz-weiter");
    }
    pruefe((await text(page, ".quiz-ergebnis-zahl")).startsWith("0"), "Auswertung: 0 von 5");
    pruefe((await page.locator(".quiz-liste li").count()) === 5, "Auswertung listet alle 5 Merksätze");
    pruefe(probleme.length === 0, "keine Fehler im Quiz", probleme);
    await ctx.close();
  }

  /* 4. Ohne „Bewegung reduzieren“: Andere Abschnitte startet von selbst */
  console.log("\nOhne Bewegung reduzieren (Desktop)");
  {
    const ctx = await browser.newContext({ viewport: { width: 1366, height: 900 } });
    const page = await ctx.newPage();
    await page.goto(url, { waitUntil: "networkidle" });
    await page.click("#knopf-wuerfeln");
    pruefe(await page.locator(".labor.laeuft").count() === 1, "„Andere Abschnitte“ spielt den Vergleich direkt ab");
    await ctx.close();
  }

  /* 5. Präsentation */
  const purl = url + "praesentation/";
  const PRAES_GERAETE = [
    ["Beamer 1920", { viewport: { width: 1920, height: 1080 } }],
    ["Laptop 1366", { viewport: { width: 1366, height: 768 } }],
    ["Beamer 1024×768", { viewport: { width: 1024, height: 768 } }],
    ["iPad quer", { ...devices["iPad (gen 7) landscape"] }],
    ["iPhone 13 quer", { ...devices["iPhone 13 landscape"] }],
  ];
  for (const [name, opt] of PRAES_GERAETE) {
    console.log("\nPräsentation: " + name);
    const { ctx, page, probleme, extern } = await neueSeite(browser, opt, purl);
    pruefe(probleme.length === 0, "keine Konsolenfehler, keine fehlenden Dateien", probleme);
    pruefe(extern.length === 0, "keine Anfragen an fremde Server", extern);
    const fehlerFolien = [];
    for (let i = 0; i < 8; i++) {
      await page.evaluate((i) => window.Praesentation.zeige(i), i);
      const r = await page.evaluate(() => {
        const lw = document.getElementById("leinwand").getBoundingClientRect();
        const s = lw.width / 1920;
        const folie = document.querySelector(".folie.aktiv");
        const raus = [];
        folie.querySelectorAll("h1, h2, h3, p, li, dt, dd, blockquote, canvas, img, .formel-karte, .karte, .qr-karte").forEach((el) => {
          const b = el.getBoundingClientRect();
          if (b.width === 0) return;
          if (b.left < lw.left + 60 * s || b.right > lw.right - 60 * s + 1 || b.top < lw.top + 40 * s || b.bottom > lw.top + 1000 * s) raus.push(el.tagName + ": " + el.textContent.trim().slice(0, 30));
          if (el.scrollWidth > el.clientWidth + 2 && getComputedStyle(el).overflow !== "visible") raus.push("abgeschnitten: " + el.textContent.trim().slice(0, 30));
        });
        const imFenster = lw.left >= -1 && lw.top >= -1 && lw.right <= innerWidth + 1 && lw.bottom <= innerHeight + 1;
        const leer = Array.from(folie.querySelectorAll("canvas")).filter((c) => {
          const d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data;
          for (let k = 3; k < d.length; k += 4 * 97) if (d[k] > 0) return false;
          return true;
        }).length;
        return { raus, imFenster, leer };
      });
      if (r.raus.length || !r.imFenster || r.leer) fehlerFolien.push({ folie: i + 1, ...r });
    }
    pruefe(fehlerFolien.length === 0, "alle 8 Folien: ganz sichtbar, nichts läuft über den Rand, Animationen gezeichnet", fehlerFolien);
    await ctx.close();
  }

  console.log("\nPräsentation: Bedienung");
  {
    const { ctx, page, probleme } = await neueSeite(browser, { viewport: { width: 1440, height: 900 } }, purl);
    const nr = () => page.evaluate(() => window.Praesentation.aktuell() + 1);
    pruefe((await page.locator(".folie").count()) === 8, "8 Folien");
    pruefe(await nr() === 1 && (await page.locator(".folie.aktiv").count()) === 1, "Start auf Folie 1, genau eine Folie sichtbar");
    pruefe((await text(page, ".namen")).replace(/\s+/g, " ").trim() === "Philip Tim Mika Mathis", "Namen der Vortragenden auf der Titelfolie");
    await page.keyboard.press("ArrowRight");
    pruefe(await nr() === 2 && (await page.evaluate(() => location.hash)) === "#2", "Pfeil rechts: Folie 2, Adresse #2");
    await page.keyboard.press("PageDown");
    pruefe(await nr() === 3, "Bild ab (Presenter-Fernbedienung): weiter");
    await page.keyboard.press("PageUp");
    pruefe(await nr() === 2, "Bild auf: zurück");
    await page.keyboard.press("End");
    pruefe(await nr() === 8, "Ende: letzte Folie");
    pruefe(await page.locator(".folie.aktiv .qr-karte img").evaluate((i) => i.complete && i.naturalWidth > 0), "QR-Code auf der letzten Folie geladen");
    await page.keyboard.press("ArrowRight");
    pruefe(await nr() === 8, "nach der letzten Folie geht es nicht weiter");
    await page.keyboard.press("Home");
    await page.keyboard.press("5");
    pruefe(await nr() === 5, "Zifferntaste 5: Folie 5");
    await page.click('.leiste [data-aktion="zurueck"]');
    pruefe(await nr() === 4, "Knopf in der Leiste: zurück");

    await page.keyboard.press("3");
    await page.keyboard.press("n");
    pruefe(await page.locator("#notizfeld").isVisible(), "N blendet den Sprechtext ein");
    pruefe(/Danke, Philip!/.test(await text(page, "#nf-text")) && /Tim/.test(await text(page, "#nf-sprecher")), "Sprechtext und Sprecher passen zur Folie", await text(page, "#nf-sprecher"));
    const passt = await page.evaluate(() => document.getElementById("leinwand").getBoundingClientRect().bottom <= document.getElementById("notizfeld").getBoundingClientRect().top + 1);
    pruefe(passt, "Folie wird kleiner und bleibt über dem Sprechtext");
    await page.keyboard.press("n");

    await page.keyboard.press("o");
    pruefe(await page.locator("#uebersicht").isVisible() && (await page.locator(".ue-folie").count()) === 8, "O öffnet die Übersicht mit 8 Folien");
    pruefe(/Gesamt ca\. 14,5 min/.test(await text(page, "#ue-gesamt")), "Übersicht nennt die Gesamtzeit (14,5 min + Fragen)", await text(page, "#ue-gesamt"));
    await page.locator(".ue-folie").nth(5).click();
    pruefe(await nr() === 6 && !(await page.locator("#uebersicht").isVisible()), "Klick in der Übersicht springt zu Folie 6");
    await page.keyboard.press("b");
    pruefe(await page.locator(".buehne.schwarz").count() === 1, "B schaltet schwarz");
    await page.keyboard.press("b");
    pruefe((await page.locator("#druck h3").count()) === 8 && /Danke, Mika!/.test(await page.locator("#druck").textContent()), "Druckfassung enthält alle 8 Sprechtexte");

    // Referentenansicht in einem zweiten Fenster
    const ref = await ctx.newPage();
    ref.on("pageerror", (e) => probleme.push("Referent: " + e.message));
    await ref.goto(purl + "?ansicht=referent", { waitUntil: "networkidle" });
    await ref.waitForFunction(() => window.Praesentation.aktuell() === 5);
    pruefe(true, "Referentenansicht übernimmt die aktuelle Folie (6)");
    pruefe(/Mathis/.test(await text(ref, "#ref-sprecher")) && /Als Nächstes/.test(await text(ref, "#ref-naechste")), "Referentenansicht zeigt Sprecher und nächste Folie");
    await ref.click('.ref-steuerung [data-aktion="weiter"]');
    await page.waitForFunction(() => window.Praesentation.aktuell() === 6, null, { timeout: 3000 }).catch(() => {});
    pruefe(await nr() === 7, "Weiter in der Referentenansicht blättert die Beamer-Folie mit");
    await page.keyboard.press("ArrowLeft");
    await ref.waitForFunction(() => window.Praesentation.aktuell() === 5, null, { timeout: 3000 }).catch(() => {});
    pruefe((await ref.evaluate(() => window.Praesentation.aktuell())) === 5, "und umgekehrt");
    pruefe(probleme.length === 0, "keine Fehler bei der Bedienung", probleme);
    await ctx.close();
  }

  console.log("\nPräsentation: Animationen laufen");
  {
    const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 } });
    const page = await ctx.newPage();
    await page.goto(purl + "#3", { waitUntil: "networkidle" });
    const bild = () => page.evaluate(() => document.querySelector(".folie.aktiv canvas").toDataURL());
    const a = await bild();
    await page.waitForTimeout(700);
    pruefe(a !== (await bild()), "Animation auf Folie 3 bewegt sich");
    await page.keyboard.press("p");
    const b = await bild();
    await page.waitForTimeout(500);
    pruefe(b === (await bild()), "P hält die Animation an");
    await ctx.close();
  }

  console.log("\nLernseite verlinkt die Präsentation");
  {
    const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 } });
    const page = await ctx.newPage();
    await page.goto(url, { waitUntil: "networkidle" });
    pruefe((await page.locator('a[href="praesentation/"]').count()) >= 1, "Link zur Präsentation vorhanden");
    await ctx.close();
  }

  await browser.close();
  s.close();
  console.log(fehlerZahl === 0 ? "\nAlle Prüfungen bestanden." : "\n" + fehlerZahl + " Prüfung(en) fehlgeschlagen.");
  process.exit(fehlerZahl === 0 ? 0 : 1);
})();
