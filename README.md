# Keplers 2. Gesetz – der Flächensatz

Interaktive Lernwebsite zum 2. Keplerschen Gesetz für Schülerinnen und Schüler (Klasse 10).
Begleitmaterial zu einer Schulpräsentation: Die Zuhörer öffnen die Seite auf dem Handy und entdecken selbst, dass ein Planet **in gleichen Zeiten gleich große Flächen** überstreicht.

**Adresse (nach der Veröffentlichung):** https://phiro4241.github.io/kepler-flaechensatz/

## Was die Seite enthält

| Bereich | Inhalt |
|---|---|
| Einstieg | Das Gesetz in einem Satz |
| **Animation** | Exakt berechnete Ellipsenbahn (Kepler-Gleichung), drei Ansichten: **Vergleichen** (zwei gleich lange Zeitabschnitte nacheinander oder gleichzeitig, „Andere Abschnitte“ würfelt neue), **Tempo** (Geschwindigkeit, Abstand, Zeitmarken), **Ganzer Umlauf** (gleiche Flächen, sehr verschiedene Wege). Bedienung: Abspielen/Pause, Zurücksetzen, Schritt, Tempo, Planet von Hand bewegen, Bahnform (Kreis bis stark gestreckt, echte Erdbahn) |
| Das Gesetz genauer | Begriffe (Fahrstrahl, Perihel, Aphel, Brennpunkt) mit Skizze, Formel ΔA/Δt = konstant |
| Warum schneller? | Geometrisch (kurzer Fahrstrahl → langer Weg, mit Schieberegler) und mit der Anziehungskraft; aufklappbarer Zusatz zur Berechnung |
| Bedeutung | Erde im Januar, Kometen, Monde und Satelliten, Geschichte (Kepler 1609, Newton 1687) |
| Quiz | 5 Verständnisfragen mit Erklärung zu jeder Antwort, Auswertung und Neustart |
| Präsentation | eigener Bereich `praesentation/` für den Vortrag (siehe unten) |

## Präsentation

Unter **https://phiro4241.github.io/kepler-flaechensatz/praesentation/** liegt der Vortrag (ca. 15 Minuten, vier Vortragende, 8 Folien). Die Folien enthalten nur Stichpunkte, erklärt wird mündlich. Die Sprechtexte sind in die Seite eingebaut.

| Folie | Inhalt | Wer | Zeit |
|---|---|---|---|
| 1 | Titel (mit Live-Animation) | Philip | 1,5 min |
| 2 | Was besagt das Gesetz? Fahrstrahl, Perihel, Aphel | Philip | 1,5 min |
| 3 | Zwei Monate im Vergleich (Animation, Frage ans Publikum) | Tim | 2,5 min |
| 4 | Die Formel ΔA/Δt = konstant (Animation ganzer Umlauf) | Tim | 1,5 min |
| 5 | Sonnennähe und Sonnenferne (Animation Tempo) | Mika | 3,5 min |
| 6 | Warum ist das Gesetz wichtig? Erde, Kometen, Satelliten | Mathis | 1,5 min |
| 7 | Das Wichtigste in Kürze | Mathis | 1 min |
| 8 | QR-Code zur Lernseite | Mathis | 1,5 min |

Zusammen ca. 14,5 Minuten plus Fragen.

**Vortragen:** Laptop an den Beamer, Präsentation öffnen, `F` für Vollbild. Weiter mit `→`, Leertaste oder einer Presenter-Fernbedienung.
**Referentenansicht:** `R` öffnet ein zweites Fenster mit Sprechtext, nächster Folie, Sprecherwechsel und Uhr. Dieses Fenster bleibt auf dem Laptop, das Folienfenster kommt auf den Beamer (Bildschirm erweitern, nicht spiegeln). Beide Fenster blättern gemeinsam.
**Üben:** `N` zeigt den Sprechtext unter der Folie. `O` öffnet die Übersicht, dort lassen sich alle Sprechtexte drucken. `?` zeigt alle Tasten.

Die Namen der Vortragenden stehen einmal oben in `js/praesentation.js` (`NAMEN`) und werden überall eingesetzt, auch in den Sprechtexten.

