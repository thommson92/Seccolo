# Architektur

Seccolo besteht aus drei statischen Seiten. Es gibt keinen Server, der Daten speichert.

## Datenfluss

| Schritt | Seite | Was passiert | Übergabe an den nächsten Schritt |
| --- | --- | --- | --- |
| 1 | `index.html` | `js/index.js` lädt über `js/cards.js` vorab die Kartendateien | Karten in `sessionStorage` unter `activities`, Spielerzahl, Spielort und Spiel als `?players=4&mode=tisch&game=imposter&count=5`. Bei einer gemischten Runde ist `game` leer |
| 2 | `html/player.html` | `js/player.js` fragt die Namen ab, prüft auf leere und doppelte | Namen als `?player1=…&player2=…`, am Tisch zusätzlich `mode=tisch`, bei einem einzelnen Spiel `game` und `count` |
| 3 | `html/game.html` | `js/game.js` holt die Karten, lässt `js/deck.js` die Runde zusammenstellen und zeigt sie an | Die ID jeder angezeigten Karte sofort in `sessionStorage` unter `playedIds` |

Liegen beim Spielstart noch keine Karten in `sessionStorage`, lädt `game.html` sie selbst nach. Das passiert bei langsamem Netz oder einem direkt geöffneten Link. Unvollständig geladene Karten werden nicht gemerkt. Kommt gar keine Datei an, erscheint ein Hinweis mit „Nochmal versuchen“.

Was schon gespielt wurde, verwaltet `js/session.js`. Jede Karte wird beim Anzeigen gemerkt. Das gilt, bis der Tab geschlossen wird, auch nach „Beenden“ oder einem Neuladen mitten in der Runde. Genauso lange merkt sich `playerHistory`, wer bei welcher Kategorie zuletzt ausgelost wurde.

Spielerzahl, Spielort und das gewählte Spiel merkt sich die Startseite beim Tippen auf „Weiter“ in `sessionStorage` unter `settings`, ebenfalls über `js/session.js`. Wer von der Namenseingabe oder aus dem Spiel zurückkommt, findet sie wieder so vor. `autocomplete="off"` am Formular verhindert, dass der Browser dort einen älteren Stand einsetzt.

Die Namen für `game.html` stehen in der URL und sind damit nicht vertrauenswürdig. Texte werden deshalb nur über `textContent` angezeigt.

## So entsteht eine Runde

Zuständig ist `js/deck.js`. Zuerst fallen Karten weg, die mehr Spieler brauchen (`minPlayers`) oder am Tisch zu viel Platz brauchen (`needsSpace`). Danach zieht `createRound()` aus jeder Kategorie eine feste Anzahl zufälliger Karten, zusammen 30. Die Anzahlen stehen in `categoryCounts()`:

| Kategorie | Karten pro Runde |
| --- | --- |
| Quizspiele (`QUIZ_CATEGORIES`) | 6 verschiedene (`QUIZ_COUNT`). Zu zweit passen nur fünf Spiele, dort kommt eins doppelt vor |
| Handyspiele (`PHONE_CATEGORIES`) | 6 verschiedene (`PHONE_COUNT`), dazu zählen `bombe` und `imposter`, von denen höchstens eins vorkommt (`RIVALS`). Bomben kommen aus den Karten in `categories.json` mit `bombText` |
| `drinkRules` oder `geheimauftrag` | 1, zufällig eins von beiden |
| `sprichwort`, `categories`, `aufdieEins` | je 1 |
| `koffer` oder `singlePlayerSatzbildung` | 1, zufällig eins von beiden |
| `singlePlayerActivity` | 3, am Tisch 1. In jeder zweiten Runde ist eine davon `falscheAntwort` |
| `allDrink`, `allPlayerActivity` | je 2 |
| `single` | 3 bei zwei Spielern, sonst 1. Am Tisch jeweils eine weniger |
| `doublePlayerActivity` | 3 bei zwei Spielern, sonst 2 |
| `vote` | keine bei zwei Spielern, sonst 1 |
| `tripplePlayerActivity` | keine bei zwei Spielern, sonst 2 |
| `tableActivity` | 3 am Tisch, sonst keine |

