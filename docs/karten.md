# Karten schreiben

Alle Karten liegen als JSON-Listen in `activities/`. Wer eine Karte ergänzt, muss keinen Code ändern.

## Neue Karte in fünf Schritten

1. Passende Datei aus der Tabelle unten wählen.
2. Eine vorhandene Karte dieser Datei kopieren und **ans Ende** der Liste setzen.
3. Text ändern.
4. Die ID hochzählen: Dateiname ohne Endung plus die Nummer der letzten Karte plus eins, zum Beispiel `koffer25` nach `koffer24`. Nicht die Karten zählen, denn gelöschte Karten hinterlassen Lücken (zum Beispiel fehlen `allDrink15` und `sprichwort55`).
5. `npm test` ausführen. Die Prüfung meldet zum Beispiel fehlende Angaben, doppelte IDs oder Texte und zu wenige Spieler für die `X` im Text. Ungeprüft würde eine Datei mit ungültigem JSON beim Laden komplett übersprungen.

## Felder

```json
{
    "text": ["X packt den Koffer. Wer scheitert, trinkt 2 Schlücke."],
    "playersNeeded": 1,
    "multiStep": false,
    "category": "koffer",
    "id": "koffer25"
}
```

| Feld | Bedeutung |
| --- | --- |
| `text` | Liste mit einem oder zwei Texten. Der zweite ist die Auflösung oder das Ende einer Trinkregel |
| `playersNeeded` | Wie viele Spieler ausgelost werden. Genau so viele wie `X` im ersten Text, denn jede ausgeloste Person zählt als genannt |
| `multiStep` | `true`, wenn der zweite Text beim nächsten Klick folgen soll |
| `category` | Bestimmt, wie oft die Karte in einer Runde vorkommt. Genau wie in der Tabelle schreiben |
| `needsSpace` | Optional. `true`, wenn man aufstehen oder sich viel bewegen muss. Die Karte entfällt dann am Tisch |
| `minPlayers` | Optional. Die Karte kommt erst ab dieser Spielerzahl vor. Bei `imposter`, `handyMaexchen`, `quizWerLuegt`, `quizBlamieren` und bei Abstimmungen, die auf Personen zeigen, Pflicht und mindestens 3 |
| `morePlayersFrom` | Optional. Ab dieser Spielerzahl wird eine Person mehr ausgelost, zum Beispiel ein zweiter Ratender |
| `bombText` | Optional, nur in `categories.json`. Kurzer Name der Kategorie, macht die Karte auch als Bombe spielbar |
| `duoText` | Optional, nur in `vote.json`. Kurze Entweder-oder-Frage, die in der Lücke `{fragen}` vorkommen kann |
| `thumbs` | Nur in `vote.json`, bei jeder Abstimmung zwischen zwei Antworten Pflicht. Zwei kurze Antworten, die erste ist Daumen hoch, die zweite Daumen runter |
| `asOf` | Optional, nur in `schaetzfragen.json`. Datenstand der Lösung, zum Beispiel „2025“ oder „30. September 2026“. Steht bei Frage und Lösung |
| `coin` | Optional. `true`, wenn unter dem Text ein Knopf zum Münzwurf stehen soll. Nur bei Karten mit `text`. Bei `handyBoeseSechs` heißt es, dass mit der Münze statt mit dem Würfel gespielt wird |
| `seconds` | Optional. Dauer in Sekunden, zeigt unter dem Text einen Countdown mit Hupe am Ende. Nur bei Karten mit `text`. Pflicht, sobald der Text eine Zeit nennt, außer die Zeit gilt pro Zug |
| `stopwatch` | Optional. `true`, wenn stattdessen eine Stoppuhr hochzählen soll, zum Beispiel beim Schätzen von 30 Sekunden |
| `themes` | Optional. Liste der Themen, zum Beispiel `["Harry Potter"]`. Jedes Thema kommt pro Runde höchstens einmal vor, über alle Spiele hinweg |
| `variants` | Optional. Inhalte für die Lücken `{variante}` oder `{fragen}` dieser Karte |
| `id` | Eindeutig über alle Dateien. Verhindert Wiederholungen in Folgerunden |

## Platzhalter X

Jedes große `X` wird durch einen Spielernamen ersetzt, das erste durch den ersten ausgelosten Spieler, das zweite durch den zweiten. Zwei `X` sind also immer zwei verschiedene Personen. Soll dieselbe Person noch einmal gemeint sein, den Satz mit „du“ oder „diese Person“ formulieren.

Ein großes `X` in einem normalen Wort wie „Xylophon“ würde ebenfalls ersetzt und ist deshalb zu vermeiden.

## Lücken mit wechselndem Inhalt

