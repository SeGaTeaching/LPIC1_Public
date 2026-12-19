/* ===========================================================================
   Lernportal – Verhalten
   ---------------------------------------------------------------------------
   Eine Datei, sieben abgeschlossene Bausteine. Jeder prüft selbst, ob es auf
   der aktuellen Seite etwas für ihn zu tun gibt.

   Regel für dieses Portal: kein fetch(), kein Modul-Import. Beides scheitert
   unter file://. Datenbestände (z. B. ein späterer Suchindex) werden als
   JS-Datei ausgeliefert, die eine globale Variable setzt – dann bleibt das
   Portal ein Ordner, den man doppelklickt.

     1  Themenumschalter (hell / dunkel)
     2  Lesefortschritt
     3  "Auf dieser Seite" mit Scroll-Mitlauf
     4  Schubladen auf schmalen Fenstern (Navigation links, Inhalt rechts)
     5  Karteikarten
     6  Multiple Choice
     7  Nachschlagen: Suche, A–Z, Themen- und Ergänzungs-Filter
        (Glossar und Befehlsreferenz)
     8  Druck: alle Klappboxen öffnen
   =========================================================================== */

(function () {
  "use strict";

  document.documentElement.classList.add("js");

  /* ------------------------------------------------- 1 Themenumschalter */
  // Drei Zustände: keine Festlegung (Systemvorgabe), "hell", "dunkel".
  (function thema() {
    var wurzel = document.documentElement;
    var schalter = document.querySelector(".themaschalter");

    try {
      var gemerkt = localStorage.getItem("portal-thema");
      if (gemerkt === "hell" || gemerkt === "dunkel") {
        wurzel.setAttribute("data-thema", gemerkt);
      }
    } catch (e) { /* localStorage kann gesperrt sein – dann eben Systemvorgabe */ }

    if (!schalter) return;
    schalter.addEventListener("click", function () {
      var dunkelJetzt = wurzel.getAttribute("data-thema")
        ? wurzel.getAttribute("data-thema") === "dunkel"
        : window.matchMedia("(prefers-color-scheme: dark)").matches;
      var neu = dunkelJetzt ? "hell" : "dunkel";
      wurzel.setAttribute("data-thema", neu);
      try { localStorage.setItem("portal-thema", neu); } catch (e) {}
      schalter.setAttribute("aria-label",
        neu === "dunkel" ? "Zur hellen Ansicht wechseln" : "Zur dunklen Ansicht wechseln");
    });
  })();

  /* --------------------------------------------------- 2 Lesefortschritt */
  (function fortschritt() {
    var balken = document.querySelector(".fortschritt");
    if (!balken) return;

    function messen() {
      var hoehe = document.documentElement.scrollHeight - window.innerHeight;
      var anteil = hoehe > 40 ? (window.scrollY / hoehe) : 0;
      balken.style.width = Math.min(100, Math.max(0, anteil * 100)).toFixed(2) + "%";
    }
    var laeuft = false;
    window.addEventListener("scroll", function () {
      if (laeuft) return;
      laeuft = true;
      requestAnimationFrame(function () { messen(); laeuft = false; });
    }, { passive: true });
    window.addEventListener("resize", messen);
    messen();
  })();

  /* ------------------------------------ 3 "Auf dieser Seite" mit Mitlauf */
  (function inhaltsverzeichnis() {
    var toc = document.querySelector(".toc");
    if (!toc) return;
    var links = [].slice.call(toc.querySelectorAll("a[href^='#']"));
    if (!links.length) return;

    var ziele = links.map(function (a) {
      return document.getElementById(decodeURIComponent(a.getAttribute("href").slice(1)));
    });

    function hervorheben() {
      var grenze = window.scrollY + 140;
      var treffer = 0;
      for (var i = 0; i < ziele.length; i++) {
        if (ziele[i] && ziele[i].offsetTop <= grenze) treffer = i;
      }
      // Ganz unten immer den letzten Punkt markieren.
      if (window.innerHeight + window.scrollY >= document.body.offsetHeight - 4) {
        treffer = links.length - 1;
      }
      links.forEach(function (a, i) { a.classList.toggle("hier", i === treffer); });
    }

    var laeuft = false;
    window.addEventListener("scroll", function () {
      if (laeuft) return;
      laeuft = true;
      requestAnimationFrame(function () { hervorheben(); laeuft = false; });
    }, { passive: true });
    hervorheben();
  })();

  /* ------------------------------------------------- 3b Seitenleiste-Gruppen */
  // Beim ersten Besuch ist nur die Gruppe der aktuellen Seite offen (das
  // entscheidet der Generator). Was der Nutzer danach selbst auf- oder
  // zuklappt, bleibt für alle Seiten des Portals erhalten. Die Gruppe mit der
  // aktuellen Seite wird immer geöffnet – sonst stünde man vor einer Leiste,
  // die den eigenen Standort verbirgt.
  (function navgruppen() {
    var nav = document.querySelector(".navseite");
    if (!nav) return;
    var SCHLUESSEL = "portal-nav-gruppen";
    var stand = {};
    try { stand = JSON.parse(localStorage.getItem(SCHLUESSEL) || "{}") || {}; } catch (e) {}

    var gruppen = [].slice.call(nav.querySelectorAll("details.nav-gruppe"));
    gruppen.forEach(function (g) {
      var name = g.dataset.gruppe;
      if (name && Object.prototype.hasOwnProperty.call(stand, name)) g.open = !!stand[name];
      if (g.querySelector("a.hier")) g.open = true;
    });
    // Zuhörer erst nach dem Herstellen des Anfangszustands, sonst schreibt
    // sich die Wiederherstellung selbst zurück.
    gruppen.forEach(function (g) {
      var name = g.dataset.gruppe;
      if (!name) return;
      g.addEventListener("toggle", function () {
        stand[name] = g.open;
        try { localStorage.setItem(SCHLUESSEL, JSON.stringify(stand)); } catch (e) {}
      });
    });

    // Den aktuellen Punkt in den sichtbaren Bereich der Leiste holen – ohne
    // die Seite selbst zu bewegen.
    var hier = nav.querySelector("a.hier");
    if (hier) {
      var leiste = nav.getBoundingClientRect();
      var punkt = hier.getBoundingClientRect();
      if (punkt.top < leiste.top + 8 || punkt.bottom > leiste.bottom - 8) {
        nav.scrollTop += (punkt.top - leiste.top) - nav.clientHeight / 3;
      }
    }
  })();

  /* ------------------------------------- 4 Schubladen links und rechts */
  // Zwei Schubladen: die Navigation (links, .menuknopf) und „Auf dieser
  // Seite" (rechts, .tocknopf). Welche Fensterbreite sie zur Schublade macht,
  // entscheidet allein portal.css (Abschnitt 10) – hier steht nur das
  // Verhalten: eine öffnet, die andere schließt; Schleier, Escape und ein
  // gewählter Link schließen alles. Ändert sich die Fensterbreite, wird
  // ebenfalls geschlossen – sonst bliebe ein Schleier über einer Spalte
  // liegen, die inzwischen wieder fest am Rand steht.
  (function schubladen() {
    var schatten = document.querySelector(".navschatten");
    var paare = [
      [document.querySelector(".menuknopf"), document.querySelector(".navseite")],
      [document.querySelector(".tocknopf"), document.querySelector(".toc")]
    ].filter(function (p) { return p[0] && p[1]; });
    if (!paare.length) return;

    function zu() {
      paare.forEach(function (p) {
        p[1].classList.remove("offen");
        p[0].setAttribute("aria-expanded", "false");
      });
      if (schatten) schatten.classList.remove("sichtbar");
    }
    paare.forEach(function (p) {
      var knopf = p[0], lade = p[1];
      knopf.addEventListener("click", function () {
        var warOffen = lade.classList.contains("offen");
        zu();
        if (warOffen) return;
        lade.classList.add("offen");
        knopf.setAttribute("aria-expanded", "true");
        if (schatten) schatten.classList.add("sichtbar");
      });
      lade.addEventListener("click", function (e) {
        if (e.target.closest && e.target.closest("a")) zu();
      });
    });
    if (schatten) schatten.addEventListener("click", zu);
    document.addEventListener("keydown", function (e) { if (e.key === "Escape") zu(); });
    var breite = window.innerWidth;
    window.addEventListener("resize", function () {
      if (window.innerWidth !== breite) { breite = window.innerWidth; zu(); }
    });
  })();

  /* ------------------------------------------------------ 5 Karteikarten */
  // Vorne die Frage. Der Tipp ist sofort erreichbar, die Erklärung erst nach
  // der Antwort – die Reihenfolge ist der eigentliche Sinn einer Karteikarte.
  (function karteikarten() {
    var karten = [].slice.call(document.querySelectorAll(".karte--frage"));
    if (!karten.length) return;

    var zaehler = document.querySelector(".kartenleiste .zaehler");
    var alleKnopf = document.querySelector(".kartenleiste .alle-aufdecken");

    function stand() {
      if (!zaehler) return;
      var auf = karten.filter(function (k) { return k.classList.contains("aufgedeckt"); }).length;
      zaehler.textContent = auf + " von " + karten.length + " aufgedeckt";
    }

    function aufdecken(karte) {
      if (karte.classList.contains("aufgedeckt")) return;
      karte.classList.add("aufgedeckt");
      karte.querySelectorAll("details[data-gesperrt]").forEach(function (d) {
        d.removeAttribute("data-gesperrt");
      });
      stand();
    }

    karten.forEach(function (karte) {
      var knopf = karte.querySelector(".karte-aufdecken");
      if (knopf) knopf.addEventListener("click", function () { aufdecken(karte); });

      // Gesperrte Klappbox bleibt zu, bis die Antwort da ist.
      karte.querySelectorAll("details").forEach(function (d) {
        d.addEventListener("click", function (e) {
          if (d.hasAttribute("data-gesperrt")) e.preventDefault();
        });
      });
    });

    if (alleKnopf) {
      alleKnopf.addEventListener("click", function () {
        var allesAuf = karten.every(function (k) { return k.classList.contains("aufgedeckt"); });
        if (allesAuf) {
          karten.forEach(function (k) {
            k.classList.remove("aufgedeckt");
            k.querySelectorAll(".karte-fuss details").forEach(function (d) {
              d.open = false;
              if (d.dataset.rolle === "erklaerung") d.setAttribute("data-gesperrt", "");
            });
          });
          alleKnopf.textContent = "Alle aufdecken";
        } else {
          karten.forEach(aufdecken);
          alleKnopf.textContent = "Alle zuklappen";
        }
        stand();
      });
    }
    stand();
  })();

  /* ---------------------------------------------------- 6 Multiple Choice */
  (function multiplechoice() {
    var fragen = [].slice.call(document.querySelectorAll(".mc"));
    if (!fragen.length) return;
    var anzeige = document.querySelector(".mc-leiste .punktestand");
    var reset = document.querySelector(".mc-leiste .neu");

    function stand() {
      if (!anzeige) return;
      var beantwortet = 0, richtig = 0;
      fragen.forEach(function (f) {
        if (!f.classList.contains("beantwortet")) return;
        beantwortet++;
        var gewaehlt = f.querySelector("input:checked");
        if (gewaehlt && gewaehlt.value === f.dataset.richtig) richtig++;
      });
      var text = beantwortet + " von " + fragen.length + " beantwortet · " + richtig + " richtig";
      if (beantwortet) {
        var quote = Math.round(richtig / beantwortet * 100);
        text += " (" + quote + " %)";
        if (beantwortet === fragen.length) {
          text += quote >= 80 ? " · Ziel erreicht" : " · Ziel sind 80 %";
        }
      }
      anzeige.textContent = text;
    }

    fragen.forEach(function (f) {
      f.querySelectorAll("input[type=radio]").forEach(function (r) {
        r.addEventListener("change", function () {
          if (f.classList.contains("beantwortet")) return;
          f.classList.add("beantwortet");
          f.querySelectorAll(".mc-option").forEach(function (o) {
            var eingabe = o.querySelector("input");
            if (eingabe.value === f.dataset.richtig) o.classList.add("richtig");
            else if (eingabe.checked) o.classList.add("falsch");
            eingabe.disabled = true;
          });
          stand();
        });
      });
    });

    if (reset) reset.addEventListener("click", function () { location.reload(); });
    stand();
  })();

  /* -------------------------------------- 7 Nachschlagen: Suche + Filter */
  // Deckt Glossar (.eintrag) und Befehlsreferenz (.ref-eintrag) ab. Ein Eintrag
  // ist sichtbar, wenn er zugleich (a) den Suchtext, (b) den aktiven
  // Themen-Chip (oder "Alle") und (c) den Ergänzungs-Filter erfüllt. Alles ohne
  // Reload und ohne externe Abhängigkeit.
  (function nachschlagen() {
    var feld = document.querySelector(".suchfeld");
    if (!feld) return;
    var eintraege = [].slice.call(
      document.querySelectorAll(".eintrag, .ref-eintrag"));
    var gruppen = [].slice.call(document.querySelectorAll(".buchstabe"));
    var treffer = document.querySelector(".treffer");
    var chips = [].slice.call(document.querySelectorAll(".filter-chip[data-bereich]"));
    var ergKnopf = document.querySelector(".erg-toggle");
    var gesamt = eintraege.length;  // Referenz: Befehle und Schreibweisen-Gruppen
    var istReferenz = document.querySelector(".ref-eintrag") !== null;
    var wort = istReferenz ? "Befehlen" : "Begriffen";
    var wortGesamt = istReferenz ? "Befehle" : "Begriffe";

    var aktiverBereich = "alle";
    var ergAusblenden = false;

    // Suchtext einmal vorbereiten statt bei jedem Tastendruck neu einsammeln.
    eintraege.forEach(function (e) {
      e.dataset.suchtext = (e.textContent || "").toLowerCase();
    });

    function filtern() {
      var q = feld.value.trim().toLowerCase();
      var sichtbar = 0;
      eintraege.forEach(function (e) {
        var passtSuche = !q || e.dataset.suchtext.indexOf(q) !== -1;
        // Ein Befehl kann in mehreren Bereichen vorkommen: data-bereich="103 104".
        var passtBereich = aktiverBereich === "alle"
          || (" " + (e.dataset.bereich || "") + " ").indexOf(" " + aktiverBereich + " ") !== -1;
        var passtErg = !ergAusblenden || e.dataset.erg !== "1";
        var passt = passtSuche && passtBereich && passtErg;
        e.hidden = !passt;
        if (passt) sichtbar++;
      });
      // Buchstabengruppen ohne sichtbaren Eintrag ausblenden.
      gruppen.forEach(function (g) {
        var hat = false, n = g.nextElementSibling;
        while (n && !n.classList.contains("buchstabe")) {
          if ((n.classList.contains("eintrag") || n.classList.contains("ref-eintrag"))
              && !n.hidden) { hat = true; break; }
          n = n.nextElementSibling;
        }
        g.hidden = !hat;
      });
      if (treffer) {
        var gefiltert = q || aktiverBereich !== "alle" || ergAusblenden;
        treffer.textContent = gefiltert
          ? sichtbar + " von " + gesamt + " " + wort
          : gesamt + " " + wortGesamt;
      }
    }

    chips.forEach(function (chip) {
      chip.addEventListener("click", function () {
        aktiverBereich = chip.dataset.bereich;
        chips.forEach(function (c) {
          var an = c === chip;
          c.classList.toggle("aktiv", an);
          c.setAttribute("aria-pressed", an ? "true" : "false");
        });
        filtern();
      });
    });

    if (ergKnopf) {
      ergKnopf.addEventListener("click", function () {
        ergAusblenden = !ergAusblenden;
        ergKnopf.classList.toggle("aktiv", ergAusblenden);
        ergKnopf.setAttribute("aria-pressed", ergAusblenden ? "true" : "false");
        ergKnopf.textContent = ergAusblenden
          ? "Ergänzung einblenden" : "Ergänzung ausblenden";
        filtern();
      });
    }

    feld.addEventListener("input", filtern);
    feld.addEventListener("keydown", function (e) {
      if (e.key === "Escape") { feld.value = ""; filtern(); }
    });
    // Tastenkürzel "/" springt ins Suchfeld – Konvention aus Doku-Portalen.
    document.addEventListener("keydown", function (e) {
      if (e.key === "/" && document.activeElement !== feld) {
        e.preventDefault();
        feld.focus();
      }
    });
    filtern();
  })();

  /* ------------------------------------------------------------ 8 Druck */
  // CSS kann ein <details> nicht aufklappen. Vor dem Druck alles öffnen,
  // danach den Zustand zurücksetzen.
  (function drucken() {
    var vorher = null;
    window.addEventListener("beforeprint", function () {
      var alle = [].slice.call(document.querySelectorAll("details"));
      vorher = alle.map(function (d) { return d.open; });
      alle.forEach(function (d) { d.open = true; });
    });
    window.addEventListener("afterprint", function () {
      if (!vorher) return;
      [].slice.call(document.querySelectorAll("details")).forEach(function (d, i) {
        d.open = vorher[i];
      });
      vorher = null;
    });
  })();

  // ---- Terminal-Sitzung: nur die Befehle kopieren (Grundregeln A10d) ----
  // Der Knopf steht versteckt im HTML und wird erst hier eingeblendet – ohne
  // JavaScript gibt es also keinen toten Knopf. navigator.clipboard verlangt
  // einen sicheren Kontext; unter file:// greift deshalb execCommand.
  (function befehleKopieren() {
    function kopieren(text, fertig) {
      if (navigator.clipboard && window.isSecureContext) {
        navigator.clipboard.writeText(text).then(fertig, function () {});
        return;
      }
      var feld = document.createElement("textarea");
      feld.value = text;
      feld.setAttribute("readonly", "");
      feld.style.position = "absolute";
      feld.style.left = "-9999px";
      document.body.appendChild(feld);
      feld.select();
      try { if (document.execCommand("copy")) fertig(); } catch (e) {}
      document.body.removeChild(feld);
    }
    [].slice.call(document.querySelectorAll(".codewrap.terminal")).forEach(function (kasten) {
      var knopf = kasten.querySelector(".t-kopieren");
      if (!knopf) return;
      knopf.hidden = false;
      knopf.addEventListener("click", function () {
        var zeilen = [].slice.call(kasten.querySelectorAll(".t-cmd"))
          .map(function (z) { return z.textContent; });
        kopieren(zeilen.join("\n") + "\n", function () {
          knopf.textContent = "Kopiert";
          setTimeout(function () { knopf.textContent = "Befehle kopieren"; }, 1500);
        });
      });
    });
  })();

  // ---- Ergänzung im Lerntext ausblenden (Stufen, Grundregeln A7) ----
  // Der Schalter steht nur auf Seiten mit abgesetztem Ergänzungsstoff
  // (Klasse erg-stoff). Die Wahl gilt seitenübergreifend für diesen Browser;
  // ohne Speicher (privates Fenster) funktioniert er trotzdem je Seite.
  (function ergaenzungSchalter() {
    var knopf = document.querySelector(".erg-umschalter");
    if (!knopf) return;
    var SCHLUESSEL = "portal-erg-aus";
    function setzen(aus) {
      document.body.classList.toggle("erg-aus", aus);
      knopf.classList.toggle("aktiv", aus);
      knopf.setAttribute("aria-pressed", aus ? "true" : "false");
      knopf.textContent = aus ? "Ergänzung einblenden" : "Ergänzung ausblenden";
    }
    // Voreinstellung: Ergaenzung ausgeblendet (Entscheidung 27.11.2026) -
    // wer sie sehen will, blendet sie ein; die Wahl bleibt gespeichert.
    var start = true;
    try {
      var gemerkt = localStorage.getItem(SCHLUESSEL);
      if (gemerkt !== null) start = gemerkt === "1";
    } catch (e) {}
    setzen(start);
    knopf.addEventListener("click", function () {
      var aus = !document.body.classList.contains("erg-aus");
      setzen(aus);
      try { localStorage.setItem(SCHLUESSEL, aus ? "1" : "0"); } catch (e) {}
    });
  })();
})();
