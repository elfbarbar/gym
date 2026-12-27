/* Übungswissen für den Pull-Tag. Setzt nur window.GymLib.
   tempo = [Gewicht ablassen, Pause in der Dehnung, Gewicht heben, Pause in der Endposition] in Sekunden.
   Das gilt auch für Züge von oben: Beim Latzug heißt "ablassen", dass die Arme nach oben gehen. */
window.GymLib = Object.assign(window.GymLib || {}, {

  butterfly_reverse: {
    muscles: { primary: ["schulter_h"], secondary: ["trapez"] },
    setup: [
      "Brust ans Polster, Sitz so hoch, dass die Griffe auf Schulterhöhe sind.",
      "Hebelarme ganz nach vorn stellen. Raster und Griffe sind je nach Gerät anders.",
      "Griffe locker fassen, Ellbogen leicht gebeugt, Schultern tief."
    ],
    steps: [
      "Start: Arme vor dir, das Gewicht schwebt schon knapp über dem Stapel.",
      "Führ die Arme im weiten Bogen nach außen, bis sie auf Schulterlinie sind.",
      "Kurz halten, dann langsam nach vorn, ohne den Stapel abzusetzen."
    ],
    feel: "Hinten an der Schulter, dazu etwas zwischen den Schulterblättern.",
    mistakes: [
      { wrong: "Ellbogen beugen und strecken, es wird ein Rudern", right: "Ellbogenwinkel bleibt vom Start bis zum Ende gleich" },
      { wrong: "Schultern wandern Richtung Ohren", right: "Schultern tief, Griffe höchstens auf Schulterhöhe" },
      { wrong: "Mit der Brust vom Polster wegschwingen", right: "Brust bleibt dran, sonst Gewicht runter" }
    ],
    breath: "Ausatmen, wenn die Arme nach außen gehen, einatmen auf dem Rückweg.",
    tempo: [3, 0, 1, 1],
    reps: [12, 15],
    rest: 75,
    sets: 3,
    tip: "Denk \"Hände zur Seitenwand\" statt \"Schulterblätter zusammen\": So arbeitet die Schulter.",
    swap: ["Reverse Flys vorgebeugt mit Kurzhanteln", "Face Pulls am Seilzug"]
  },

  latzug: {
    muscles: { primary: ["lat"], secondary: ["bizeps", "trapez", "schulter_h", "unterarm"] },
    setup: [
      "Beide Seiten gleich laden. Oberschenkel fest unters Polster, Füße flach.",
      "Sitz so hoch, dass die Arme oben fast gestreckt sind. Das ist je Gerät anders.",
      "Griff etwas weiter als schulterbreit, Brust hoch, Oberkörper minimal zurück."
    ],
    steps: [
      "Start: Arme lang, dann zuerst die Schultern weg von den Ohren ziehen.",
      "Zieh die Ellbogen nach unten Richtung Rippen, bis die Hände auf Brusthöhe sind.",
      "Kurz halten, dann langsam hoch, bis du die Dehnung unter den Achseln spürst."
    ],
    feel: "Seitlich am Rücken, von der Achsel bis Richtung Taille.",
    mistakes: [
      { wrong: "Weit zurücklehnen und mit Schwung reißen", right: "Leichte Rücklage einnehmen und den ganzen Satz halten" },
      { wrong: "Nur mit den Armen ziehen", right: "Erst Schultern tief, dann führen die Ellbogen" },
      { wrong: "Oben nur halb nachlassen", right: "Arme fast strecken, Dehnung mitnehmen" }
    ],
    breath: "Ausatmen beim Runterziehen, einatmen, während die Arme hochgehen.",
    tempo: [3, 1, 1, 1],
    reps: [8, 12],
    rest: 120,
    sets: 3,
    tip: "Denk an den Lat, nicht an die Hände: In einer Studie wurde er durch Ansagen aktiver.",
    swap: ["Latzug am Kabelturm", "Klimmzüge, bei Bedarf mit Band"]
  },

  trow: {
    muscles: { primary: ["lat", "trapez"], secondary: ["schulter_h", "bizeps", "rueckenstrecker", "unterarm"] },
    setup: [
      "Stange zwischen die Beine, Füße hüftbreit, ganzer Fuß am Boden.",
      "Knie leicht beugen, Hüfte weit nach hinten, Oberkörper etwa 45 Grad oder flacher.",
      "Rücken gerade, Bauch fest, Nacken in Verlängerung der Wirbelsäule."
    ],
    steps: [
      "Start: Arme lang, die Scheiben hängen frei über dem Boden.",
      "Zieh die Ellbogen dicht am Körper nach hinten, Griff Richtung unterer Brustkorb.",
      "Oben kurz halten, dann langsam ablassen, der Oberkörper bleibt, wo er ist."
    ],
    feel: "Mitten im Rücken und im Lat. Der untere Rücken hält nur.",
    mistakes: [
      { wrong: "Mit jeder Wiederholung weiter aufrichten", right: "Winkel halten. Klappt das nicht, Scheibe runter" },
      { wrong: "Rücken wird unten rund", right: "Hüfte weiter zurück, Brust raus, Bauch fest" },
      { wrong: "Oben die Schultern zu den Ohren ziehen", right: "Ellbogen nach hinten, Schultern bleiben tief" }
    ],
    breath: "Unten einatmen und Bauch anspannen, beim Ziehen ausatmen.",
    tempo: [2, 1, 1, 1],
    reps: [8, 10],
    rest: 150,
    sets: 3,
    tip: "Nimm mehrere kleine Scheiben statt einer großen: Sie stoßen später an, du ziehst weiter.",
    swap: ["Rudermaschine mit Brustpolster", "Kurzhantelrudern einarmig auf der Bank"]
  },

  rudern_eng: {
    muscles: { primary: ["lat", "trapez"], secondary: ["bizeps", "schulter_h", "rueckenstrecker", "unterarm"] },
    setup: [
      "Füße auf die Platten, Knie leicht gebeugt, enger Griff, Handflächen zueinander.",
      "So weit zurücksetzen, dass vorn Zug bleibt und der Stapel nicht aufsetzt.",
      "Aufrecht sitzen, Brust raus, Bauch fest."
    ],
    steps: [
      "Start: Arme lang, Schultern gehen leicht mit nach vorn, der Rücken bleibt gerade.",
      "Zieh erst die Schultern zurück, dann die Ellbogen eng vorbei, Griff zum Bauchnabel.",
      "Kurz halten, dann langsam nach vorn, bis der Rücken wieder lang wird."
    ],
    feel: "Seitlich im Lat und zwischen den Schulterblättern.",
    mistakes: [
      { wrong: "Oberkörper pendelt vor und zurück", right: "Rumpf ruhig, nur Schultern und Arme bewegen sich" },
      { wrong: "Vorn in den runden Rücken fallen", right: "Nur die Schultern gleiten vor, Brust bleibt oben" },
      { wrong: "Beim Ziehen ins Hohlkreuz drücken", right: "Rippen unten lassen, Ellbogen machen den Weg" }
    ],
    breath: "Ausatmen beim Ranziehen, einatmen auf dem Weg nach vorn.",
    tempo: [3, 1, 1, 1],
    reps: [8, 12],
    rest: 120,
    sets: 3,
    tip: "Geben zuerst die Finger auf? Zughilfen im schweren Satz: So kommt der Rücken ans Limit.",
    swap: ["Rudermaschine mit engem Griff", "Kurzhantelrudern einarmig auf der Bank"]
  },

  rueckenstrecker: {
    muscles: { primary: ["rueckenstrecker"], secondary: ["gluteus", "beinbeuger"] },
    setup: [
      "Becken ganz nach hinten, Füße fest auf die Stütze, Gurt zu, falls es einen gibt.",
      "Polster auf Höhe der Schulterblätter. Sitz und Polster sind je Gerät anders.",
      "Startwinkel so wählen, dass du vorn mit geradem Rücken beginnst."
    ],
    steps: [
      "Start: leicht vorgebeugt, Rücken gerade, Bauch fest, Arme vor der Brust.",
      "Drück das Polster ruhig nach hinten, bis dein Oberkörper aufrecht ist.",
      "Kurz halten, dann langsam vor, nur so weit, wie der Rücken gerade bleibt."
    ],
    feel: "Links und rechts neben der Wirbelsäule, unten. Bei Schmerz sofort aufhören.",
    mistakes: [
      { wrong: "Vorn unter Last rund werden", right: "Weg verkürzen, der Rücken bleibt immer gerade" },
      { wrong: "Hinten ins Hohlkreuz überstrecken", right: "Aufrecht ist Schluss, Bauch bleibt fest" },
      { wrong: "Gewicht in großen Sprüngen steigern", right: "Kleinster Schritt, erst wenn alle Sätze sauber sind" }
    ],
    breath: "Ausatmen beim Zurückdrücken, einatmen auf dem Weg nach vorn, nicht pressen.",
    tempo: [3, 0, 2, 1],
    reps: [12, 15],
    rest: 90,
    sets: 3,
    tip: "Fixier das Becken: In einer Studie war der tiefe untere Rücken so rund 50 % aktiver.",
    swap: ["Rückenstrecken an der 45-Grad-Bank, erst ohne Gewicht", "Bird Dog, jede Seite langsam gehalten"]
  },

  kettlebell_seite: {
    muscles: { primary: ["schraege"], secondary: ["rueckenstrecker", "bauch", "unterarm"] },
    setup: [
      "Nur eine Kettlebell, Arm lang neben dem Bein, Handfläche zum Körper.",
      "Füße hüftbreit, Knie locker, die freie Hand an die Taille oder an den Kopf.",
      "Die Wiederholungen zählen pro Seite. Fang mit der schwächeren an."
    ],
    steps: [
      "Start: aufrecht stehen, Bauch fest, Schultern gerade.",
      "Neig dich zur Kettlebell, sie gleitet außen am Bein bis etwa zum Knie.",
      "Unten kurz halten, dann mit der anderen Flanke wieder aufrichten."
    ],
    feel: "In der Flanke gegenüber, also auf der Seite ohne Kettlebell.",
    mistakes: [
      { wrong: "Nach vorn oder hinten kippen", right: "Nur zur Seite, wie zwischen zwei Glasscheiben" },
      { wrong: "Die Hüfte seitlich rausschieben", right: "Becken bleibt stehen, nur der Rumpf neigt sich" },
      { wrong: "Das Gewicht mit Arm und Schulter hochziehen", right: "Arm hängt wie ein Seil, die Flanke hebt" }
    ],
    breath: "Einatmen beim Neigen, ausatmen beim Aufrichten.",
    tempo: [3, 1, 1, 0],
    reps: [12, 15],
    rest: 60,
    sets: 3,
    tip: "Nie zwei auf einmal: Links und rechts gleichen sich aus, die Flanken haben kaum Arbeit.",
    swap: ["Seitbeugen am tiefen Kabelzug", "Koffertragen: eine schwere Kettlebell, aufrecht gehen"]
  },

  ab_crunch: {
    muscles: { primary: ["bauch"], secondary: ["schraege"] },
    setup: [
      "Sitz so einstellen, dass die Drehachse etwa auf Höhe deiner Taille liegt.",
      "Rücken ans Polster, Füße locker hinter oder auf die Stütze.",
      "Griffe nur leicht halten. Polster und Griffe sind je Gerät anders."
    ],
    steps: [
      "Start: aufrecht, Bauch schon angespannt, das Gewicht schwebt knapp.",
      "Roll dich ein: Rippen Richtung Becken, der obere Rücken wird rund.",
      "Unten kurz halten, dann langsam aufrollen, ohne den Stapel abzusetzen."
    ],
    feel: "Vorn im Bauch, vom Brustbein bis unter den Nabel, nicht in der Hüfte.",
    mistakes: [
      { wrong: "Mit den Armen am Griff ziehen", right: "Hände sind nur Haken, der Bauch rollt ein" },
      { wrong: "Gerade aus der Hüfte nach vorn klappen", right: "Kurzer Weg: Rippen zum Becken, Hüfte bleibt ruhig" },
      { wrong: "Zurückschnellen lassen", right: "Drei Sekunden zurück, Spannung halten" }
    ],
    breath: "Beim Einrollen ganz ausatmen, beim Aufrollen einatmen.",
    tempo: [3, 0, 1, 1],
    reps: [10, 15],
    rest: 75,
    sets: 3,
    tip: "Atme unten den letzten Rest Luft aus: Der Bauch zieht gleich noch ein Stück fester zu.",
    swap: ["Crunch im Knien am Kabelzug", "Crunch auf dem Gymnastikball"]
  },

  curls_seil: {
    muscles: { primary: ["bizeps"], secondary: ["unterarm"] },
    setup: [
      "Rolle ganz nach unten, Seil einhängen, Daumen zeigen nach oben.",
      "Einen halben Schritt zurück, damit auch unten Zug auf dem Kabel ist.",
      "Füße hüftbreit, Knie locker, Ellbogen an die Rippen."
    ],
    steps: [
      "Start: Arme fast gestreckt, Schultern tief, Bauch fest.",
      "Beug die Arme, bis das Seil vor der Brust ist, Daumen bleiben oben.",
      "Oben kurz anspannen, dann langsam ablassen, bis die Arme fast lang sind."
    ],
    feel: "Außen am Oberarm und oben im Unterarm, dazu im Bizeps.",
    mistakes: [
      { wrong: "Ellbogen wandern nach vorn", right: "Oberarme bleiben senkrecht neben den Rippen" },
      { wrong: "Mit dem Oberkörper nach hinten ziehen", right: "Aufrecht stehen, sonst eine Platte weniger" },
      { wrong: "Handgelenke knicken ab", right: "Faust und Unterarm bilden eine Linie" }
    ],
    breath: "Ausatmen beim Beugen, einatmen beim Ablassen.",
    tempo: [3, 0, 1, 1],
    reps: [10, 15],
    rest: 75,
    sets: 3,
    tip: "Daumen oben fordert den Brachialis: Er liegt unter dem Bizeps und macht den Arm dicker.",
    swap: ["Hammercurls mit Kurzhanteln", "Hammercurls quer vor dem Körper"]
  },

  curls_stange: {
    muscles: { primary: ["bizeps"], secondary: ["unterarm"] },
    setup: [
      "Untergriff, Hände etwa schulterbreit, Stange an den Oberschenkeln.",
      "Füße hüftbreit, Knie locker, Po und Bauch fest.",
      "Zwickt das Handgelenk an der geraden Stange, nimm die SZ-Stange."
    ],
    steps: [
      "Start: Arme lang, Ellbogen an den Rippen, Schultern hinten.",
      "Beug die Arme, die Stange läuft im Bogen bis auf Brusthöhe.",
      "Oben kurz anspannen, dann langsam ablassen, bis die Arme wieder lang sind."
    ],
    feel: "Vorn im Bizeps, beim Ablassen fast noch mehr als beim Heben.",
    mistakes: [
      { wrong: "Schwung aus Hüfte und Rücken holen", right: "Po und Bauch fest, nur die Unterarme bewegen sich" },
      { wrong: "Ellbogen nach vorn schieben", right: "Ellbogen bleiben neben den Rippen" },
      { wrong: "Unten nur halb ablassen", right: "Jede Wiederholung bis fast gestreckt" }
    ],
    breath: "Ausatmen beim Heben, einatmen beim Ablassen.",
    tempo: [3, 0, 1, 1],
    reps: [8, 12],
    rest: 90,
    sets: 3,
    tip: "Lehn Rücken und Po an eine Wand: Schwung fällt weg, und du siehst dein echtes Gewicht.",
    swap: ["Kurzhantelcurls im Stehen", "Curls am Kabel mit gerader Stange"]
  },

  curls_maschine: {
    muscles: { primary: ["bizeps"], secondary: ["unterarm"] },
    setup: [
      "Sitz so hoch, dass die Oberarme ganz aufliegen und die Schultern tief bleiben.",
      "Ellbogen auf Höhe der Drehachse. Sitz und Griffe sind je Gerät anders.",
      "Untergriff, Handgelenke gerade, Brust ans Polster."
    ],
    steps: [
      "Start: Arme fast gestreckt, der Bizeps hält schon leicht dagegen.",
      "Beug die Arme, so weit es geht, die Oberarme bleiben auf dem Polster.",
      "Oben fest anspannen, dann langsam ablassen, unten nicht in die Streckung fallen."
    ],
    feel: "Vorn im Bizeps, unten als Dehnung Richtung Ellenbeuge.",
    mistakes: [
      { wrong: "Ellbogen heben vom Polster ab", right: "Oberarme schwer ablegen, sonst Gewicht runter" },
      { wrong: "Unten ruckartig in die Streckung fallen", right: "Die letzten Zentimeter am langsamsten" },
      { wrong: "Schultern rollen nach vorn oben", right: "Sitz anpassen, Brust bleibt am Polster" }
    ],
    breath: "Ausatmen beim Beugen, einatmen beim Ablassen.",
    tempo: [3, 1, 1, 1],
    reps: [8, 12],
    rest: 90,
    sets: 3,
    tip: "Gleiche Zahl, anderes Gerät, andere Last: Vergleich dein Gewicht nur am selben Gerät.",
    swap: ["Curls am Pult mit SZ-Stange", "Konzentrationscurls mit Kurzhantel"]
  }

});
