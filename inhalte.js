/* ==========================================================================
   INHALTE DES ADVENTSKALENDERS
   --------------------------------------------------------------------------
   Hier tragen Sie für jeden Tag ein, wer schreibt und was im Fenster steht.
   Bequemer geht es mit editor.html (im Browser öffnen, ausfüllen,
   „inhalte.js herunterladen“ und diese Datei damit ersetzen).

   Felder pro Tag:
     name           Wer schreibt? (erscheint auch im Plan „Wer schreibt wann?“)
     land           Land oder Stadt
     titel          Überschrift der Geschichte
     gruss_sprache  Sprache des Grußes, z. B. "Japanisch"
     gruss          Der Gruß selbst, z. B. "Merīkurisumasu"
     text           Der Text. Leerzeile = neuer Absatz.
     bild           Optional: Pfad zu einem Foto, z. B. "bilder/tag-05.jpg"
     bild_text      Optional: Bildunterschrift

   Leere Felder ("") sind erlaubt – das Fenster zeigt dann „noch frei“
   bzw. „Hier erzählt bald …“.
   ========================================================================== */

window.KALENDER = {
  jahr: 2026,
  kurs: "Deutschkurs",

  // true  = jedes Fenster lässt sich erst an seinem Tag öffnen
  // false = alle Fenster sind sofort offen (praktisch zum Testen)
  sperreBisDatum: false,

  tage: [
    {
      tag: 1,
      name: "Kursleitung",
      land: "Deutschland",
      titel: "Vier Kerzen bis Weihnachten",
      gruss_sprache: "Deutsch",
      gruss: "Frohe Weihnachten!",
      text: `In Deutschland beginnt die Weihnachtszeit mit dem ersten Advent, vier Sonntage vor dem 24. Dezember. Viele Familien stellen dann einen Adventskranz aus Tannenzweigen auf den Tisch. Er hat vier Kerzen: Jeden Sonntag zündet man eine Kerze mehr an.

Kinder bekommen oft einen Adventskalender – genau wie diesen. Hinter jedem Türchen wartet eine kleine Überraschung, meistens Schokolade.

In Heidelberg öffnen Ende November die Weihnachtsmärkte in der Altstadt, zum Beispiel auf dem Marktplatz und dem Universitätsplatz. Man trinkt Glühwein oder Kinderpunsch und isst gebrannte Mandeln. Und wie feiert man bei Ihnen? Öffnen Sie jeden Tag ein Fenster!`,
      bild: "",
      bild_text: ""
    },
    {
      tag: 2,
      name: "",
      land: "",
      titel: "",
      gruss_sprache: "",
      gruss: "",
      text: ``,
      bild: "",
      bild_text: ""
    },
    {
      tag: 3,
      name: "",
      land: "",
      titel: "",
      gruss_sprache: "",
      gruss: "",
      text: ``,
      bild: "",
      bild_text: ""
    },
    {
      tag: 4,
      name: "",
      land: "",
      titel: "",
      gruss_sprache: "",
      gruss: "",
      text: ``,
      bild: "",
      bild_text: ""
    },
    {
      tag: 5,
      name: "",
      land: "",
      titel: "",
      gruss_sprache: "",
      gruss: "",
      text: ``,
      bild: "",
      bild_text: ""
    },
    {
      tag: 6,
      name: "",
      land: "",
      titel: "",
      gruss_sprache: "",
      gruss: "",
      text: ``,
      bild: "",
      bild_text: ""
    },
    {
      tag: 7,
      name: "",
      land: "",
      titel: "",
      gruss_sprache: "",
      gruss: "",
      text: ``,
      bild: "",
      bild_text: ""
    },
    {
      tag: 8,
      name: "",
      land: "",
      titel: "",
      gruss_sprache: "",
      gruss: "",
      text: ``,
      bild: "",
      bild_text: ""
    },
    {
      tag: 9,
      name: "",
      land: "",
      titel: "",
      gruss_sprache: "",
      gruss: "",
      text: ``,
      bild: "",
      bild_text: ""
    },
    {
      tag: 10,
      name: "",
      land: "",
      titel: "",
      gruss_sprache: "",
      gruss: "",
      text: ``,
      bild: "",
      bild_text: ""
    },
    {
      tag: 11,
      name: "",
      land: "",
      titel: "",
      gruss_sprache: "",
      gruss: "",
      text: ``,
      bild: "",
      bild_text: ""
    },
    {
      tag: 12,
      name: "",
      land: "",
      titel: "",
      gruss_sprache: "",
      gruss: "",
      text: ``,
      bild: "",
      bild_text: ""
    },
    {
      tag: 13,
      name: "",
      land: "",
      titel: "",
      gruss_sprache: "",
      gruss: "",
      text: ``,
      bild: "",
      bild_text: ""
    },
    {
      tag: 14,
      name: "",
      land: "",
      titel: "",
      gruss_sprache: "",
      gruss: "",
      text: ``,
      bild: "",
      bild_text: ""
    },
    {
      tag: 15,
      name: "",
      land: "",
      titel: "",
      gruss_sprache: "",
      gruss: "",
      text: ``,
      bild: "",
      bild_text: ""
    },
    {
      tag: 16,
      name: "",
      land: "",
      titel: "",
      gruss_sprache: "",
      gruss: "",
      text: ``,
      bild: "",
      bild_text: ""
    },
    {
      tag: 17,
      name: "",
      land: "",
      titel: "",
      gruss_sprache: "",
      gruss: "",
      text: ``,
      bild: "",
      bild_text: ""
    },
    {
      tag: 18,
      name: "",
      land: "",
      titel: "",
      gruss_sprache: "",
      gruss: "",
      text: ``,
      bild: "",
      bild_text: ""
    },
    {
      tag: 19,
      name: "",
      land: "",
      titel: "",
      gruss_sprache: "",
      gruss: "",
      text: ``,
      bild: "",
      bild_text: ""
    },
    {
      tag: 20,
      name: "",
      land: "",
      titel: "",
      gruss_sprache: "",
      gruss: "",
      text: ``,
      bild: "",
      bild_text: ""
    },
    {
      tag: 21,
      name: "",
      land: "",
      titel: "",
      gruss_sprache: "",
      gruss: "",
      text: ``,
      bild: "",
      bild_text: ""
    },
    {
      tag: 22,
      name: "",
      land: "",
      titel: "",
      gruss_sprache: "",
      gruss: "",
      text: ``,
      bild: "",
      bild_text: ""
    },
    {
      tag: 23,
      name: "",
      land: "",
      titel: "",
      gruss_sprache: "",
      gruss: "",
      text: ``,
      bild: "",
      bild_text: ""
    },
    {
      tag: 24,
      name: "",
      land: "",
      titel: "",
      gruss_sprache: "",
      gruss: "",
      text: ``,
      bild: "",
      bild_text: ""
    }
  ]
};