Die Flächenwerte in der Animation werden aus den gezeichneten Flächen **gemessen**, nicht vorgegeben. Die Bahn ist zur Verdeutlichung gestreckt (e = 0,6), die Zahlen gelten für eine Bahn von der Größe der Erdbahn.

## Technik

- Reines HTML, CSS und JavaScript: **kein Framework, kein Build-Schritt, keine Abhängigkeiten**.
- Alle Pfade sind relativ, deshalb läuft die Seite unter `https://<name>.github.io/<repo>/` ohne Anpassung, und auch offline per Doppelklick auf `index.html`.
- Keine externen Dienste: Schrift lokal eingebunden (Archivo, SIL Open Font License), keine Cookies, kein Tracking.
- Ladegröße der Lernseite etwa 170 KB, die Präsentation lädt zusätzlich rund 95 KB.

```
index.html              die Seite (alle Texte)
css/style.css           Gestaltung
js/physik.js            Bahnberechnung (Kepler-Gleichung, Flächen, Geschwindigkeit) – ohne Browser testbar
js/labor.js             die interaktive Animation
js/grafiken.js          Erklärgrafiken
js/quiz.js              Quiz (Fragen und Erklärungen stehen oben in der Datei)
js/folien-szenen.js     Live-Animationen der Präsentation (Canvas, rechnet mit physik.js)
js/praesentation.js     Präsentation: Blättern, Referentenansicht, Sprechtexte, Übersicht
css/praesentation.css   Gestaltung der Präsentation
fonts/                  Schrift + Lizenz
bilder/sterne.svg       Sternenhimmel
praesentation/          Präsentation (index.html mit Folien und Sprechtexten) und QR-Code
tests/                  Physik-Tests und Browser-Prüfung
.nojekyll               sagt GitHub Pages: Dateien unverändert ausliefern
```

## Prüfen

```bash
npm test                      # Physik-Tests (nur Node.js nötig): gleiche Flächen, Geschwindigkeiten, Kepler-Gleichung
node tests/browser-check.js   # Browser-Prüfung (braucht Playwright): 8 Gerätegrößen, alle Knöpfe, ganzes Quiz,
                              # Präsentation auf 5 Bildschirmgrößen, Blättern, Referentenansicht,
                              # keine Konsolenfehler, keine externen Anfragen, läuft unter dem Unterpfad wie auf GitHub Pages
```

## Veröffentlichen mit GitHub Pages

Mit einem kostenlosen GitHub-Konto funktioniert GitHub Pages nur für **öffentliche** Repositories.

1. **Repository öffentlich machen:** *Settings* → ganz unten *Danger Zone* → *Change repository visibility* → *Change to public* → bestätigen.
2. **Pages einschalten:** *Settings* → *Pages* → unter *Build and deployment* bei *Source* „Deploy from a branch“ wählen → Branch **`main`**, Ordner **`/ (root)`** → *Save*.
3. Nach ein bis zwei Minuten ist die Seite erreichbar unter **https://phiro4241.github.io/kepler-flaechensatz/** (oben unter *Settings → Pages* erscheint dann „Your site is live at …“).

Änderungen: Dateien bearbeiten, auf `main` committen – GitHub Pages aktualisiert die Seite automatisch.

**QR-Code:** `praesentation/qr-code.svg` (und `.png`) zeigt auf die Adresse oben und erscheint auf der letzten Folie der Präsentation. Falls das Repository umbenannt wird, ändert sich die Adresse und der QR-Code muss neu erzeugt werden.

## Quellen

- LEIFIphysik: [Keplersche Gesetze](https://www.leifiphysik.de/astronomie/planetensystem/grundwissen/keplersche-gesetze)
- Bahndaten der Erde (Perihel/Aphel, Geschwindigkeiten): [Wikipedia, „Earth’s orbit“](https://en.wikipedia.org/wiki/Earth%27s_orbit)
- Länge der Jahreszeiten: [Spektrum der Wissenschaft](https://www.spektrum.de/frage/warum-sind-die-vier-jahreszeiten-unterschiedlich-lang/1722502)