`drawCards()` nimmt zuerst ungespielte Karten. Ist eine Kategorie durchgespielt, kommen die Karten zurück, die am längsten nicht dran waren. So bleibt jede Runde vollständig.

Danach legt `createPattern()` fest, wo die langen Spiele liegen: Quiz- und Handyspiele wechseln sich ab, und zwischen zwei langen Spielen liegt immer mindestens eine kurze Karte. `shuffleUntil()` mischt alle Karten außer Trinkregel und Geheimauftrag so lange neu, bis die Reihenfolge drei weitere Regeln erfüllt:

- Die erste Karte ist ein leichter Einstieg (`EASY_START`), also kein Quiz, kein Handyspiel, kein Koffer, keine Satzbildung und keine Aufgabe für einzelne Personen, für zwei, für drei oder für den Tisch.
- Zwischen zwei Karten derselben Kategorie liegen mindestens drei andere (`MIN_CARDS_BETWEEN`). Bombe und `categories` zählen dabei als dieselbe Kategorie.
- Nie kommen drei Wortspiele (`WORD_GAMES`) direkt hintereinander.

`addFollowUps()` setzt Trinkregel oder Geheimauftrag an eine zufällige Stelle, nie an die erste. Fünf Positionen später (`FOLLOW_UP_DISTANCE`) folgt die Karte, die die Regel aufhebt oder den Auftrag auflöst. Eine volle Runde hat damit 31 Karten.

## Einzelne Spiele

Statt einer gemischten Runde lässt sich auf der Startseite ein einzelnes Spiel wählen, zum Beispiel fünfmal Imposter. Die Liste `GAME_GROUPS` steht in `js/games.js`, ihre Kennungen (`id`) stehen im Link. Die Regeln für gemischte Runden (Verteilung, leichter Einstieg, Abstände) gelten hier nicht, `needsSpace` und `minPlayers` schon.

- **Aufbau:** `createGameRound()` zieht `count` Karten (1 bis 20) der Kategorien des Spiels, zuerst ungespielte. „Quiz gemischt“ und „Handyspiele gemischt“ gehen ihre Kategorien reihum durch. Hat ein Spiel zu wenige Karten, zum Beispiel Mäxchen mit einer, kommen sie mehrmals.
- **Spielerzahl:** `minPlayers` im Spiel ist die kleinste erlaubte Zahl. Der Regler auf der Startseite beginnt dort, und der Dialog „Spieler ändern“ lässt nicht weniger zu. `adaptGameRound()` tauscht kommende Karten, die nicht mehr passen, gegen andere desselben Spiels.
- **Nicht einzeln wählbar:** Trinkregeln und Geheimauftrag, weil sie andere Karten dazwischen brauchen, und die einfachen Trinkkarten (`single`).

## So wird eine Karte angezeigt

`showNextCard()` in `js/game.js` lost Spieler aus und ersetzt jedes große `X` im Text der Reihe nach durch einen Namen. Karten mit `multiStep: true` zeigen beim ersten Klick `text[0]` und beim nächsten `text[1]`, mit denselben Spielern in derselben Reihenfolge.

Beim Auslosen nimmt `pickPlayers()` in `js/deck.js` zuerst die Personen, die in dieser Runde am seltensten genannt wurden. Dadurch wird jede Person mindestens einmal genannt, und alle liegen höchstens eine Nennung auseinander. Imposter zählt nicht mit, weil dort alle mitspielen.

Bei Gleichstand kommt dran, wer bei dieser Kategorie am längsten nicht dran war, auch in früheren Runden. Weil gegen Ende eines Durchgangs nur noch wenige Personen zur Wahl stehen, spielt `drawPlayersFor()` vor jeder Karte den Rest der Runde bis zu 200-mal durch (`DRAW_ATTEMPTS`) und nimmt die Auslosung mit den wenigsten Wiederholungen. Quiz- und Handyspiele zählen dabei dreifach (`LONG_CARD_WEIGHT`). Ganz ausschließen lassen sich Wiederholungen in kleinen Gruppen nicht. An erster Stelle steht, wer dort am längsten nicht vorne war. So wechselt zum Beispiel bei Tabu auch zu zweit, wer erklärt.

