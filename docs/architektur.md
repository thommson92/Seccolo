# Architektur

Seccolo besteht aus drei statischen Seiten. Es gibt keinen Server, der Daten speichert.

## Datenfluss

| Schritt | Seite | Was passiert | Übergabe an den nächsten Schritt |
| --- | --- | --- | --- |
| 1 | `index.html` | `js/index.js` lädt über `js/cards.js` vorab die Kartendateien und ergänzt fehlende Felder | Karten in `sessionStorage` unter `activities`, Spielerzahl und Spielort als `?players=4&mode=tisch` (oder `mode=platz`) |
| 2 | `html/player.html` | `js/player.js` fragt die Namen ab, prüft auf leere und doppelte | Namen als `?player1=…&player2=…`, am Tisch zusätzlich `mode=tisch` |
| 3 | `html/game.html` | `js/game.js` holt die Karten, lässt `js/deck.js` die Runde zusammenstellen und zeigt sie an | Beim Neustart zusätzlich die gespielten IDs als `activityIds=…` |

Liegen beim Spielstart noch keine Karten in `sessionStorage`, lädt `game.html` sie selbst nach. Das passiert bei langsamem Netz oder einem direkt geöffneten Link. Unvollständig geladene Karten werden nicht gemerkt. Kommt gar keine Datei an, erscheint ein Hinweis mit „Nochmal versuchen“.

Alle Eingaben von `game.html` stehen in der URL und sind damit nicht vertrauenswürdig. Texte werden deshalb nur über `textContent` angezeigt.

## So entsteht eine Runde

Zuständig ist `js/deck.js`. Zuerst fallen Karten weg, die mehr Spieler brauchen (`minPlayers`) oder am Tisch zu viel Platz brauchen (`needsSpace`). Danach zieht `ensureCategoryDistribution()` für die Rundengröße 20 aus jeder Kategorie eine feste Anzahl zufälliger Karten:

| Kategorie | Karten pro Runde |
| --- | --- |
| `vote`, `allPlayerActivity`, `doublePlayerActivity` | je 2 |
| `singlePlayerActivity` | 2, am Tisch 1 |
| `allDrink`, `single` | bei zwei Spielern je 2, am Tisch nur 1 `allDrink`. Ab drei Spielern je 1, am Tisch zufällig nur eine von beiden |
| `tableActivity` | 2 am Tisch, sonst keine |
| `sprichwort` | 2 bei zwei Spielern, sonst 1 |
| `imposter` | keine bei zwei Spielern, sonst 1 |
| `tripplePlayerActivity` | keine bei zwei Spielern, sonst 2 |
| `bombe` | 1, aus den Karten in `categories.json` mit `bombText` |
| `categories`, `koffer`, `aufdieEins`, `singlePlayerSatzbildung`, `drinkRules` | je 1 |

`drawCards()` nimmt zuerst ungespielte Karten. Ist eine Kategorie durchgespielt, kommen die Karten zurück, die am längsten nicht dran waren. So bleibt jede Runde vollständig.

Danach mischt `shuffleWithCategoryConstraint()` alle Karten außer der Trinkregel so lange neu, bis keine Kategorie zweimal direkt hintereinander kommt. `addDrinkRules()` setzt die Trinkregel an eine zufällige Stelle, nie an die erste. Fünf Positionen später folgt die Karte, die sie wieder aufhebt. Eine volle Runde hat damit 21 Karten.

## So wird eine Karte angezeigt

`showNextActivity()` wählt zufällige Spieler aus und ersetzt jedes große `X` im Text der Reihe nach durch einen Namen. Karten mit `multiStep: true` zeigen beim ersten Klick `text[0]` und beim nächsten `text[1]`, mit denselben Spielern in derselben Reihenfolge.

Lücken wie `{kategorie}` füllt `fillBlanks()` in `js/deck.js` beim Anzeigen. Welche Inhalte schon dran waren, steht in `sessionStorage` unter `usedOptions`. Mehr dazu in [karten.md](karten.md).

Bombe und Imposter laufen in `js/minigames.js`. `showNextActivity()` blendet „Weiter“ aus und ruft `startBomb()` oder `startImposter()` auf. Beide melden sich über `onDone`, sobald es weitergehen darf.

- **Bombe:** Sie explodiert nach zufälligen 15 bis 45 Sekunden (`BOMB_MIN_SECONDS`, `BOMB_MAX_SECONDS`). Wo der Browser es unterstützt, kommen Ton, Vibration und ein eingeschalteter Bildschirm dazu.
- **Imposter:** Das Handy geht in der Reihenfolge der eingegebenen Namen herum. Beim Auslosen darf `players` deshalb nicht umsortiert werden, `shuffle()` arbeitet mit einer Kopie.

## Spieler während des Spiels ändern

Der Knopf „Spieler ändern“ öffnet einen Dialog (`js/playerlist.js`). Er ruft `addPlayer()` und `removePlayer()` in `js/game.js` auf, Änderungen gelten sofort. Es bleiben immer 2 bis 12 Spieler. Während Bombe und Imposter ist der Knopf ausgeblendet.

- **Kommende Karten:** `adaptRound()` in `js/deck.js` tauscht beim Wechsel auf 2 Spieler Imposter gegen Sprichwort und die beiden Dreieraufgaben gegen einfache Trinkkarten. Beim Wechsel auf 3 läuft es umgekehrt, soweit die Karten in der Runde fehlen. Länge der Runde und Position der Trinkregel bleiben gleich.
- **Sichtbare Karte:** Steht die entfernte Person darauf, springt jemand anderes ein. Reichen die Spieler dafür nicht, kommt die nächste Karte.
- **Reihenfolge:** Neue Spieler kommen ans Ende der Liste, das Handy erreicht sie bei Imposter also zuletzt.
- **Link:** Die Namen in der URL werden mitgeändert. Nach einem Neuladen beginnt eine neue Runde mit den aktuellen Spielern.

## Bekannte Einschränkungen

Stand 24.12.2026.

- **`endAfterRows` hat keine Wirkung.** Die Dauer einer Trinkregel steht fest in `addDrinkRules()`.
- **`kettenBildung.json` wird nicht geladen.** Die Datei fehlt in `CARD_FILES` in `js/cards.js`, und die Kategorie fehlt in der Verteilung. In `tests/karten.test.js` steht sie als bekannte Ausnahme.
- **Textkarten mit Zeitangabe haben keinen Timer.** Die Gruppe muss selbst stoppen.
