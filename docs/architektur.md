# Architektur

Seccolo besteht aus drei statischen Seiten. Es gibt keinen Server, der Daten speichert.

## Datenfluss

| Schritt | Seite | Was passiert | Übergabe an den nächsten Schritt |
| --- | --- | --- | --- |
| 1 | `index.html` | `js/index.js` lädt über `js/cards.js` vorab die Kartendateien | Karten in `sessionStorage` unter `activities`, Spielerzahl und Spielort als `?players=4&mode=tisch` (oder `mode=platz`) |
| 2 | `html/player.html` | `js/player.js` fragt die Namen ab, prüft auf leere und doppelte | Namen als `?player1=…&player2=…`, am Tisch zusätzlich `mode=tisch` |
| 3 | `html/game.html` | `js/game.js` holt die Karten, lässt `js/deck.js` die Runde zusammenstellen und zeigt sie an | Die ID jeder angezeigten Karte sofort in `sessionStorage` unter `playedIds` |

Liegen beim Spielstart noch keine Karten in `sessionStorage`, lädt `game.html` sie selbst nach. Das passiert bei langsamem Netz oder einem direkt geöffneten Link. Unvollständig geladene Karten werden nicht gemerkt. Kommt gar keine Datei an, erscheint ein Hinweis mit „Nochmal versuchen“.

Was schon gespielt wurde, verwaltet `js/session.js`. Jede Karte wird beim Anzeigen gemerkt. Das gilt, bis der Tab geschlossen wird, auch nach „Zurück zum Start“ oder einem Neuladen mitten in der Runde.

Die Namen für `game.html` stehen in der URL und sind damit nicht vertrauenswürdig. Texte werden deshalb nur über `textContent` angezeigt.

## So entsteht eine Runde

Zuständig ist `js/deck.js`. Zuerst fallen Karten weg, die mehr Spieler brauchen (`minPlayers`) oder am Tisch zu viel Platz brauchen (`needsSpace`). Danach zieht `createRound()` aus jeder Kategorie eine feste Anzahl zufälliger Karten, zusammen 20. Die Anzahlen stehen in `categoryCounts()`:

| Kategorie | Karten pro Runde |
| --- | --- |
| Quizspiele (`quiz…`) | 4 aus verschiedenen Quizspielen (`QUIZ_COUNT`), bei jeder Runde neu ausgelost |
| `sprichwort` | 2 |
| `allPlayerActivity`, `aufdieEins`, `categories`, `drinkRules` | je 1 |
| `koffer` oder `singlePlayerSatzbildung` | 1, zufällig eins von beiden |
| `bombe` oder `imposter` | 1, zufällig eins von beiden, bei zwei Spielern immer `bombe`. Bomben kommen aus den Karten in `categories.json` mit `bombText` |
| `vote`, `tripplePlayerActivity` | keine bei zwei Spielern, sonst je 1 |
| `doublePlayerActivity` | 2 bei zwei Spielern, sonst 1 |
| `allDrink` | 2, am Tisch 1 |
| `single` | 2 bei zwei Spielern, sonst 1 |
| `singlePlayerActivity` | 2, am Tisch 1 |
| `tableActivity` | 2 am Tisch, sonst keine |

`drawCards()` nimmt zuerst ungespielte Karten. Ist eine Kategorie durchgespielt, kommen die Karten zurück, die am längsten nicht dran waren. So bleibt jede Runde vollständig.

Danach mischt `shuffleUntil()` alle Karten außer der Trinkregel so lange neu, bis die Reihenfolge drei Regeln erfüllt:

- Die erste Karte ist ein leichter Einstieg (`EASY_START`), also keine Bombe, kein Imposter, kein Quiz, kein Koffer, keine Satzbildung und keine Aufgabe für einzelne Personen, für zwei, für drei oder für den Tisch.
- Zwischen zwei Karten derselben Kategorie liegen mindestens drei andere (`MIN_CARDS_BETWEEN`). Bombe und `categories` zählen dabei als dieselbe Kategorie, alle Quizspiele ebenso.
- Nie kommen drei Wortspiele (`WORD_GAMES`) direkt hintereinander.

`addDrinkRules()` setzt die Trinkregel an eine zufällige Stelle, nie an die erste. Fünf Positionen später folgt die Karte, die sie wieder aufhebt. Eine volle Runde hat damit 21 Karten.

## So wird eine Karte angezeigt

`showNextCard()` in `js/game.js` lost Spieler aus und ersetzt jedes große `X` im Text der Reihe nach durch einen Namen. Karten mit `multiStep: true` zeigen beim ersten Klick `text[0]` und beim nächsten `text[1]`, mit denselben Spielern in derselben Reihenfolge.