Lücken wie `{kategorie}` füllt `fillBlanks()` in `js/deck.js` beim Anzeigen. Welche Inhalte schon dran waren, steht in `sessionStorage` unter `usedOptions`. Mehr dazu in [karten.md](karten.md).

Am Ende einer Trinkregel erscheinen dieselben Namen wie am Anfang (`rulePlayers` in `js/game.js`). Spielt niemand davon mehr mit, entfällt die Karte.

Spiele mit eigenem Ablauf stehen in der Liste `MINIGAMES` in `js/minigames.js`. `showMinigame()` in `js/game.js` lost die Spieler aus, blendet „Weiter“ aus und startet das passende Spiel. Es meldet sich über `onDone`, sobald es weitergehen darf.

- **Bombe:** Sie explodiert nach zufälligen 10 bis 30 Sekunden (`BOMB_MIN_SECONDS`, `BOMB_MAX_SECONDS`). Wo der Browser es unterstützt, kommen Ton und Vibration dazu.
- **Imposter:** Das Handy geht in der Reihenfolge der eingegebenen Namen herum. Beim Auslosen darf `players` deshalb nicht umsortiert werden, `shuffle()` arbeitet mit einer Kopie.

- **Tabu, Geheime Zahl, Wer bin ich?** (`js/phonegames.js`): Eine Person sieht etwas, das andere nicht sehen. Bei „Geheime Zahl“ (Kategorie `handySkala`) wird die Zahl jedes Mal neu ausgelost. Liegt der Tipp mehr als 1 daneben, trinken alle, auch die Person mit der Zahl.
- **Montagsmaler** (`js/drawing.js`): Zeichenfläche über den ganzen Bildschirm, 45 Sekunden. Bilder werden nicht gespeichert und verlassen das Handy nicht.
- **Mäxchen, Böse Sechs** (`js/dice.js`): Bei Mäxchen gibt es pro Person nur einen Wurf, die App vergleicht Wurf und Ansage. Nach einem Neuladen beginnt eine neue Runde, ein zweiter Wurf ist also auch so nicht möglich.
- **Geheimauftrag** (`js/phonegames.js`): Die Runde soll den Auftrag erraten. Wer richtig liegt, entlarvt die Person, wer falsch liegt, trinkt selbst. Das läuft am Tisch, die App erfährt davon nichts. Beim Auflösen nennt die App dieselbe Person. Spielt sie nicht mehr mit, entfällt die Auflösung.
- **Falsche Antwort** (`js/phonegames.js`): Eine einzige Karte, die jedes Mal fünf andere Fragen zeigt (`items`, `itemsShown`).

Die Quizspiele laufen in `js/quiz.js`. `quizSteps()` macht aus einer Karte die Schritte, zum Beispiel Regel, Frage und Auflösung, und ist ohne Browser testbar. `startQuiz()` zeigt sie nacheinander an und meldet sich bei der Auflösung über `onDone`. Die Spielregeln stehen dort, nicht in den Karten:

| Kategorie | Spiel | Ablauf |
| --- | --- | --- |
| `quizStimmts` | Stimmt’s? | Alle zeigen auf 3 Daumen hoch oder runter |
| `quizWerLuegt` | Finde den Fehler | Zwei gegeneinander, eine dritte Person liest vor und sieht die Lösung. Wer die falsche Antwort hört, klopft oder buzzert. Wer sich irrt, trinkt und ist gesperrt |
| `quizSortieren` | Sortieren | Zwei bringen vier Dinge gemeinsam in die richtige Reihenfolge |
| `quizJahr` | Wann war das? | Zwei schätzen nacheinander ein Jahr, die zuerst ausgeloste Person beginnt |
| `quizBuchstaben` | Buchstaben zählen | Zwei zählen im Kopf die Buchstaben eines Wortes. Es steht ganz unten, damit niemand es vor den Regeln vorliest |
| `quizZocken` | Zocken | Eine Person setzt Schlücke, bevor sie die Frage zum Thema hört |
| `quizBlamieren` | Blamieren oder Kassieren | Zwei gegeneinander, eine dritte Person liest eine lange Geschichte vor und sieht die Lösung. Beide dürfen jederzeit reinrufen, haben aber nur einen Versuch |

