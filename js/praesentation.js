/* Präsentation: Folien blättern, Referentenansicht, Sprechtexte, Übersicht.

   Zwei Fenster (Beamer und Referentenansicht) bleiben über einen
   BroadcastChannel synchron. Alles läuft ohne Server und ohne fremde Dienste. */
(function () {
  "use strict";

  /* Namen der Vortragenden – nur hier ändern, sie werden überall eingesetzt. */
  var NAMEN = ["Philip", "Tim", "Mika", "Mathis"];
  var ZIEL_MINUTEN = 15;

  var body = document.body;
  var buehne = document.getElementById("buehne");
  var leinwand = document.getElementById("leinwand");
  var folien = Array.prototype.slice.call(document.querySelectorAll(".folie"));
  var anzahl = folien.length;
  var referentModus = new URLSearchParams(location.search).get("ansicht") === "referent";
  var aktuell = -1;
  var $ = function (id) { return document.getElementById(id); };

  /* ---------- Namen und Foliendaten ---------- */
  document.querySelectorAll("[data-name]").forEach(function (el) {
    var n = NAMEN[+el.dataset.name - 1];
    if (n) el.textContent = n;
  });

  var daten = folien.map(function (f, i) {
    var person = +f.dataset.person;
    var notiz = f.querySelector(".notiz");
    f.id = "folie-" + (i + 1);
    f.setAttribute("aria-label", "Folie " + (i + 1) + " von " + anzahl + ": " + f.dataset.titel);
    return { nr: i + 1, titel: f.dataset.titel, person: person, name: NAMEN[person - 1], minuten: parseFloat(f.dataset.minuten) || 1, notiz: notiz ? notiz.innerHTML : "" };
  });
  var planEnde = []; // geplante Gesamtzeit am Ende jeder Folie (Minuten)
  daten.reduce(function (s, d, i) { planEnde[i] = s + d.minuten; return planEnde[i]; }, 0);

  var minText = function (m) { return String(m).replace(".", ","); };
  var uhr = function (sek) {
    sek = Math.max(0, Math.round(sek));
    return Math.floor(sek / 60) + ":" + String(sek % 60).padStart(2, "0");
  };

  /* ---------- Darstellungsgröße ---------- */
  function skalieren() {
    var r = buehne.getBoundingClientRect();
    if (!r.width || !r.height) return;
    var s = Math.min(r.width / 1920, r.height / 1080);
    leinwand.style.setProperty("--skala", s);
    if (window.FolienSzenen) window.FolienSzenen.aufloesung(s);
  }

  /* ---------- Fenster-Synchronisation ---------- */
  var kanal = (function () {
    var empfaenger = function () {};
    var bc = null;
    if ("BroadcastChannel" in window) {
      try { bc = new BroadcastChannel("kepler-praesentation"); bc.onmessage = function (e) { empfaenger(e.data); }; } catch (e) { bc = null; }
    }
    if (!bc) {
      window.addEventListener("storage", function (e) {
        if (e.key === "kepler-praesentation" && e.newValue) { try { empfaenger(JSON.parse(e.newValue)); } catch (err) { /* ignorieren */ } }
      });
    }
    return {
      senden: function (d) {
        if (bc) bc.postMessage(d);
        else { try { localStorage.setItem("kepler-praesentation", JSON.stringify(Object.assign({ z: Date.now() }, d))); } catch (e) { /* ignorieren */ } }
      },
      empfangen: function (fn) { empfaenger = fn; },
    };
  })();

  /* ---------- Folie zeigen ---------- */
  function zeige(i, senden) {
    i = Math.max(0, Math.min(anzahl - 1, i));
    if (i === aktuell) return;
    var vorher = aktuell;
    aktuell = i;
    folien.forEach(function (f, k) {
      var an = k === i;
      f.classList.toggle("aktiv", an);
      f.classList.toggle("vorher", k < i);
      f.setAttribute("aria-hidden", an ? "false" : "true");
      f.inert = !an;
    });
    var d = daten[i];
    leinwand.dataset.person = d.person;
    body.dataset.person = d.person;
    $("zaehler").textContent = (i + 1) + " / " + anzahl;
    $("fuss-nummer").textContent = (i + 1) + " / " + anzahl;
    $("fortschritt").style.width = ((i + 1) / anzahl) * 100 + "%";
    leinwand.classList.toggle("ist-titel", i === 0);
    $("ansage").textContent = "Folie " + (i + 1) + " von " + anzahl + ": " + d.titel;
    if (window.FolienSzenen) window.FolienSzenen.aktivieren(folien[i]);
    notizfeldFuellen();
    referentFuellen();
    if (history.replaceState) history.replaceState(null, "", location.pathname + location.search + "#" + (i + 1));
    if (senden !== false) kanal.senden({ typ: "folie", nr: i });
    folienuhrStart = Date.now();
    // Die Uhr startet von selbst, sobald von der Titelfolie weitergeblättert wird.
    if (referentModus && !uhrGestartet && vorher === 0 && i === 1) uhrStarten();
  }
  var weiter = function () { zeige(aktuell + 1); };
  var zurueck = function () { zeige(aktuell - 1); };

  function schwarz(an, senden) {
    buehne.classList.toggle("schwarz", an);
    if (senden !== false) kanal.senden({ typ: "schwarz", an: an });
  }

  kanal.empfangen(function (d) {
    if (!d) return;
    if (d.typ === "folie") zeige(d.nr, false);
    else if (d.typ === "schwarz") schwarz(d.an, false);
    else if (d.typ === "hallo" && !referentModus) {
      kanal.senden({ typ: "folie", nr: aktuell });
      kanal.senden({ typ: "schwarz", an: buehne.classList.contains("schwarz") });
    }
  });

  /* ---------- Sprechtext unter der Folie ---------- */
  function kopfzeile(d) {
    return '<span class="punkt" aria-hidden="true"></span>' + d.name;
  }

  function notizfeldFuellen() {
    var feld = $("notizfeld");
    if (feld.hidden || aktuell < 0) return;
    var d = daten[aktuell];
    $("nf-sprecher").innerHTML = kopfzeile(d);
    $("nf-sprecher").dataset.person = d.person;
    $("nf-info").textContent = "Folie " + d.nr + " von " + anzahl + " · ca. " + minText(d.minuten) + " min";
    $("nf-text").innerHTML = d.notiz;
    $("nf-text").scrollTop = 0;
  }

  function notizfeldUmschalten() {
    var feld = $("notizfeld");
    feld.hidden = !feld.hidden;
    body.classList.toggle("mit-notizen", !feld.hidden);
    document.querySelector('[data-aktion="notizen"]').setAttribute("aria-pressed", feld.hidden ? "false" : "true");
    notizfeldFuellen();
    skalieren();
  }

  /* ---------- Referentenansicht ---------- */
  var uhrStartZeit = 0, uhrLaeuft = false, uhrGestartet = false, uhrVorher = 0, folienuhrStart = Date.now(), schrift = 1;

  function uhrStarten() {
    if (uhrLaeuft) { uhrVorher += (Date.now() - uhrStartZeit) / 1000; uhrLaeuft = false; }
    else { uhrStartZeit = Date.now(); uhrLaeuft = true; uhrGestartet = true; }
    $("ref-start").textContent = uhrLaeuft ? "Uhr anhalten" : "Uhr weiterlaufen lassen";
    uhrTick();
  }

  function uhrTick() {
    if (!referentModus || aktuell < 0) return;
    var gesamt = uhrVorher + (uhrLaeuft ? (Date.now() - uhrStartZeit) / 1000 : 0);
    var folie = (Date.now() - folienuhrStart) / 1000;
    var d = daten[aktuell];
    $("ref-gesamt").textContent = uhr(gesamt);
    $("ref-folienzeit").textContent = uhr(folie);
    var ueber = folie > d.minuten * 60 + 15;
    $("ref-folienzeit").classList.toggle("drueber", ueber);
    var plan = planEnde[aktuell] * 60;
    var abw = gesamt - plan;
    $("ref-plan").textContent = uhrGestartet
      ? "Plan bis Folienende: " + uhr(plan) + (abw > 30 ? " · " + uhr(abw) + " drüber" : "")
      : "Ziel ca. " + ZIEL_MINUTEN + ":00";
    $("ref-plan").classList.toggle("drueber", uhrGestartet && abw > 30);
  }

  function referentFuellen() {
    if (!referentModus || aktuell < 0) return;
    var d = daten[aktuell];
    $("ref-sprecher").innerHTML = kopfzeile(d);
    $("ref-sprecher").dataset.person = d.person;
    $("ref-folie").textContent = "Folie " + d.nr + " von " + anzahl + " · " + d.titel;
    $("ref-soll").textContent = "Soll ca. " + minText(d.minuten) + " min";
    $("ref-notiz").innerHTML = d.notiz;
    $("ref-notiz").scrollTop = 0;
    var n = daten[aktuell + 1];
    var el = $("ref-naechste");
    if (n) {
      var wechsel = n.person !== d.person;
      el.innerHTML = "<span>Als Nächstes:</span> Folie " + n.nr + " · " + n.titel +
        (wechsel ? ' <strong class="wechsel" data-person="' + n.person + '">Wechsel zu ' + n.name + "</strong>" : "");
    } else {
      el.innerHTML = "<span>Letzte Folie.</span> Danach: Fragen beantworten.";
    }
    uhrTick();
  }

  function referentEinrichten() {
    body.dataset.ansicht = "referent";
    document.title = "Referentenansicht – " + document.title;
    $("referent").hidden = false;
    $("leiste").hidden = true;
    $("ref-start").addEventListener("click", uhrStarten);
    $("ref-null").addEventListener("click", function () {
      uhrLaeuft = false; uhrGestartet = false; uhrVorher = 0; folienuhrStart = Date.now();
      $("ref-start").textContent = "Uhr starten";
      uhrTick();
    });
    var schriftSetzen = function (f) { schrift = Math.max(0.8, Math.min(1.6, f)); $("ref-notiz").style.fontSize = schrift * 100 + "%"; };
    $("ref-kleiner").addEventListener("click", function () { schriftSetzen(schrift - 0.1); });
    $("ref-groesser").addEventListener("click", function () { schriftSetzen(schrift + 0.1); });
    setInterval(uhrTick, 500);
    kanal.senden({ typ: "hallo" });
  }

  function referentOeffnen() {
    var url = location.pathname + "?ansicht=referent#" + (aktuell + 1);
    var w = window.open(url, "kepler-referent", "width=1280,height=800");
    if (!w) zeigeTipp("Das Fenster wurde blockiert. Bitte Pop-ups für diese Seite erlauben.", 6000);
  }

  /* ---------- Übersicht ---------- */
  function uebersichtBauen() {
    var liste = $("ue-liste");
    liste.innerHTML = "";
    daten.forEach(function (d, i) {
      var li = document.createElement("li");
      var b = document.createElement("button");
      b.type = "button";
      b.className = "ue-folie";
      b.dataset.person = d.person;
      b.innerHTML = '<span class="ue-nr">' + d.nr + '</span><span class="ue-titel">' + d.titel +
        '</span><span class="ue-info"><span class="punkt" aria-hidden="true"></span>' + d.name + " · ca. " + minText(d.minuten) + " min</span>";
      b.addEventListener("click", function () { schliessen(); zeige(i); });
      li.appendChild(b);
      liste.appendChild(li);
    });
    var summe = planEnde[anzahl - 1];
    var proPerson = NAMEN.map(function (n, k) {
      var m = daten.filter(function (d) { return d.person === k + 1; }).reduce(function (s, d) { return s + d.minuten; }, 0);
      return n + " " + minText(m) + " min";
    });
    $("ue-gesamt").textContent = "Gesamt ca. " + minText(summe) + " min + Fragen · " + proPerson.join(" · ");
  }

  var offen = null, zuletztFokus = null;
  function oeffnen(id) {
    schliessen();
    offen = $(id);
    zuletztFokus = document.activeElement;
    offen.hidden = false;
    if (id === "uebersicht") {
      var aktiv = offen.querySelectorAll(".ue-folie")[aktuell];
      offen.querySelectorAll(".ue-folie").forEach(function (b, k) { b.classList.toggle("aktiv", k === aktuell); });
      (aktiv || offen.querySelector("button")).focus();
    } else {
      offen.querySelector("button").focus();
    }
  }
  function schliessen() {
    if (!offen) return;
    offen.hidden = true;
    offen = null;
    if (zuletztFokus && zuletztFokus.focus) zuletztFokus.focus();
  }

  /* ---------- Druckfassung der Sprechtexte ---------- */
  function druckBauen() {
    var h = "<h1>Das 2. Keplersche Gesetz – Sprechtexte</h1>";
    h += "<p class='druck-info'>Präsentation für die 10. Klasse, ca. " + ZIEL_MINUTEN + " Minuten. Auf den Folien stehen nur Stichpunkte, erklärt wird mündlich.</p>";
    h += "<table><tr><th>Person</th><th>Folien</th><th>Sprechzeit</th></tr>";
    NAMEN.forEach(function (n, k) {
      var eigene = daten.filter(function (d) { return d.person === k + 1; });
      if (!eigene.length) return;
      var m = eigene.reduce(function (s, d) { return s + d.minuten; }, 0);
      h += "<tr><td>" + n + "</td><td>" + eigene.map(function (d) { return d.nr; }).join(", ") + "</td><td>ca. " + minText(m) + " min</td></tr>";
    });
    h += "<tr><td><b>Gesamt</b></td><td>" + anzahl + " Folien</td><td><b>ca. " + minText(planEnde[anzahl - 1]) + " min</b> + Fragen</td></tr></table>";
    var letzte = 0;
    daten.forEach(function (d) {
      if (d.person !== letzte) {
        if (letzte) h += "</section>";
        h += "<section><h2>" + d.name + "</h2>";
        letzte = d.person;
      }
      h += "<h3>Folie " + d.nr + ": " + d.titel + " <small>(ca. " + minText(d.minuten) + " min)</small></h3>" + d.notiz;
    });
    h += "</section>";
    $("druck").innerHTML = h;
  }

  /* ---------- Kurzer Hinweis ---------- */
  var tippTimer = 0;
  function zeigeTipp(html, ms) {
    var t = $("tipp");
    if (html) t.innerHTML = html;
    t.classList.add("sichtbar");
    clearTimeout(tippTimer);
    tippTimer = setTimeout(function () { t.classList.remove("sichtbar"); }, ms || 5000);
  }

  /* ---------- Vollbild ---------- */
  var vollbildMoeglich = !!(document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen);
  function vollbild() {
    var el = document.documentElement;
    if (document.fullscreenElement || document.webkitFullscreenElement) {
      (document.exitFullscreen || document.webkitExitFullscreen).call(document);
    } else if (vollbildMoeglich) {
      var r = (el.requestFullscreen || el.webkitRequestFullscreen).call(el);
      if (r && r.catch) r.catch(function () {});
    }
  }

  /* ---------- Aktionen ---------- */
  var aktionen = {
    weiter: weiter,
    zurueck: zurueck,
    uebersicht: function () { oeffnen("uebersicht"); },
    hilfe: function () { oeffnen("hilfe"); },
    notizen: notizfeldUmschalten,
    referent: referentOeffnen,
    vollbild: vollbild,
    drucken: function () { schliessen(); window.print(); },
    schliessen: schliessen,
  };
  document.addEventListener("click", function (e) {
    var b = e.target.closest("[data-aktion]");
    if (b && aktionen[b.dataset.aktion]) { e.preventDefault(); aktionen[b.dataset.aktion](); }
  });
  document.querySelectorAll(".ueberlagerung").forEach(function (u) {
    u.addEventListener("click", function (e) { if (e.target === u) schliessen(); });
  });

  document.addEventListener("keydown", function (e) {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    var k = e.key;
    if (offen) {
      if (k === "Escape") { e.preventDefault(); schliessen(); }
      else if (k === "Tab") {
        var ziele = offen.querySelectorAll("button, a[href]");
        var erstes = ziele[0], letztes = ziele[ziele.length - 1];
        if (e.shiftKey && document.activeElement === erstes) { e.preventDefault(); letztes.focus(); }
        else if (!e.shiftKey && document.activeElement === letztes) { e.preventDefault(); erstes.focus(); }
      }
      return;
    }
    var ziel = e.target;
    var aufKnopf = ziel && ziel.closest && ziel.closest("button, a");
    if (k === "ArrowRight" || k === "ArrowDown" || k === "PageDown" || (k === " " && !aufKnopf) || (k === "Enter" && !aufKnopf)) { e.preventDefault(); weiter(); }
    else if (k === "ArrowLeft" || k === "ArrowUp" || k === "PageUp" || k === "Backspace") { e.preventDefault(); zurueck(); }
    else if (k === "Home") { e.preventDefault(); zeige(0); }
    else if (k === "End") { e.preventDefault(); zeige(anzahl - 1); }
    else if (/^[1-9]$/.test(k) && +k <= anzahl) { zeige(+k - 1); }
    else if (k === "f" || k === "F") vollbild();
    else if (k === "n" || k === "N") { if (!referentModus) notizfeldUmschalten(); }
    else if (k === "o" || k === "O") oeffnen("uebersicht");
    else if (k === "r" || k === "R") { if (!referentModus) referentOeffnen(); }
    else if (k === "p" || k === "P") { if (window.FolienSzenen) window.FolienSzenen.alleUmschalten(); }
    else if (k === "b" || k === "B" || k === ".") schwarz(!buehne.classList.contains("schwarz"));
    else if (k === "?" || k === "h" || k === "H") oeffnen("hilfe");
    else if (k === "Escape" && buehne.classList.contains("schwarz")) schwarz(false);
  });

  /* Wischen auf Touch-Geräten */
  var start = null;
  buehne.addEventListener("touchstart", function (e) {
    if (e.touches.length === 1) start = { x: e.touches[0].clientX, y: e.touches[0].clientY };
  }, { passive: true });
  buehne.addEventListener("touchend", function (e) {
    if (!start) return;
    var t = e.changedTouches[0], dx = t.clientX - start.x, dy = t.clientY - start.y;
    start = null;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.3) { if (dx < 0) weiter(); else zurueck(); }
  }, { passive: true });

  /* Steuerleiste blendet sich bei Mausruhe aus */
  var ruheTimer = 0;
  function bewegt() {
    body.classList.remove("ruhig");
    clearTimeout(ruheTimer);
    ruheTimer = setTimeout(function () {
      if (!$("leiste").matches(":hover, :focus-within")) body.classList.add("ruhig");
    }, 2600);
  }
  document.addEventListener("mousemove", bewegt);

  /* ---------- Start ---------- */
  if (!vollbildMoeglich) document.querySelector('[data-aktion="vollbild"]').hidden = true;
  if (window.FolienSzenen) window.FolienSzenen.einrichten(leinwand);
  uebersichtBauen();
  druckBauen();
  if (referentModus) referentEinrichten();
  if ("ResizeObserver" in window) new ResizeObserver(skalieren).observe(buehne);
  else window.addEventListener("resize", skalieren);
  skalieren();
  var ausHash = parseInt(location.hash.slice(1), 10);
  zeige(ausHash >= 1 && ausHash <= anzahl ? ausHash - 1 : 0, false);
  body.classList.add("bereit");
  if (!referentModus) {
    var touch = window.matchMedia && window.matchMedia("(hover: none)").matches;
    zeigeTipp(touch ? "Zum Blättern wischen oder unten die Pfeile antippen" : null, 6000);
    bewegt();
  }
  window.addEventListener("hashchange", function () {
    var n = parseInt(location.hash.slice(1), 10);
    if (n >= 1 && n <= anzahl) zeige(n - 1);
  });

  // für Tests
  window.Praesentation = { zeige: zeige, aktuell: function () { return aktuell; }, daten: daten };
})();