Beim Auslosen nimmt `pickPlayers()` in `js/deck.js` zuerst die Personen, die in dieser Runde am seltensten genannt wurden, bei Gleichstand zufällig. Dadurch wird jede Person mindestens einmal genannt, und alle liegen höchstens eine Nennung auseinander. Imposter zählt nicht mit, weil dort alle mitspielen.

Lücken wie `{kategorie}` füllt `fillBlanks()` in `js/deck.js` beim Anzeigen. Welche Inhalte schon dran waren, steht in `sessionStorage` unter `usedOptions`. Mehr dazu in [karten.md](karten.md).

Bombe und Imposter laufen in `js/minigames.js`. `showMinigame()` blendet „Weiter“ aus und ruft `startBomb()` oder `startImposter()` auf. Beide melden sich über `onDone`, sobald es weitergehen darf.

- **Bombe:** Sie explodiert nach zufälligen 15 bis 45 Sekunden (`BOMB_MIN_SECONDS`, `BOMB_MAX_SECONDS`). Wo der Browser es unterstützt, kommen Ton und Vibration dazu.
- **Imposter:** Das Handy geht in der Reihenfolge der eingegebenen Namen herum. Beim Auslosen darf `players` deshalb nicht umsortiert werden, `shuffle()` arbeitet mit einer Kopie.

Die Quizspiele laufen in `js/quiz.js`. `quizSteps()` macht aus einer Karte die Schritte, zum Beispiel Regel, Frage und Auflösung, und ist ohne Browser testbar. `startQuiz()` zeigt sie nacheinander an und meldet sich bei der Auflösung über `onDone`. Die Spielregeln stehen dort, nicht in den Karten:

| Kategorie | Spiel | Ablauf |
| --- | --- | --- |
| `quizStimmts` | Stimmt’s? | Alle zeigen auf 3 Daumen hoch oder runter |
| `quizWerLuegt` | Wer lügt? | Zwei gegeneinander, eine dritte Person liest vor. Wer die falsche Antwort hört, klopft |
| `quizSortieren` | Sortieren | Zwei bringen vier Dinge gemeinsam in die richtige Reihenfolge |
| `quizJahr` | Wann war das? | Zwei schätzen ein Jahr |
| `quizBuchstaben` | Buchstaben zählen | Zwei zählen im Kopf die Buchstaben eines Wortes |
| `quizZocken` | Zocken | Eine Person setzt Schlücke, bevor sie die Frage zum Thema hört |
| `quizBlamieren` | Blamieren oder Kassieren | Zwei gegeneinander, eine dritte Person liest eine lange Geschichte vor. Die Frage kommt erst am Ende |

„Wer lügt?“ und „Blamieren oder Kassieren“ gibt es wegen des Vorlesens erst ab 3 Spielern.

Damit sich das Handy nicht sperrt, fordert `js/wakelock.js` während des ganzen Spiels einen eingeschalteten Bildschirm an, auch wieder nach einem Wechsel in eine andere App. Der Browser darf das ablehnen, etwa im Energiesparmodus. Ein Test auf dem Handy geht nur über HTTPS, also nicht über die lokale Adresse des Rechners.

## Spieler während des Spiels ändern

Der Knopf „Spieler ändern“ öffnet einen Dialog (`js/playerlist.js`). Er ruft `addPlayer()` und `removePlayer()` in `js/game.js` auf, Änderungen gelten sofort. Es bleiben immer 2 bis 12 Spieler. Während Bombe, Imposter und Quiz ist der Knopf ausgeblendet.

- **Kommende Karten:** `adaptRound()` in `js/deck.js` tauscht beim Wechsel auf 2 Spieler Imposter gegen eine Bombe, die Dreieraufgabe gegen eine einfache Trinkkarte, die Abstimmung gegen eine Zweieraufgabe und Quizspiele mit Vorleser gegen andere Quizspiele. Beim Wechsel auf 3 kommen Dreieraufgabe und Abstimmung zurück, soweit sie in der Runde fehlen. Eine Bombe bleibt. Länge der Runde und Position der Trinkregel bleiben gleich.
- **Sichtbare Karte:** Steht die entfernte Person darauf, springt jemand anderes ein. Reichen die Spieler für die Karte nicht mehr, zum Beispiel zu zweit bei einer Abstimmung, kommt die nächste.
- **Reihenfolge:** Neue Spieler kommen ans Ende der Liste, das Handy erreicht sie bei Imposter also zuletzt. Beim Auslosen starten sie mit der niedrigsten Anzahl an Nennungen in der Runde.
- **Link:** Die Namen in der URL werden mitgeändert. Nach einem Neuladen beginnt eine neue Runde mit den aktuellen Spielern.

## Bekannte Einschränkungen

Stand 26.12.2026.

- **Textkarten mit Zeitangabe haben keinen Timer.** Die Gruppe muss selbst stoppen.