Im ersten Text einer Karte kann eine Lücke stehen. Sie wird beim Anzeigen zufällig gefüllt, ein Inhalt kommt erst wieder, wenn alle anderen dran waren.

| Lücke | Inhalt |
| --- | --- |
| `{kategorie}` | Eine Kategorie aus allen `bombText` in `categories.json` |
| `{fragen}` | Drei Entweder-oder-Fragen aus allen `duoText` in `vote.json` und den `variants` der Karte |
| `{variante}` | Ein Eintrag aus den `variants` der Karte |

Die Inhalte dürfen kein großes `X` enthalten.

## Dateien und Kategorien

| Datei | Kategorie | Inhalt | Karten |
| --- | --- | --- | --- |
| `activitiesAll.json` | `allPlayerActivity` | Aktivitäten für die ganze Runde | 119 |
| `activitiesDouble.json` | `doublePlayerActivity` | Aufgaben für zwei | 106 |
| `activitiesTripple.json` | `tripplePlayerActivity` | Aufgaben für drei | 52 |
| `activitySingle.json` | `singlePlayerActivity` | Aufgaben für eine Person | 103 |
| `allDrink.json` | `allDrink` | „Alle, die …, trinken“ | 102 |
| `aufDieEins.json` | `aufdieEins` | „Was setzt du auf die 1?“ | 50 |
| `categories.json` | `categories` | Reihum Begriffe zu einer Kategorie nennen, 49 davon auch als Bombe | 111 |
| `drinkRules.json` | `drinkRules` | Trinkregeln, die einige Karten lang gelten | 38 |
| `falscheAntwort.json` | `falscheAntwort` | Eine Karte mit 186 Fragen, auf die man falsch antworten muss | 1 |
| `geheimauftrag.json` | `geheimauftrag` | Heimliche Aufträge für fünf Karten | 38 |
| `handyBier.json` | `handyBier` | Bier zapfen, eine Karte genügt | 1 |
| `handyBoeseSechs.json` | `handyBoeseSechs` | Zocken, je eine Karte mit Würfel und mit Münze. Mehr braucht es nicht, sie wechseln sich ab | 2 |
| `handyEntenrennen.json` | `handyEntenrennen` | Entenrennen, eine Karte genügt | 1 |
| `handyGluecksrad.json` | `handyGluecksrad` | Glücksrad, eine Karte genügt | 1 |
| `handyHuetchen.json` | `handyHuetchen` | Hütchenspiel, eine Karte genügt | 1 |
| `handyKrokodil.json` | `handyKrokodil` | Krokodil, eine Karte genügt | 1 |
| `handyMaexchen.json` | `handyMaexchen` | Würfelspiel, eine Karte genügt | 1 |
| `handyMalen.json` | `handyMalen` | Begriffe für Montagsmaler | 53 |
| `handySkala.json` | `handySkala` | „Geheime Zahl“, Skalen von 1 bis 10 | 44 |
| `handyTicTacToe.json` | `handyTicTacToe` | Tic Tac Toe, eine Karte genügt | 1 |
| `handyVerboten.json` | `handyVerboten` | Begriffe mit vier verbotenen Wörtern | 48 |
| `handyVierGewinnt.json` | `handyVierGewinnt` | Vier gewinnt, eine Karte genügt | 1 |
| `handyWerBinIch.json` | `handyWerBinIch` | Berühmte Personen und Figuren | 82 |
| `handyWortwuerfel.json` | `handyWortwuerfel` | Aufgaben für den Wortwürfel | 34 |
| `handyWuerfelblock.json` | `handyWuerfelblock` | Würfelblock, eine Karte genügt | 1 |
| `imposter.json` | `imposter` | Geheime Wörter mit Thema | 85 |
| `koffer.json` | `koffer` | Varianten von „Ich packe meinen Koffer“ | 37 |
| `quizBlamieren.json` | `quizBlamieren` | „Blamieren oder Kassieren“, Geschichten mit einer Frage am Ende | 154 |
| `quizBuchstaben.json` | `quizBuchstaben` | „Buchstaben zählen“, lange deutsche Wörter | 66 |
| `quizJahr.json` | `quizJahr` | „Wann war das?“, Jahreszahlen | 67 |
| `quizPromillionaer.json` | `quizPromillionaer` | „Wer wird Promillionär?“, je Karte fünf Fragen mit steigender Stufe | 75 |
| `quizSortieren.json` | `quizSortieren` | „Sortieren“, vier Dinge in der richtigen Reihenfolge | 64 |
| `quizStimmts.json` | `quizStimmts` | „Stimmt’s?“, Irrtümer und erstaunliche Fakten | 66 |
| `quizWerLuegt.json` | `quizWerLuegt` | „Finde den Fehler“, eine falsche Antwort in einer Liste | 43 |
| `quizZocken.json` | `quizZocken` | „Zocken“, je Thema fünf Fragen von leicht bis schwer | 45 |
| `satzbildung.json` | `singlePlayerSatzbildung` | Satz aus drei Wörtern bilden | 40 |
| `schaetzfragen.json` | `schaetzfrage` | Schätzfragen für zwei oder drei, zum Teil aus Quizify | 102 |
| `single.json` | `single` | Trinkkarten für eine Person | 51 |
| `sprichwort.json` | `sprichwort` | Sprichwort ergänzen, mit Auflösung | 77 |
| `tischkarten.json` | `tableActivity` | Aktivitäten für den Tisch, im Tischmodus doppelt so oft | 115 |
| `vote.json` | `vote` | Abstimmungen | 63 |