„Finde den Fehler“ und „Blamieren oder Kassieren“ gibt es wegen des Vorlesens erst ab 3 Spielern.

Damit sich das Handy nicht sperrt, fordert `js/wakelock.js` während des ganzen Spiels einen eingeschalteten Bildschirm an, auch wieder nach einem Wechsel in eine andere App. Der Browser darf das ablehnen, etwa im Energiesparmodus. Ein Test auf dem Handy geht nur über HTTPS, also nicht über die lokale Adresse des Rechners.

## Zurückblättern

Beim Tippen auf „Weiter“ hebt `goForward()` in `js/game.js` die Elemente der bisherigen Karte in `pastCards` auf. Der Pfeil neben „Weiter“ ruft `goBack()` auf und zeigt sie wieder an, „Weiter“ führt zurück bis zur aktuellen Karte. Am Spielstand ändert das nichts. Es werden die Elemente selbst aufgehoben, keine Kopien, damit Zeichnungen und die Knöpfe eines noch nicht begonnenen Spiels erhalten bleiben. Sobald in einem Spiel mit eigenem Ablauf der erste Knopf gedrückt ist, verschwindet der Pfeil bis zur Auflösung. Spiele dürfen deshalb vor dem ersten Tippen keine Zeit starten. Nach einem Neuladen ist die Liste leer.

## Aufbau der Seiten und Vollbild auf dem iPhone

Jede Seite füllt über die Klasse `page` den ganzen Bildschirm. Vom Home-Bildschirm geöffnet liegen Uhrzeit, Home-Strich und runde Ecken über der Seite. Die Abstände dafür stehen als `--edge-top`, `--edge-bottom`, `--edge-left` und `--edge-right` oben in `css/style.css`. Alles, was am Bildschirmrand liegt, muss sie verwenden. Oben zeichnet iOS im Vollbild zusätzlich einen unscharfen Streifen, der etwa 20 Pixel tiefer reicht als der gemeldete Rand. Das gleicht `--top-inset` aus, auf dem `--edge-top` aufbaut. Sie wirken nur mit `viewport-fit=cover` im `viewport`-Tag.

Knöpfe innerhalb einer Karte immer mit `addButton()` oder `addChoices()` aus `js/view.js` erzeugen, dann stehen sie unten auf der Karte. Der Schriftzug `img/schriftzug.svg` nimmt seine Farben von der Seite (`color` und `--eye-color`).

## Spieler während des Spiels ändern

Der Knopf „Spieler“ in der Kopfzeile öffnet den Dialog „Spieler ändern“ (`js/playerlist.js`). Er ruft `addPlayer()` und `removePlayer()` in `js/game.js` auf, Änderungen gelten sofort. Es bleiben immer 2 bis 12 Spieler, bei einzelnen Spielen teils mindestens 3. Während eines Spiels mit eigenem Ablauf und beim Zurückblättern ist der Knopf ausgeblendet.

- **Kommende Karten:** `adaptRound()` in `js/deck.js` tauscht beim Wechsel auf 2 Spieler die Dreieraufgabe gegen eine einfache Trinkkarte, die Abstimmung gegen eine Zweieraufgabe sowie Quiz- und Handyspiele für mindestens drei gegen andere derselben Art. Beim Wechsel auf 3 kommen Dreieraufgabe und Abstimmung zurück, soweit sie in der Runde fehlen. Länge der Runde und Position von Trinkregel oder Geheimauftrag bleiben gleich.
- **Sichtbare Karte:** Steht die entfernte Person darauf, springt jemand anderes ein. Reichen die Spieler für die Karte nicht mehr, zum Beispiel zu zweit bei einer Abstimmung, kommt die nächste.
- **Reihenfolge:** Neue Spieler kommen ans Ende der Liste, das Handy erreicht sie bei Imposter also zuletzt. Beim Auslosen starten sie mit der niedrigsten Anzahl an Nennungen in der Runde.
- **Link:** Die Namen in der URL werden mitgeändert. Nach einem Neuladen beginnt eine neue Runde mit den aktuellen Spielern.

## Bekannte Einschränkungen

Stand 26.12.2026.

- **Textkarten mit Zeitangabe haben keinen Timer.** Die Gruppe muss selbst stoppen.
