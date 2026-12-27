/* Übungswissen PUSH.
   tempo = [nachgeben, Pause in der Dehnung, Kraftphase, Pause in der Anspannung] in Sekunden.
   "down" ist also immer die nachgebende Phase, auch beim Kabel (trizeps_oben: Hände gehen dabei hoch). */
window.GymLib = Object.assign(window.GymLib || {}, {

  brustpresse_vertikal: {
    muscles: { primary: ["brust"], secondary: ["schulter_v", "trizeps"] },
    setup: [
      "Leg dich so hin, dass die Griffe über der Brustmitte stehen, nicht über dem Hals.",
      "Schulterblätter nach hinten unten ziehen, Füße fest auf den Boden.",
      "Griffe und Ablage sind je nach Gerät anders: erst leer testen, dann beladen."
    ],
    steps: [
      "Griffe voll umfassen, Handgelenke gerade, Unterarme senkrecht.",
      "Drück zur Decke, bis die Arme fast gestreckt sind.",
      "Langsam ablassen bis knapp über die Brust, kurz halten, wieder hoch."
    ],
    feel: "Quer über die Brust, unten als Dehnung. Schulter und Trizeps helfen nur mit.",
    mistakes: [
      { wrong: "Ellbogen stehen im rechten Winkel vom Körper ab", right: "Ellbogen etwa 45 bis 60 Grad zum Rumpf führen" },
      { wrong: "Schultern schieben sich oben mit nach vorn", right: "Schulterblätter bleiben bis zum Schluss auf dem Polster" },
      { wrong: "Handgelenke knicken nach hinten", right: "Griff tief in den Handballen, Faust über dem Unterarm" }
    ],
    breath: "Beim Ablassen einatmen, beim Drücken ausatmen.",
    tempo: [3, 1, 1, 0],
    reps: [8, 12],
    rest: 150,
    sets: 3,
    tip: "Drück die Griffe gedanklich zueinander: mehr Arbeit für die Brust, weniger für den Arm.",
    swap: ["Kurzhantel-Bankdrücken", "Bankdrücken mit der Langhantel"]
  },

  brustpresse_liegend: {
    muscles: { primary: ["brust"], secondary: ["schulter_v", "trizeps"] },
    setup: [
      "Rutsch so auf die Bank, dass die Griffe auf Höhe der Brustmitte sind.",
      "Beide Seiten gleich beladen, Füße breit aufstellen, Po bleibt auf der Bank.",
      "Griff so wählen, dass die Unterarme unten senkrecht stehen. Je nach Gerät anders."
    ],
    steps: [
      "Schulterblätter zusammen und runter, Brust raus, Gewicht aus der Ablage lösen.",
      "Beide Seiten gleich schnell wegdrücken, Ellbogen am Ende nicht hart durchschlagen.",
      "Drei Sekunden zurück, bis die Brust deutlich zieht, dann ohne Schwung umkehren."
    ],
    feel: "In der Brust, am stärksten unten in der Dehnung. Nicht vorn im Schultergelenk.",
    mistakes: [
      { wrong: "Unten abprallen lassen", right: "Eine Sekunde in der Dehnung bleiben, dann drücken" },
      { wrong: "Po hebt ab, der Rücken drückt mit", right: "Leichter Bogen im Rücken ist okay, der Po bleibt liegen" },
      { wrong: "Eine Seite ist früher oben", right: "Tempo nach der schwächeren Seite richten" }
    ],
    breath: "Auf dem Weg runter einatmen, ab der schwersten Stelle ausatmen.",
    tempo: [3, 1, 1, 0],
    reps: [8, 12],
    rest: 150,
    sets: 3,
    tip: "Zwei bis drei Minuten Pause bringen hier meist mehr Muskeln als eine kurze Minute.",
    swap: ["Bankdrücken in der Multipresse", "Kurzhantel-Bankdrücken"]
  },

  brustpresse: {
    muscles: { primary: ["brust"], secondary: ["schulter_v", "trizeps"] },
    setup: [
      "Sitz so hoch, dass die Griffe vor der Brustmitte stehen. Merk dir deine Stufe.",
      "Griffstart so einrasten, dass die Hände knapp vor der Brust sind, nicht dahinter.",
      "Rücken ans Polster, Füße flach auf den Boden. Rasten zählen je Gerät anders."
    ],
    steps: [
      "Brust raus, Schulterblätter ans Polster, Griffe fest umfassen.",
      "Drück nach vorn, bis die Arme fast gestreckt sind. Die Schultern bleiben hinten.",
      "Langsam zurück in die Dehnung. Umkehren, bevor die Platten aufsetzen."
    ],
    feel: "Mitten in der Brust. Brennt nur die vordere Schulter, prüf die Sitzhöhe.",
    mistakes: [
      { wrong: "Sitz zu tief, Griffe auf Schulterhöhe", right: "Sitz höher, bis die Griffe vor der Brustmitte stehen" },
      { wrong: "Schultern rollen am Ende nach vorn", right: "Stopp, bevor die Schulterblätter das Polster verlassen" },
      { wrong: "Der Gewichtsblock knallt auf", right: "Drei Sekunden zurück, kurz vor dem Aufsetzen umkehren" }
    ],
    breath: "Beim Drücken ausatmen, auf dem Rückweg einatmen.",
    tempo: [3, 1, 1, 0],
    reps: [8, 12],
    rest: 120,
    sets: 3,
    tip: "Hat dein Gerät ein Fußpedal? Es holt die Griffe nach vorn und schont die Schulter.",
    swap: ["Brustdrücken am Kabelzug", "Liegestütze mit Zusatzgewicht"]
  },

  butterfly: {
    muscles: { primary: ["brust"], secondary: ["schulter_v"] },
    setup: [
      "Sitz so hoch, dass Hände und Ellbogen auf Höhe der Brustmitte sind.",
      "Armstart so weit hinten, dass die Brust dehnt, aber nichts in der Schulter drückt.",
      "Rücken ans Polster, Füße flach. Sitz und Armstart rasten je Gerät anders."
    ],
    steps: [
      "Arme offen, Ellbogen leicht gebeugt. Dieser Winkel bleibt den ganzen Satz.",
      "Oberarme im Bogen zusammenführen, bis sich die Griffe vor der Brust fast treffen.",
      "Eine Sekunde fest anspannen, dann drei Sekunden öffnen, bis die Brust dehnt."
    ],
    feel: "Quer durch die Brust bis zum Brustbein, hart beim Schließen, lang beim Öffnen.",
    mistakes: [
      { wrong: "Die Arme beugen und strecken sich, es wird ein Drücken", right: "Ellbogenwinkel einfrieren, die Oberarme führen" },
      { wrong: "Schultern kippen beim Schließen nach vorn", right: "Brustbein hoch, Schulterblätter bleiben am Polster" },
      { wrong: "Griffe knallen zusammen", right: "Die letzten Zentimeter bremsen und eine Sekunde halten" }
    ],
    breath: "Beim Schließen ausatmen, beim Öffnen einatmen.",
    tempo: [3, 1, 1, 1],
    reps: [10, 15],
    rest: 90,
    sets: 3,
    tip: "Nichts Ganzes mehr drin? Häng im letzten Satz 3 bis 5 halbe aus der Dehnung an.",
    swap: ["Fliegende am Kabelzug", "Kurzhantel-Fliegende auf der Flachbank"]
  },

  schulterpresse: {
    muscles: { primary: ["schulter_v"], secondary: ["schulter_s", "trizeps"] },
    setup: [
      "Sitz so hoch, dass die Griffe unten knapp über den Schultern stehen.",
      "Rücken ganz ans Polster, Füße breit aufstellen, Bauch fest.",
      "Griffe sind je Gerät anders. Drückt es in der Schulter, nimm die neutralen."
    ],
    steps: [
      "Ellbogen leicht vor dem Körper, Unterarme senkrecht unter den Griffen.",
      "Drück nach oben, bis die Arme fast gestreckt sind. Der Rücken bleibt am Polster.",
      "Langsam ab bis etwa auf Kinnhöhe und ohne abzulegen wieder hoch."
    ],
    feel: "Vorn und seitlich in der Schulter, ganz oben auch im Trizeps. Nicht im Nacken.",
    mistakes: [
      { wrong: "Der untere Rücken geht stark ins Hohlkreuz", right: "Rippen runter, Bauch fest, im Zweifel weniger Gewicht" },
      { wrong: "Ellbogen zeigen ganz nach außen", right: "Ellbogen etwa 30 Grad nach vorn nehmen" },
      { wrong: "Nur die obere Hälfte drücken", right: "Runter, bis die Ellbogen tiefer als die Schultern sind" }
    ],
    breath: "Unten einatmen und Bauch fest machen, beim Hochdrücken ausatmen.",
    tempo: [3, 0, 1, 0],
    reps: [8, 12],
    rest: 120,
    sets: 3,
    tip: "Drücken trifft vor allem die vordere Schulter. Breite holst du dir beim Seitenheben.",
    swap: ["Kurzhantel-Schulterdrücken im Sitzen", "Schulterdrücken in der Multipresse"]
  },

  seitenheben: {
    muscles: { primary: ["schulter_s"], secondary: ["schulter_v", "trapez"] },
    setup: [
      "Hüftbreit stehen, Knie weich, Kurzhanteln neben den Oberschenkeln.",
      "Daumen zeigen nach vorn, Ellbogen sind ganz leicht gebeugt.",
      "Nimm im Zweifel die leichtere Hantel: Schwung klaut dir hier den Reiz."
    ],
    steps: [
      "Schultern tief, Oberkörper still, Hanteln knapp neben dem Körper halten.",
      "Arme seitlich und leicht nach vorn heben, die Ellbogen gehen voran.",
      "Auf Schulterhöhe kurz stoppen, dann drei Sekunden runter, ohne unten zu ruhen."
    ],
    feel: "Ein Brennen außen an der Schulter. Der Nacken bleibt locker.",
    mistakes: [
      { wrong: "Schwung aus Hüfte und Knien", right: "Leichter nehmen oder den Rücken an eine Wand lehnen" },
      { wrong: "Schultern wandern zu den Ohren", right: "Hände weit nach außen schieben statt nach oben ziehen" },
      { wrong: "Hände sind höher als die Ellbogen", right: "Ellbogen und Hände auf einer Höhe, Schluss bei der Schulter" }
    ],
    breath: "Beim Heben ausatmen, beim langsamen Ablassen einatmen.",
    tempo: [3, 0, 1, 1],
    reps: [12, 20],
    rest: 75,
    sets: 3,
    tip: "EMG-Test mit Bodybuildern: Daumen nach vorn schlägt beim Heben das Kanne-Ausgießen.",
    swap: ["Einarmiges Seitenheben am Kabelzug", "Seitenheben-Maschine"]
  },

  trizeps_oben: {
    muscles: { primary: ["trizeps"], secondary: ["unterarm"] },
    setup: [
      "Rolle ganz nach oben, Seil oder kurze Stange einhängen.",
      "Kleiner Schritt zurück, hüftbreit stehen, Oberkörper leicht vorlehnen.",
      "Ellbogen an die Rippen, Schultern tief."
    ],
    steps: [
      "Start mit den Händen auf Brusthöhe, Handgelenke gerade.",
      "Nach unten drücken, bis die Arme gestreckt sind. Nur der Ellbogen bewegt sich.",
      "Eine Sekunde anspannen, dann zwei Sekunden hoch bis auf Brusthöhe."
    ],
    feel: "Hinten am Oberarm, vor allem außen, wenn du unten kurz hältst.",
    mistakes: [
      { wrong: "Ellbogen wandern vor und zurück", right: "Oberarme bleiben am Körper, sonst hilft der Lat mit" },
      { wrong: "Der Oberkörper drückt von oben mit", right: "Eine Platte weniger, der Rumpf bleibt still" },
      { wrong: "Unten fehlt die volle Streckung", right: "Jedes Mal bis zum gestreckten Arm, erst dann zurück" }
    ],
    breath: "Beim Runterdrücken ausatmen, auf dem Weg nach oben einatmen.",
    tempo: [2, 0, 1, 1],
    reps: [10, 15],
    rest: 75,
    sets: 3,
    tip: "Ober- oder Untergriff ist dem Trizeps fast egal: Nimm, was die Handgelenke ruhig hält.",
    swap: ["Dips an der Maschine", "Enges Bankdrücken"]
  },

  trizeps_unten: {
    muscles: { primary: ["trizeps"], secondary: ["schulter_h"] },
    setup: [
      "Rolle ganz nach unten, Einzelgriff einhängen. Du trainierst einen Arm nach dem anderen.",
      "Blick zum Turm, Hüfte zurück, Rücken gerade, freie Hand stützt sich ab.",
      "Oberarm eng am Körper anheben, bis er auf Rumpfhöhe oder knapp darüber ist."
    ],
    steps: [
      "Ellbogen etwa 90 Grad gebeugt, der Oberarm steht wie angeschraubt.",
      "Unterarm nach hinten strecken, bis der Arm eine gerade Linie ist.",
      "Eine Sekunde halten, dann zwei Sekunden zurück. Der Ellbogen sinkt nicht ab."
    ],
    feel: "Hinten am Oberarm, am härtesten in der Sekunde mit gestrecktem Arm.",
    mistakes: [
      { wrong: "Der Oberarm schwingt mit", right: "Nur der Unterarm bewegt sich, der Ellbogen bleibt oben" },
      { wrong: "Der Rumpf dreht sich mit auf", right: "Beide Schultern bleiben auf gleicher Höhe" },
      { wrong: "Zu schwer, der Arm wird nie ganz gerade", right: "Gewicht runter, bis du hinten eine Sekunde halten kannst" }
    ],
    breath: "Beim Strecken ausatmen, beim Beugen einatmen.",
    tempo: [2, 0, 1, 1],
    reps: [12, 15],
    rest: 60,
    sets: 3,
    tip: "Probier es ohne Griff: Fass das Kabel direkt am Ende, dann wackelt weniger.",
    swap: ["Kickback mit der Kurzhantel", "Einarmiges Trizepsdrücken am Kabel"]
  },

  trizeps_ueberkopf: {
    muscles: { primary: ["trizeps"], secondary: ["bauch"] },
    setup: [
      "Rolle tief bis hüfthoch, Seil einhängen, mit dem Rücken zum Turm drehen.",
      "Schrittstellung, Bauch fest, Oberkörper leicht nach vorn.",
      "Hände hinter den Kopf, die Ellbogen zeigen nach vorn oben."
    ],
    steps: [
      "Start tief hinter dem Kopf, bis es hinten am Oberarm zieht.",
      "Arme nach oben strecken, die Oberarme bleiben neben den Ohren.",
      "Drei Sekunden zurück, unten eine Sekunde in der Dehnung bleiben."
    ],
    feel: "Tiefe Dehnung hinten innen am Oberarm, im langen Kopf bis Richtung Achsel.",
    mistakes: [
      { wrong: "Ellbogen klappen weit nach außen", right: "Ellbogen etwa schulterbreit halten, notfalls leichter" },
      { wrong: "Hohlkreuz beim Strecken", right: "Rippen runter, Po anspannen, vorderes Knie beugen" },
      { wrong: "Unten zu früh umgekehrt", right: "Hände bis hinter den Nacken lassen, dann erst strecken" }
    ],
    breath: "Beim Strecken ausatmen, beim Ablassen hinter den Kopf einatmen.",
    tempo: [3, 1, 1, 0],
    reps: [10, 15],
    rest: 90,
    sets: 3,
    tip: "12-Wochen-Studie: Über Kopf wuchs der Trizeps mehr als mit den Armen am Körper.",
    swap: ["Kurzhantel beidhändig über Kopf", "French Press mit der SZ-Stange"]
  }

});