Stand 31.12.2026: 2.139 Einträge. 21 Karten haben `needsSpace`.

## Besonderheiten

- **Ein Format für alle Dateien:** `playersNeeded`, `multiStep`, `category` und `id` stehen in jeder Karte. Unbekannte Angaben meldet `npm test`.
- **Imposter-Wörter** haben keinen `text`, sondern `word` und `topic`. Das Thema bekommt auch der Imposter zu sehen, es darf das Wort also nicht verraten.
- **Handyspiele, Geheimauftrag und Falsche Antwort** haben statt `text` ebenfalls nur den Inhalt, die Regeln stehen in `js/phonegames.js`, `js/drawing.js` und `js/dice.js`:

  | Kategorie | Angaben |
  | --- | --- |
  | `handyVerboten` | `word` und vier Tabuwörter in `items` |
  | `handySkala` | `low` für die 1, `high` für die 10, dazu `example` und `exampleNumber`. Optional `topic` als Überschrift |
  | `handyWerBinIch` | `word` ist der Name, `topic` der Bereich, `status` ist „lebt“, „lebt nicht mehr“ oder „erfunden“. Alle Angaben zuletzt am 26.12.2026 geprüft, **bei einem Todesfall `status` ändern** |
  | `handyMalen` | `word`, mit wenigen Strichen zu malen |
  | `handyWortwuerfel` | `word` ist, was die Person tut, zum Beispiel „ruft ein Taxi“. Muss zu jedem Eintrag in `WAYS` in `js/wordroll.js` passen und am Tisch gehen |
  | `geheimauftrag` | `mission` |
  | `falscheAntwort` | `items` mit allen Fragen, `itemsShown` mit der Anzahl pro Karte |

- **Quizkarten** haben statt `text` nur den Inhalt, die Spielregeln stehen in `js/quiz.js`, für `quizPromillionaer` in `js/promillionaer.js`:

  | Kategorie | Angaben |
  | --- | --- |
  | `quizStimmts` | `question` ist die Behauptung, `answer` beginnt mit „Stimmt.“ oder „Falsch.“ |
  | `quizWerLuegt` | `topic`, `items`, dazu `wrong` genau wie in `items` und `answer` mit `wrong` am Anfang |
  | `quizSortieren` | `topic` und `items` in der richtigen Reihenfolge. Gemischt wird beim Anzeigen |
  | `quizJahr` | `question` und als `answer` das Jahr |
  | `quizBuchstaben` | `word` mit weniger als 30 Buchstaben. Gezählt wird automatisch |
  | `quizZocken` | `topic` und in `questions` genau fünf Fragen mit `question` und `answer`, von der leichtesten (Einsatz 1) zur schwersten (Einsatz 5). Jedes Thema kommt nur einmal vor |
  | `quizPromillionaer` | In `questions` genau fünf Fragen von Stufe 1 bis 5 mit `topic`, `question`, `answer` und zwei falschen Antworten in `wrong`. Jedes Thema kommt pro Karte nur einmal vor, denn vor der Frage sieht man nur das Thema. Es darf die Lösung nicht verraten |
  | `quizBlamieren` | `story` ohne Fragezeichen, `question`, `answer`. Die Geschichte führt zu einer naheliegenden Antwort, gefragt wird etwas anderes. Die Frage bleibt aber bei der Person, der Sache oder dem Ereignis der Geschichte. Ein oder zwei Hinweise in der Geschichte führen auch ohne Vorwissen zur Lösung, der deutlichste steht am Schluss |

