# Architektur

Seccolo besteht aus drei statischen Seiten. Es gibt keinen Server, der Daten speichert.

## Datenfluss

| Schritt | Seite | Was passiert | Übergabe an den nächsten Schritt |
| --- | --- | --- | --- |
| 1 | `index.html` | `js/index.js` lädt die Kartendateien und ergänzt fehlende Felder | Karten in `sessionStorage` unter `activities`, Spielerzahl und Spielort als `?players=4&mode=tisch` (oder `mode=platz`) |
| 2 | `html/player.html` | `js/player.js` fragt die Namen ab, prüft auf leere und doppelte | Namen als `?player1=…&player2=…`, am Tisch zusätzlich `mode=tisch` |
| 3 | `html/game.html` | `js/game.js` stellt die Runde zusammen und zeigt sie an | Beim Neustart zusätzlich die gespielten IDs als `activityIds=…` |

Alle Eingaben von `game.html` stehen in der URL und sind damit nicht vertrauenswürdig. Texte werden deshalb nur über `textContent` angezeigt.

## So entsteht eine Runde

Zuerst fallen Karten weg, die schon gespielt wurden, mehr Spieler brauchen (`minPlayers`) oder am Tisch zu viel Platz brauchen (`needsSpace`). Danach zieht `ensureCategoryDistribution()` für die Rundengröße 20 aus jeder Kategorie eine feste Anzahl zufälliger Karten:

| Kategorie | Karten pro Runde |
| --- | --- |
| `single`, `vote`, `allPlayerActivity` | je 2 |
| `allDrink`, `singlePlayerActivity` | je 2, am Tisch je 1 |
| `tableActivity` | 2 am Tisch, sonst keine |
| `sprichwort` | 2 bei zwei Spielern, sonst 1 |
| `imposter` | keine bei zwei Spielern, sonst 1 |
| `doublePlayerActivity` | 2 bei zwei Spielern, sonst 1 |
| `tripplePlayerActivity` | keine bei zwei Spielern, sonst 1 |
| `bombe` | 1, aus den Karten in `categories.json` mit `bombText` |
| `categories`, `koffer`, `aufdieEins`, `singlePlayerSatzbildung`, `drinkRules` | je 1 |

Sind keine Bomben mehr übrig, kommt stattdessen eine zweite Karte aus `categories`.

Danach werden alle Karten außer der Trinkregel gemischt. `addDrinkRules()` setzt die Trinkregel an eine zufällige Stelle, nie an die erste. Fünf Positionen später folgt die Karte, die sie wieder aufhebt. Eine volle Runde hat damit 21 Karten.

## So wird eine Karte angezeigt

`showNextActivity()` wählt zufällige Spieler aus und ersetzt jedes große `X` im Text der Reihe nach durch einen Namen. Karten mit `multiStep: true` zeigen beim ersten Klick `text[0]` und beim nächsten `text[1]`, mit denselben Spielern in derselben Reihenfolge.

Bombe und Imposter laufen in `js/minigames.js`. `showNextActivity()` blendet „Weiter“ aus und ruft `startBomb()` oder `startImposter()` auf. Beide melden sich über `onDone`, sobald es weitergehen darf.

- **Bombe:** Sie explodiert nach zufälligen 15 bis 45 Sekunden (`BOMB_MIN_SECONDS`, `BOMB_MAX_SECONDS`). Wo der Browser es unterstützt, kommen Ton, Vibration und ein eingeschalteter Bildschirm dazu.
- **Imposter:** Das Handy geht in der Reihenfolge der eingegebenen Namen herum. Dafür gibt es `playersInOrder`, denn `players` wird beim Auslosen gemischt.

## Bekannte Einschränkungen

Stand 24.12.2026, im Browser mit 2 und 4 Spielern in beiden Modi über 16 Runden in Folge geprüft.

- **Runden werden kürzer.** Hat eine Kategorie zu wenige ungespielte Karten übrig, fällt sie ganz weg. Ab der neunten Runde in Folge sank die Länge von 21 Karten, in der 16. waren es noch 9 bis 12.
- **`game.html` lässt sich nicht direkt öffnen.** Ohne vorherigen Besuch der Startseite fehlen die Karten in `sessionStorage`, und die Seite bricht mit einem Fehler ab.
- **Gleiche Kategorien können aufeinander folgen.** `shuffleWithCategoryConstraint()` mischt trotz des Namens nur zufällig.
- **`endAfterRows` hat keine Wirkung.** Die Dauer einer Trinkregel steht fest in `addDrinkRules()`.
- **`kettenBildung.json` wird nicht geladen.** Die Datei fehlt in der Liste in `js/index.js`, und die Kategorie fehlt in der Verteilung. In `tests/karten.test.js` steht sie als bekannte Ausnahme.
- **Textkarten mit Zeitangabe haben keinen Timer.** Die Gruppe muss selbst stoppen.
