/* Quiz: 5 Verständnisfragen zum Flächensatz (Klasse 10, ohne Rechnen).
   Jede Antwort hat eine eigene Erklärung. Die Reihenfolge der Antworten wird gemischt. */
(function () {
  "use strict";

  var box = document.getElementById("quiz-box");
  if (!box) return;

  var FRAGEN = [
    {
      frage: "Auf dem Bild hat der Fahrstrahl zwei gleich große Flächen überstrichen: A nah an der Sonne, B weit weg. Für welche Fläche hat der Planet länger gebraucht?",
      bild: "zweiFlaechen",
      antworten: [
        { text: "Für A, weil der Weg dort länger ist.", erklaerung: "Der Weg ist bei A zwar länger, aber der Planet ist dort auch schneller. Entscheidend ist die Fläche." },
        { text: "Für B, weil der Planet dort langsam ist.", erklaerung: "Bei B ist er zwar langsamer, muss dort aber auch nur einen kürzeren Weg zurücklegen." },
        { text: "Für beide gleich lang.", richtig: true, erklaerung: "Gleich große Flächen gehören immer zu gleich langen Zeitabschnitten, egal wo auf der Bahn." },
        { text: "Das kann man ohne Angabe der Geschwindigkeit nicht sagen.", erklaerung: "Doch: Der Flächensatz verbindet Fläche und Zeit direkt. Die Geschwindigkeit braucht man dafür nicht." },
      ],
      merke: "Gleiche Fläche bedeutet gleiche Zeit.",
    },
    {
      frage: "In Sonnennähe ist der Fahrstrahl kurz. Was folgt daraus, wenn der Planet dort in einem Monat genauso viel Fläche überstreichen muss wie in Sonnenferne?",
      antworten: [
        { text: "Er muss in dem Monat einen längeren Weg zurücklegen, ist also schneller.", richtig: true, erklaerung: "Eine Fläche mit kurzem Fahrstrahl ist nur dann gleich groß, wenn sie dafür „breiter“ ist. Der Planet legt mehr Weg zurück, er ist schneller." },
        { text: "Er muss langsamer sein, damit die Fläche nicht zu groß wird.", erklaerung: "Umgekehrt: Mit kurzem Fahrstrahl würde die Fläche eher zu klein. Damit sie trotzdem gleich groß ist, muss er mehr Weg schaffen." },
        { text: "Seine Geschwindigkeit bleibt gleich, nur die Fläche wird kleiner.", erklaerung: "Dann wären die Flächen in gleichen Zeiten verschieden groß. Das widerspricht dem Flächensatz." },
        { text: "Der Fahrstrahl wird dafür automatisch länger.", erklaerung: "Die Länge des Fahrstrahls ist einfach der Abstand zur Sonne. Der ist in Sonnennähe nun einmal klein." },
      ],
      merke: "Kurzer Fahrstrahl, langer Weg: In Sonnennähe ist der Planet schneller.",
    },
    {
      frage: "In 10 Tagen überstreicht der Fahrstrahl eines Planeten eine bestimmte Fläche. Wie lange braucht er für eine doppelt so große Fläche an einer ganz anderen Stelle der Bahn?",
      antworten: [
        { text: "5 Tage", erklaerung: "Für eine größere Fläche braucht der Planet nicht weniger, sondern mehr Zeit." },
        { text: "10 Tage", erklaerung: "In 10 Tagen schafft er überall auf der Bahn nur die einfache Fläche." },
        { text: "20 Tage", richtig: true, erklaerung: "Die Fläche pro Zeit ist konstant. Doppelte Fläche heißt doppelte Zeit, an jeder Stelle der Bahn." },
        { text: "Das hängt davon ab, wie nah die Stelle an der Sonne ist.", erklaerung: "Gerade das ist das Besondere am Flächensatz: Die Fläche pro Zeit ist überall gleich, die Lage spielt keine Rolle." },
      ],
      merke: "ΔA / Δt = konstant: doppelte Zeit, doppelte Fläche.",
    },
    {
      frage: "Ein Planet läuft auf einer exakten Kreisbahn um seinen Stern. Was folgt aus dem Flächensatz für seine Geschwindigkeit?",
      antworten: [
        { text: "Sie ist überall gleich groß.", richtig: true, erklaerung: "Auf dem Kreis ist der Fahrstrahl immer gleich lang. Gleiche Flächen in gleichen Zeiten gibt es dann nur mit immer gleicher Geschwindigkeit." },
        { text: "Sie ist an einer Stelle des Kreises am größten.", erklaerung: "Dafür müsste sich der Abstand zum Stern ändern. Auf einer Kreisbahn bleibt er aber immer gleich." },
        { text: "Der Flächensatz gilt nur für Ellipsen, nicht für Kreise.", erklaerung: "Ein Kreis ist eine besondere Ellipse, eine ohne Streckung. Der Flächensatz gilt auch dort." },
        { text: "Sie wird mit jeder Runde kleiner.", erklaerung: "Nein, die Bewegung wiederholt sich bei jedem Umlauf genau gleich." },
      ],
      merke: "Gleicher Abstand bedeutet gleiche Geschwindigkeit.",
    },
    {
      frage: "Die Erde ist Anfang Januar der Sonne am nächsten. Welche Aussage stimmt?",
      antworten: [
        { text: "Im Januar ist die Erde auf ihrer Bahn am schnellsten unterwegs.", richtig: true, erklaerung: "Im Perihel ist der Fahrstrahl am kürzesten, also ist die Erde dort am schnellsten (gut 30 km/s). Deshalb ist das Winterhalbjahr der Nordhalbkugel rund eine Woche kürzer als das Sommerhalbjahr." },
        { text: "Deshalb ist es im Januar auf der Nordhalbkugel am wärmsten.", erklaerung: "Ein häufiger Irrtum: Der Abstand zur Sonne ändert sich nur um gut 3 %. Die Jahreszeiten entstehen durch die Neigung der Erdachse." },
        { text: "Im Januar ist die Erde am langsamsten, weil die Sonne sie stark festhält.", erklaerung: "Umgekehrt: In Sonnennähe ist die Erde am schnellsten." },
        { text: "Ihre Geschwindigkeit ist das ganze Jahr über genau gleich.", erklaerung: "Die Erdbahn ist zwar fast ein Kreis, aber eben nicht ganz. Die Geschwindigkeit schwankt zwischen etwa 29,3 und 30,3 km/s." },
      ],
      merke: "Auch die Erde wird in Sonnennähe schneller.",
    },
  ];

  var zustand;
  var SVG_NS = "http://www.w3.org/2000/svg";

  /* kleine Symbole als SVG, damit ✓ und ✗ auf jedem Gerät gleich aussehen */
  function symbol(art) {
    var svg = document.createElementNS(SVG_NS, "svg");
    svg.setAttribute("viewBox", "0 0 16 16");
    svg.setAttribute("class", "quiz-symbol");
    svg.setAttribute("aria-hidden", "true");
    var pfad = document.createElementNS(SVG_NS, "path");
    pfad.setAttribute("d", art === "richtig" ? "M3 8.5l3.2 3.2L13 4.8" : "M4 4l8 8M12 4l-8 8");
    svg.appendChild(pfad);
    return svg;
  }

  function mischen(liste) {
    var a = liste.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i];
      a[i] = a[j];
      a[j] = t;
    }
    return a;
  }

  function neu() {
    zustand = {
      nr: 0,
      ergebnisse: [],
      reihenfolgen: FRAGEN.map(function (f) { return mischen(f.antworten); }),
    };
    zeigeFrage();
  }

  function element(tag, klasse, text) {
    var n = document.createElement(tag);
    if (klasse) n.className = klasse;
    if (text !== undefined) n.textContent = text;
    return n;
  }

  function fortschritt() {
    var leiste = element("div", "quiz-fortschritt");
    var punkte = element("div", "quiz-punkte");
    punkte.setAttribute("aria-hidden", "true");
    for (var i = 0; i < FRAGEN.length; i++) {
      var p = element("span");
      if (i < zustand.ergebnisse.length) p.className = zustand.ergebnisse[i] ? "ist-richtig" : "ist-falsch";
      else if (i === zustand.nr) p.className = "ist-aktuell";
      punkte.appendChild(p);
    }
    leiste.appendChild(punkte);
    leiste.appendChild(element("span", "", "Frage " + (zustand.nr + 1) + " von " + FRAGEN.length));
    return leiste;
  }

  function zeigeFrage() {
    var f = FRAGEN[zustand.nr];
    box.innerHTML = "";
    box.appendChild(fortschritt());

    var titel = element("p", "quiz-frage", f.frage);
    titel.id = "quiz-frage-text";
    titel.tabIndex = -1;
    box.appendChild(titel);

    if (f.bild && window.KeplerGrafik) {
      var fig = element("figure", "quiz-bild");
      var svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      svg.setAttribute("role", "img");
      svg.setAttribute("aria-label", "Ellipsenbahn mit zwei gleich großen Flächen: A nah an der Sonne, breit und kurz; B weit weg, lang und schmal.");
      window.KeplerGrafik[f.bild](svg);
      fig.appendChild(svg);
      box.appendChild(fig);
    }

    var liste = element("ul", "quiz-antworten");
    liste.setAttribute("aria-labelledby", "quiz-frage-text");
    zustand.reihenfolgen[zustand.nr].forEach(function (antwort, i) {
      var li = element("li");
      var knopf = element("button", "quiz-antwort");
      knopf.type = "button";
      var marke = element("span", "quiz-marke");
      marke.setAttribute("aria-hidden", "true");
      knopf.appendChild(marke);
      knopf.appendChild(element("span", "", antwort.text));
      knopf.addEventListener("click", function () { beantworten(antwort, knopf); });
      li.appendChild(knopf);
      liste.appendChild(li);
    });
    box.appendChild(liste);
  }

  function beantworten(antwort, gewaehlt) {
    var f = FRAGEN[zustand.nr];
    var richtig = !!antwort.richtig;
    zustand.ergebnisse.push(richtig);

    var knoepfe = Array.prototype.slice.call(box.querySelectorAll(".quiz-antwort"));
    var reihenfolge = zustand.reihenfolgen[zustand.nr];
    knoepfe.forEach(function (k, i) {
      k.disabled = true;
      var marke = k.querySelector(".quiz-marke");
      if (reihenfolge[i].richtig) {
        k.classList.add("ist-richtig");
        marke.appendChild(symbol("richtig"));
      } else if (k === gewaehlt) {
        k.classList.add("ist-falsch");
        marke.appendChild(symbol("falsch"));
      } else k.classList.add("ist-blass");
      if (k === gewaehlt) k.setAttribute("aria-label", "Deine Antwort: " + reihenfolge[i].text + (reihenfolge[i].richtig ? " (richtig)" : " (falsch)"));
    });

    // Fortschrittspunkt aktualisieren
    var alt = box.querySelector(".quiz-fortschritt");
    box.replaceChild(fortschritt(), alt);

    var rueck = element("div", "quiz-rueckmeldung" + (richtig ? "" : " ist-falsch"));
    rueck.setAttribute("role", "status");
    rueck.appendChild(element("p", "quiz-rueckmeldung-titel", richtig ? "Richtig!" : "Leider nicht richtig."));
    rueck.appendChild(element("p", "", antwort.erklaerung));
    if (!richtig) {
      var korrekt = f.antworten.filter(function (a) { return a.richtig; })[0];
      rueck.appendChild(element("p", "", "Richtig ist: „" + korrekt.text + "“ " + korrekt.erklaerung));
    }
    box.appendChild(rueck);

    var letzte = zustand.nr === FRAGEN.length - 1;
    var weiter = element("button", "knopf knopf-haupt quiz-weiter", letzte ? "Zur Auswertung" : "Nächste Frage");
    weiter.type = "button";
    weiter.addEventListener("click", function () {
      if (letzte) zeigeErgebnis();
      else {
        zustand.nr++;
        zeigeFrage();
        var t = document.getElementById("quiz-frage-text");
        if (t) t.focus({ preventScroll: true });
        box.scrollIntoView({ block: "nearest", behavior: "smooth" });
      }
    });
    box.appendChild(weiter);
    weiter.focus({ preventScroll: true });
  }

  function zeigeErgebnis() {
    var punkte = zustand.ergebnisse.filter(Boolean).length;
    var n = FRAGEN.length;
    box.innerHTML = "";

    var kopf = element("p", "quiz-frage", "Deine Auswertung");
    kopf.tabIndex = -1;
    box.appendChild(kopf);

    var zahl = element("p", "quiz-ergebnis-zahl");
    zahl.appendChild(document.createTextNode(String(punkte)));
    zahl.appendChild(element("small", "", " von " + n + " Punkten"));
    box.appendChild(zahl);

    var satz;
    if (punkte === n) satz = "Stark! Du hast den Flächensatz wirklich verstanden.";
    else if (punkte >= 3) satz = "Gut gemacht! Schau dir die Erklärungen zu den falschen Antworten unten noch einmal an.";
    else satz = "Probier die Animation oben noch einmal in Ruhe aus und starte das Quiz dann neu.";
    box.appendChild(element("p", "", satz));

    var liste = element("ul", "quiz-liste");
    FRAGEN.forEach(function (f, i) {
      var li = element("li");
      var ok = zustand.ergebnisse[i];
      var z = element("span", "zeichen " + (ok ? "zeichen-richtig" : "zeichen-falsch"));
      z.appendChild(symbol(ok ? "richtig" : "falsch"));
      z.appendChild(element("span", "nur-vorlesen", ok ? "Richtig: " : "Falsch: "));
      li.appendChild(z);
      li.appendChild(element("span", "", f.merke));
      liste.appendChild(li);
    });
    box.appendChild(liste);

    var nochmal = element("button", "knopf knopf-haupt", "Quiz neu starten");
    nochmal.type = "button";
    nochmal.addEventListener("click", function () {
      neu();
      var t = document.getElementById("quiz-frage-text");
      if (t) t.focus({ preventScroll: true });
    });
    box.appendChild(nochmal);
    kopf.focus({ preventScroll: true });
    box.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }

  neu();
})();