- **Quizfragen** sind Allgemeinwissen für 18 bis Ende 30, eindeutig und leicht bis mittelschwer. Beim Zocken dürfen die Fragen für 4 und 5 Schlücke richtig schwer sein. Lösungen vorher an einer Quelle prüfen und nichts fragen, das sich bald ändert.
- **Schätzfragen** haben `question`, `answer` und immer `playersNeeded: 2` mit `morePlayersFrom: 3`, die Regeln stehen in `js/quiz.js`. Die Lösung ist eine ganze Zahl ohne Komma, notfalls in einer kleineren Einheit (Zentimeter statt Meter) oder gerundet mit „Rund“. Bei Längen, Gewichten und Geschwindigkeiten steht die Einheit schon in der Frage. Ändert sich eine Zahl mit der Zeit, zum Beispiel Einwohner oder Rekorde, gehört der Datenstand dazu: nach `asOf`, oder in Frage oder Lösung, wenn sie das Jahr ohnehin nennt. Die Karten `activitiesDouble…` und `activitiesTripple…` in dieser Datei haben ihre alten IDs behalten. Beim Hochzählen für neue Zweier- und Dreierkarten deshalb auch hier nach der höchsten Nummer sehen.
- **Abstimmungen** zwischen zwei Antworten enden genau mit „Die Minderheit trinkt 2 Schlücke.“ oder haben einen zweiten Text. Zu zweit ersetzt das Spiel diesen Satz durch eine eigene Regel.
- **50 Runden ohne doppelte Karte** sind das Ziel für jede Kategorie. Für die Kategorien in `ENOUGH_FOR_50_ROUNDS` in `tests/runde.test.js` prüft das `npm test`.
- **Schwierigkeitsstufen** gelten für `quizPromillionaer` und als Anhaltspunkt für `quizZocken`. Vorbild sind die Geldbeträge bei „Wer wird Millionär?“:

  | Stufe | Geldbetrag | Wer weiß das? |
  | --- | --- | --- |
  | 1 | 50 bis 300 € | Fast alle |
  | 2 | 500 bis 2.000 € | Die meisten |
  | 3 | 4.000 bis 16.000 € | Etwa die Hälfte |
  | 4 | 32.000 bis 64.000 € | Einzelne in der Runde |
  | 5 | 125.000 € bis 1 Million | Kaum jemand |

  Für die Einstufung zählen auch die falschen Antworten: Kommt man per Ausschlussverfahren leicht auf die Lösung, ist die Frage eine Stufe leichter.

- **Fragen aus Quizify:** Die Fragen in `quizPromillionaer.json` stammen zum großen Teil aus [Quizify](https://github.com/mholzi/quizify) (MIT-Lizenz, Kopie in `vendor/quizify/LICENSE`), ausgewählt, umformuliert und neu eingestuft. Lösungen dort sind nicht immer richtig, vor dem Übernehmen prüfen. Keine Fragen aus „Wer wird Millionär?“ selbst übernehmen, sie sind urheberrechtlich geschützt.
- **Keine Karte verrät die Lösung einer anderen.** Dasselbe Thema darf in mehreren Spielen vorkommen. Fragt „Wann war das?“ nach einem Jahr oder „Zocken“ nach einem Namen, steht beides in keiner Geschichte. Vor neuen Karten in allen Dateien danach suchen.
- **Themen gegen Doppelungen:** Geht es auf einer neuen Karte um dasselbe wie in einem anderen Spiel, zum Beispiel um Harry Potter oder eine Pantomime, bekommen beide denselben Eintrag in `themes`. Vorhandene Themen vorher suchen (`grep -rhoE '"themes": .*' activities | sort -u`) und genau gleich schreiben. Jedes Thema braucht mindestens zwei Karten, das prüft `npm test`. Bei `quizPromillionaer` und `quizZocken` gelten die Themen aller Fragen für die ganze Karte. Dasselbe `word` in zwei Spielen, zum Beispiel bei Imposter und Tabu, zählt von selbst als gemeinsames Thema. Nur fast gleiche Karten nicht mit einem Thema lösen, sondern eine davon weglassen.
- **Bomben-Kategorien** brauchen genug Begriffe für bis zu 30 Sekunden.
- **Trinkregeln** haben immer zwei Texte und trotzdem `multiStep: false`. Der zweite Text erscheint automatisch einige Karten später. Er nennt mit `X` dieselben Personen wie der erste Text und braucht deshalb genauso viele `X`.
- **Neue Datei oder Kategorie:** Den Dateinamen in `CARD_FILES` in `js/cards.js` ergänzen und die Kategorie mit ihrem Anteil in `categoryCounts()` in `js/deck.js`. Fehlt eins von beiden, erscheinen die Karten nie. Beides meldet `npm test`. Außerdem `CARD_STORAGE_KEY` in `js/cards.js` hochzählen, sonst fehlen die Karten in Tabs, die beim Update offen sind. Soll die Kategorie auch einzeln spielbar sein, kommt sie zusätzlich in `GAME_GROUPS` in `js/games.js`.
