# Architektur

Seccolo besteht aus vier statischen Seiten: den dreien aus der Tabelle und dem [Spielfortschritt](#spielfortschritt). Es gibt keinen Server, der Daten speichert.

## Datenfluss

| Schritt | Seite | Was passiert | Übergabe an den nächsten Schritt |
| --- | --- | --- | --- |
| 1 | `index.html` | `js/index.js` lädt über `js/cards.js` vorab die Kartendateien | Karten in `sessionStorage` unter `cards9`, Spielerzahl, Spielort und Spiel als `?players=4&mode=tisch&game=imposter`. Bei einer gemischten Runde ist `game` leer |
| 2 | `html/player.html` | `js/player.js` fragt die Namen ab, prüft auf leere und doppelte | Namen als `?player1=…&player2=…`, am Tisch zusätzlich `mode=tisch`, bei einem einzelnen Spiel `game` |
| 3 | `html/game.html` | `js/game.js` holt die Karten, lässt `js/deck.js` die Runde zusammenstellen und zeigt sie an | Die ID jeder angezeigten Karte sofort in `localStorage` unter `playedIds` |

Liegen beim Spielstart noch keine Karten in `sessionStorage`, lädt `game.html` sie selbst nach. Das passiert bei langsamem Netz oder einem direkt geöffneten Link. Unvollständig geladene Karten werden nicht gemerkt. Ändert sich das Kartenformat, bekommt der Schlüssel in `js/cards.js` eine neue Nummer. Kommt gar keine Datei an, erscheint ein Hinweis mit „Nochmal versuchen“.

Was schon gespielt wurde, verwaltet `js/session.js`. Jede Karte wird beim Anzeigen gemerkt. Das gilt dauerhaft in diesem Browser, auch nach „Beenden“, einem Neuladen mitten in der Runde oder an einem anderen Abend. Genauso lange merkt sich `playerHistory`, wer bei welcher Kategorie zuletzt ausgelost wurde, und `recentGames`, welche Quiz- und Handyspiele zuletzt dran waren. Alles lässt sich auf der Seite „Spielfortschritt“ zurücksetzen. Safari löscht die Daten nach sieben Tagen Nutzung ohne Besuch der Seite, außer bei Seccolo auf dem Home-Bildschirm. Die Karten selbst bleiben in `sessionStorage`, damit neue nach einem Update ankommen.

Spielerzahl, Spielort und das gewählte Spiel merkt sich die Startseite beim Tippen auf „Weiter“ oder den Fortschrittskreis in `sessionStorage` unter `settings`, ebenfalls über `js/session.js`. Wer von der Namenseingabe oder aus dem Spiel zurückkommt, findet sie wieder so vor. `autocomplete="off"` am Formular verhindert, dass der Browser dort einen älteren Stand einsetzt.

Die Namenseingabe merkt sich jede Eingabe sofort in `sessionStorage` unter `names`, auch halb ausgefüllt. Beim Spielstart und nach jeder Änderung über „Spieler“ schreibt `rememberGroup()` in `js/game.js` die aktuellen Spieler und Einstellungen dorthin. Nach „Beenden“ ist deshalb alles für die aktuelle Gruppe vorausgefüllt, auch nach dem Weiterspielen per QR-Code.

Die Namen für `game.html` stehen in der URL und sind damit nicht vertrauenswürdig. Texte werden deshalb nur über `textContent` angezeigt.

## So entsteht eine Runde

Zuständig ist `js/deck.js`. Zuerst fallen Karten weg, die mehr Spieler brauchen (`minPlayers`) oder am Tisch zu viel Platz brauchen (`needsSpace`). Danach zieht `createRound()` aus jeder Kategorie eine feste Anzahl zufälliger Karten, zusammen 30. Die Anzahlen stehen in `categoryCounts()`:

| Kategorie | Karten pro Runde |
| --- | --- |
| Quizspiele (`QUIZ_CATEGORIES`) | 5 verschiedene (`QUIZ_COUNT`), dabei höchstens eins von `quizPromillionaer` und `quizZocken` (`RIVALS`) |
| Handyspiele (`PHONE_CATEGORIES`) | 7 verschiedene (`PHONE_COUNT`), dazu zählen `bombe` und `imposter`, von denen höchstens eins vorkommt, ebenso höchstens eins von `handyGluecksrad` und `handyWuerfelblock` und eins von `handyVierGewinnt` und `handyTicTacToe` (`RIVALS`). Bomben kommen aus den Karten in `categories.json` mit `bombText` |
| `drinkRules` oder `geheimauftrag` | 1, zufällig eins von beiden |
| `sprichwort`, `categories`, `aufdieEins` | je 1 |
| `koffer` oder `singlePlayerSatzbildung` | 1, zufällig eins von beiden |
| `singlePlayerActivity` | 2, am Tisch ab drei Spielern 1. In jeder zweiten Runde ist eine davon `falscheAntwort` |
| `allDrink`, `allPlayerActivity` | je 2 |
| `single` | 1, am Tisch zu zweit keine |
| `doublePlayerActivity` | 2 |
| `schaetzfrage` | 2 bei zwei Spielern, sonst 1 |
| `vote` | 1. Zu zweit nur Abstimmungen zwischen zwei Antworten, mit eigener Regel (`adaptRule()`) |
| `tripplePlayerActivity` | keine bei zwei Spielern, sonst 1 |
| `tableActivity` | 2 am Tisch, sonst 1 |

Welche Quiz- und Handyspiele drankommen, lost `drawGames()` aus und nimmt zuerst die, die am längsten nicht dran waren. `js/game.js` merkt sich dafür jedes angezeigte Spiel in `localStorage` unter `recentGames` (`rememberGame()`). Ab drei Spielern kommt so jedes Handyspiel in vier Runden mindestens einmal vor. Von den Quizspielen wiederholen sich meist zwei in der nächsten Runde, weil es nur acht gibt.

`drawCards()` nimmt zuerst ungespielte Karten. Ist eine Kategorie durchgespielt, kommen die Karten zurück, die am längsten nicht dran waren. So bleibt jede Runde vollständig.

Jedes Thema kommt pro Runde höchstens einmal vor, auch über verschiedene Spiele hinweg. Themen stehen in `themes` auf den Karten, dazu zählt das `word` einer Karte. `drawNewThemes()` überspringt Karten, deren Thema schon in der Runde ist, auch beim Anpassen an eine neue Spielerzahl. Gezogen wird zuerst aus den Kategorien, denen nach dieser Runde die wenigsten ungespielten Karten blieben (`byFewestUnplayed()`), sonst wären deren letzte Karten oft durch Themen anderer Spiele gesperrt. Reicht eine Kategorie nur noch für fünf Runden, kommen zuerst die Karten, deren Thema sich unter den übrigen wiederholt (`splitThemes()`), sonst blieben am Ende zwei zum selben Thema übrig. Reicht das nicht, kommt eher eine schon gespielte Karte zurück als ein Thema zweimal. Bei einzeln gewählten Spielen gilt die Regel nicht. Lücken im Text wie `{kategorie}` prüft sie nicht, sie werden erst beim Anzeigen gefüllt.

Danach legt `createPattern()` fest, wo die langen Spiele liegen: Quiz- und Handyspiele wechseln sich ab, nur an einer zufälligen Stelle folgen zwei Handyspiele aufeinander, weil es mehr davon gibt. Zwischen zwei langen Spielen liegt immer mindestens eine kurze Karte. `shuffleUntil()` mischt alle Karten außer Trinkregel und Geheimauftrag so lange neu, bis die Reihenfolge drei weitere Regeln erfüllt:

- Die erste Karte ist ein leichter Einstieg (`EASY_START`), also kein Quiz, kein Handyspiel, kein Koffer, keine Satzbildung und keine Aufgabe für einzelne Personen, für zwei, für drei oder für den Tisch.
- Zwischen zwei Karten derselben Kategorie liegen mindestens drei andere (`MIN_CARDS_BETWEEN`). Bombe und `categories` zählen dabei als dieselbe Kategorie.
- Nie kommen drei Wortspiele (`WORD_GAMES`) direkt hintereinander.

`addFollowUps()` setzt Trinkregel oder Geheimauftrag an eine zufällige Stelle, nie an die erste. Fünf Positionen später (`FOLLOW_UP_DISTANCE`) folgt die Karte, die die Regel aufhebt oder den Auftrag auflöst. Eine volle Runde hat damit 31 Karten.

## Spielfortschritt

Der Kreis oben rechts auf der Startseite füllt sich mit dem Anteil gespielter Karten und führt zu `html/progress.html`. Dort zeigt `js/progresspage.js` die Zahlen je Gruppe und Spiel und setzt sie zurück. Gezählt wird in `js/progress.js`, gespeichert wird dafür nichts zusätzlich:

- **Gruppen:** Sie kommen aus `GAME_GROUPS` in `js/games.js`, ein neues Spiel dort erscheint von selbst. Dazu kommt „Sonstige Karten“ mit dem, was es nur in gemischten Runden gibt (`OTHER_GROUP`). Ein Test prüft, dass keine Kategorie fehlt.
- **Zählweise:** Bombe und Kategorien nutzen dieselben Karten und zählen gemeinsam. „Falsche Antwort“ zählt ihre Fragen über `usedOptions`. Spiele mit nur einer oder zwei Karten wie Mäxchen und Böse Sechs fehlen. Gezählt werden alle Karten, auch solche, die zur Spielerzahl oder zum Spielort nicht passen.
- **Zurücksetzen:** Alles über `forgetProgress()` oder eine Gruppe über `forgetCategories()`. Vergessen wird auch, wer bei diesen Spielen zuletzt dran war und welche davon zuletzt vorkamen. Inhalte für Textlücken, die auch eine andere Gruppe nutzt, bleiben gemerkt.
- **Unvollständig geladen:** Fehlt eine Kartendatei, zeigt die Seite nur einen Hinweis und die Startseite keinen Bogen, weil die Zahlen falsch wären.

## Einzelne Spiele

Statt einer gemischten Runde lässt sich auf der Startseite ein einzelnes Spiel wählen, zum Beispiel nur Imposter. Es hat kein Ende: Karten kommen, bis jemand auf „Beenden“ tippt. Die Liste `GAME_GROUPS` steht in `js/games.js`, ihre Kennungen (`id`) stehen im Link. Die Regeln für gemischte Runden (Verteilung, leichter Einstieg, Abstände) gelten hier nicht, `needsSpace` und `minPlayers` schon.

- **Aufbau:** `drawGameCards()` zieht jeweils 20 Karten (`BATCH_SIZE`) der Kategorien des Spiels, zuerst ungespielte. Sind sie gespielt, holt `showNextCard()` die nächsten 20. „Quiz gemischt“ und „Handyspiele gemischt“ gehen ihre Kategorien reihum durch. Hat ein Spiel zu wenige Karten, zum Beispiel Mäxchen mit einer, kommen sie mehrmals.
- **Spielerzahl:** `minPlayers` im Spiel ist die kleinste erlaubte Zahl. Der Regler auf der Startseite beginnt dort, und der Dialog „Spieler ändern“ lässt nicht weniger zu. `adaptGameRound()` tauscht kommende Karten, die nicht mehr passen, gegen andere desselben Spiels.
- **Nicht einzeln wählbar:** Trinkregeln und Geheimauftrag, weil sie andere Karten dazwischen brauchen, und die einfachen Trinkkarten (`single`).

## So wird eine Karte angezeigt

`showNextCard()` in `js/game.js` lost Spieler aus und ersetzt jedes große `X` im Text der Reihe nach durch einen Namen. Karten mit `multiStep: true` zeigen beim ersten Klick `text[0]` und beim nächsten `text[1]`, mit denselben Spielern in derselben Reihenfolge.

Beim Auslosen nimmt `pickPlayers()` in `js/deck.js` zuerst die Personen, die in dieser Runde am seltensten genannt wurden. Dadurch wird jede Person mindestens einmal genannt, und alle liegen höchstens eine Nennung auseinander. Imposter zählt nicht mit, weil dort alle mitspielen.

Bei Gleichstand kommt dran, wer bei dieser Kategorie am längsten nicht dran war, auch in früheren Runden. Weil gegen Ende eines Durchgangs nur noch wenige Personen zur Wahl stehen, spielt `drawPlayersFor()` vor jeder Karte den Rest der Runde bis zu 200-mal durch (`DRAW_ATTEMPTS`) und nimmt die Auslosung mit den wenigsten Wiederholungen. Quiz- und Handyspiele zählen dabei dreifach (`LONG_CARD_WEIGHT`). Ganz ausschließen lassen sich Wiederholungen in kleinen Gruppen nicht. An erster Stelle steht, wer dort am längsten nicht vorne war. So wechselt zum Beispiel bei Tabu auch zu zweit, wer erklärt.

Lücken wie `{kategorie}` füllt `fillBlanks()` in `js/deck.js` beim Anzeigen. Welche Inhalte schon dran waren, steht in `localStorage` unter `usedOptions`. Mehr dazu in [karten.md](karten.md).

Am Ende einer Trinkregel erscheinen dieselben Namen wie am Anfang (`rulePlayers` in `js/game.js`). Spielt niemand davon mehr mit, entfällt die Karte.

Karten mit `seconds` bekommen unter dem Text einen Countdown, Karten mit `stopwatch` eine Stoppuhr (`addCardTimer()` in `js/timer.js`). Die letzten drei Sekunden ticken, am Ende ertönt eine Hupe (`playTimeUp()` in `js/sound.js`). Wer weiter- oder zurückblättert, setzt die Zeit mit `resetCardTimer()` zurück, damit sie nicht in die nächste Karte hinein hupt. Das bricht auch eine Hupe ab, die schon läuft. Dieselbe Hupe ertönt am Ende jedes Countdowns, auch bei Tabu, Montagsmaler, „Buchstaben zählen“ und „Wer bin ich?“.

Spiele mit eigenem Ablauf stehen in der Liste `MINIGAMES` in `js/minigames.js`. `showMinigame()` in `js/game.js` lost die Spieler aus, blendet „Weiter“ aus und startet das passende Spiel. Es meldet sich über `onDone`, sobald es weitergehen darf.

- **Bombe:** Sie explodiert nach zufälligen 10 bis 30 Sekunden (`BOMB_MIN_SECONDS`, `BOMB_MAX_SECONDS`). Wo der Browser es unterstützt, kommen Ton und Vibration dazu.
- **Imposter:** Das Handy geht in der Reihenfolge der eingegebenen Namen herum. Beim Auslosen darf `players` deshalb nicht umsortiert werden, `shuffle()` arbeitet mit einer Kopie.

- **Tabu, Geheime Zahl, Wer bin ich?** (`js/phonegames.js`): Eine Person sieht etwas, das andere nicht sehen. Bei „Geheime Zahl“ (Kategorie `handySkala`) wird die Zahl jedes Mal neu ausgelost. Alle spielen als Team: Liegt der Tipp höchstens 1 daneben, trinkt niemand, sonst alle. Bei „Wer bin ich?“ gibt es fünf Fragen mit Ja oder Nein und eine mit konkreter Antwort.
- **Montagsmaler** (`js/drawing.js`): Zeichenfläche über den ganzen Bildschirm, 45 Sekunden. Stifte und Zeit sind gesperrt, bis jemand dort auf „Countdown starten“ tippt. Bei der Auflösung wird das Bild so klein, dass alles ohne Scrollen auf den Bildschirm passt. Bilder werden nicht gespeichert und verlassen das Handy nicht.
- **Mäxchen, Böse Sechs** (`js/dice.js`): Bei Mäxchen gibt es pro Person nur einen Wurf, die App vergleicht Wurf und Ansage. Nach einem Neuladen beginnt eine neue Runde, ein zweiter Wurf ist also auch so nicht möglich. Böse Sechs hat zwei Karten, eine mit Würfel (`playDie()`) und eine mit Münze (`playCoin()`, Feld `coin`). Beim ersten Mal entscheidet der Zufall, danach wechseln sie sich ab, auch über mehrere Runden, weil immer die Karte kommt, die am längsten nicht dran war. Mit der Münze tippt sie vor jedem Wurf auf Kopf oder Zahl und sammelt 2, 4 und höchstens 8 Schlücke. Ein falscher Tipp kostet das Gesammelte, beim ersten Wurf 2 Schlücke.
- **Glücksrad** (`js/wheel.js`): Acht Felder (`FIELDS`), alle gleich wahrscheinlich. Bei „Doppelt!“ folgt ein zweites Rad, auf dem dort „Niete“ steht. Links und rechts ergibt sich aus der Sitzreihenfolge.
- **Würfelblock** (`js/blocks.js`): Drei Blöcke wechseln schnell ihre Anzeige, ein Tippen hält den nächsten an. Das Ergebnis lost der Zufall beim Tippen aus, nicht die Anzeige, damit sich das Anhalten nicht üben lässt. Wie oft 0 bis 6 Schlücke vorkommen, steht in `SIP_WEIGHTS`, im Schnitt sind es 2,5.
- **Hütchenspiel** (`js/shellgame.js`): Drei Runden, jede mit mehr und schnelleren Tauschen (`ROUNDS`). In der dritten entscheidet der Zufall zwischen zwei Stufen. Ein Treffer verteilt so viele Schlücke, wie die Runde zählt, der erste Fehler kostet 3 und beendet das Spiel. Ziel ist, dass es nüchtern 80 bis 90 % schaffen und betrunken etwa 50 %. Die Werte sind geschätzt und noch nicht mit Personen gemessen.
- **Entenrennen** (`js/duckrace.js`): Alle setzen reihum 1 bis 3 Schlücke auf eine von vier Enten. `createRace()` rechnet das Rennen ohne Anzeige, alle Enten haben dieselben Chancen. Was unterwegs passiert, steht mit Dauer, Tempo und Bewegung in `INCIDENTS`. Ein Rennen dauert im Schnitt knapp 30 Sekunden, jeder Satz bleibt mindestens `READING_TIME` stehen. Kurz vor dem Ziel startet deshalb kein Zwischenfall mehr.
- **Bier zapfen** (`js/beertap.js`): Zwei Personen, ab drei Spielern drei. Jede hat einen Versuch, nach dem Loslassen verschwindet der Knopf. Es zählt der Abstand des Biers ohne Schaum zu `LINE_LEVEL`, Überlaufen ist immer am schlechtesten. Der Strich ist so dick wie der Bereich, der als perfekt zählt. `rankBeers()` verteilt die Plätze auf dem Treppchen.
- **Krokodil** (`js/crocodile.js`): Die ausgeloste Person und bis zu zwei, die in der Sitzreihenfolge folgen (`seatNeighbours()`), damit das Handy nicht weit wandert. Nur die unteren Zähne sind Knöpfe, die oberen erscheinen erst beim Zuschnappen. Ein Tippen wählt den Zahn nur aus, gedrückt wird er mit dem Knopf darunter.
- **Vier gewinnt, Tic Tac Toe** (`js/boardgames.js`): Die ausgeloste Person spielt gegen die nächste in der Sitzreihenfolge und beginnt. Beide Spiele teilen sich den Ablauf, `FOUR` und `TIC_TAC_TOE` beschreiben nur das Brett. Ein Tippen wählt die Spalte oder das Feld aus und zeigt den Stein blass, gesetzt wird er mit dem Knopf darunter. Wer verliert, trinkt 3 Schlücke, bei Unentschieden trinken beide 2.
- **Wortwürfel** (`js/wordroll.js`): Die ausgeloste Person, eine Aufgabe aus der Karte und eine zufällige Art aus `WAYS`.
- **Geheimauftrag** (`js/phonegames.js`): Die Runde soll den Auftrag erraten. Wer richtig liegt, entlarvt die Person, wer falsch liegt, trinkt selbst. Das läuft am Tisch, die App erfährt davon nichts. Beim Auflösen nennt die App dieselbe Person. Spielt sie nicht mehr mit, entfällt die Auflösung.
- **Falsche Antwort** (`js/phonegames.js`): Eine einzige Karte, die jedes Mal fünf andere Fragen zeigt (`items`, `itemsShown`).

Die Quizspiele laufen in `js/quiz.js`. `quizSteps()` macht aus einer Karte die Schritte, zum Beispiel Regel, Frage und Auflösung, und ist ohne Browser testbar. `startQuiz()` zeigt sie nacheinander an und meldet sich bei der Auflösung über `onDone`. Die Spielregeln stehen dort, nicht in den Karten:

| Kategorie | Spiel | Ablauf |
| --- | --- | --- |
| `quizStimmts` | Stimmt’s? | Alle zeigen auf 3 Daumen hoch oder runter |
| `quizWerLuegt` | Finde den Fehler | Zwei gegeneinander, eine dritte Person liest vor und sieht die Lösung. Wer die falsche Antwort hört, klopft oder buzzert. Wer sich irrt, trinkt und ist gesperrt |
| `quizSortieren` | Sortieren | Zwei bringen vier Dinge gemeinsam in die richtige Reihenfolge |
| `quizJahr` | Wann war das? | Zwei schätzen nacheinander ein Jahr, die zuerst ausgeloste Person beginnt |
| `quizBuchstaben` | Buchstaben zählen | Zwei zählen im Kopf die Buchstaben eines Wortes. Es steht ganz unten, damit niemand es vor den Regeln vorliest. Mit dem Start des Countdowns verschwindet es |
| `quizZocken` | Zocken | Eine Person setzt 1 bis 5 Schlücke, bevor sie die Frage zum Thema hört. Der Spielleiter tippt den Einsatz an, je höher er ist, desto schwerer ist die Frage |
| `quizBlamieren` | Blamieren oder Kassieren | Zwei gegeneinander, eine dritte Person liest eine lange Geschichte vor und sieht die Lösung. Beide dürfen jederzeit reinrufen, haben aber nur einen Versuch. Aufgelöst wird erst nach der Frage |

**Schätzfragen** (Kategorie `schaetzfrage`) laufen ebenfalls über `js/quiz.js`, zählen aber als kurze Karte und nicht zu den fünf Quizspielen einer Runde. Ab drei Spielern schätzen drei ausgeloste Personen gegeneinander, zu zweit beide, immer in der Reihenfolge der Namen auf der Karte. Zu zweit verteilt nur, wer näher dran ist. Steht in der Karte `asOf`, erscheint der Datenstand bei Frage und Lösung.

**Wer wird Promillionär?** (Kategorie `quizPromillionaer`) hat einen eigenen Ablauf in `js/promillionaer.js`. Ausgelost wird nur, wer beginnt, danach geht es in Sitzreihenfolge weiter. Eine Karte ist ein Durchgang mit bis zu fünf Fragen:

- **Richtig:** Im Topf liegen so viele Schlücke, wie die Stufe hoch ist. Er gehört dieser Person, bis die nächste richtig liegt.
- **Falsch:** Die Person trinkt so viele Schlücke, wie die Stufe hoch ist. Der Durchgang ist vorbei und der Topf verfällt.
- **Aufhören:** Geht ab Stufe 3 (`FIRST_STAGE_TO_STOP`), bekannt ist dann nur das Thema. Die Person, der der Topf gehört, verteilt ihn.
- **Stufe 5 geschafft:** Die Person verteilt sofort 5 Schlücke.

„Finde den Fehler“ und „Blamieren oder Kassieren“ gibt es wegen des Vorlesens erst ab 3 Spielern.

Damit sich das Handy nicht sperrt, fordert `js/wakelock.js` während des ganzen Spiels einen eingeschalteten Bildschirm an, auch wieder nach einem Wechsel in eine andere App. Der Browser darf das ablehnen, etwa im Energiesparmodus. Ein Test auf dem Handy geht nur über HTTPS, also nicht über die lokale Adresse des Rechners.

## Zurückblättern

Beim Tippen auf „Weiter“ hebt `goForward()` in `js/game.js` die Elemente der bisherigen Karte in `pastCards` auf. Der Pfeil neben „Weiter“ ruft `goBack()` auf und zeigt sie wieder an, „Weiter“ führt zurück bis zur aktuellen Karte. Am Spielstand ändert das nichts. Es werden die Elemente selbst aufgehoben, keine Kopien, damit Zeichnungen und die Knöpfe eines noch nicht begonnenen Spiels erhalten bleiben. Sobald in einem Spiel mit eigenem Ablauf der erste Knopf gedrückt ist, verschwindet der Pfeil bis zur Auflösung. Spiele dürfen deshalb vor dem ersten Tippen keine Zeit starten. Aufgehoben werden die letzten 40 Karten (`MAX_PAST_CARDS`). Nach einem Neuladen ist die Liste leer. Bei Karten mit Münzwurf bleibt das Ergebnis stehen, der Knopf zum Werfen fällt weg.

## Auf einem anderen Handy weiterspielen

Kein Browser kann den Speicher eines anderen lesen. Das QR-Symbol in der Kopfzeile öffnet deshalb einen Dialog mit einem QR-Code und demselben Link zum Kopieren oder Teilen (`openHandover()` in `js/game.js`, `showHandover()` in `js/handover.js`). Er führt zur Startseite, dort liest `receiveHandover()` ihn aus, ergänzt den eigenen Spielstand und startet das Spiel. Während eines laufenden Spiels mit eigenem Ablauf und beim Zurückblättern ist das Symbol ausgeblendet.

- **Angefangene Runde:** Die kommenden Karten gehen in ihrer Reihenfolge mit, dazu wer wie oft genannt wurde und wer in einer laufenden Trinkregel oder einem Geheimauftrag steht. Die sichtbare Karte spielt die Gruppe auf dem alten Handy zu Ende. Ein Spiel mit eigenem Ablauf, das noch niemand begonnen hat, geht dagegen mit denselben Personen mit. Die Startseite legt den Rest der Runde in `sessionStorage` unter `startedRound` ab, `js/game.js` verbraucht ihn beim Start. Ist keine Karte mehr übrig, beginnt eine neue Runde.

- **Inhalt:** Namen in Sitzreihenfolge, die übrigen Angaben aus dem Link zum Spiel (zum Beispiel `mode=tisch`), `playedIds`, `usedOptions`, `playerHistory` und `recentGames`. Neue Angaben im Link zum Spiel werden ohne Änderung mitgenommen.
- **Datenschutz:** Der Code steht hinter dem `#`, der Browser schickt ihn beim Öffnen nicht an den Server. Wer den Link hat, kann die Namen lesen.
- **Länge:** `js/transfer.js` schreibt die Stelle einer Karte in der Kartenliste statt ihrer ID. Nur bei den neuesten Einträgen bleibt die Reihenfolge erhalten, bei den Karten für etwa eine Runde (`ORDERED_CARDS`). Mit 8 Spielern sind es etwa 300 Zeichen nach einer Runde und etwa 700 nach vielen, dazu bis zu 100 für eine angefangene Runde.
- **Verschiedene Kartenstände:** Ein Fingerabdruck der Karten steht im Code. Passt er nicht, weil gerade etwas veröffentlicht wurde, kommen nur Namen und Angaben an, und die Startseite weist darauf hin.
- **Fehler:** Eine Prüfsumme erkennt abgeschnittene oder veränderte Links. Wer den Aufbau des Codes ändert, erhöht `FORMAT`.

## Aufbau der Seiten und Vollbild auf dem iPhone

Jede Seite füllt über die Klasse `page` den ganzen Bildschirm. Vom Home-Bildschirm geöffnet liegen Uhrzeit, Home-Strich und runde Ecken über der Seite. Die Abstände dafür stehen als `--edge-top`, `--edge-bottom`, `--edge-left` und `--edge-right` oben in `css/style.css`. Alles, was am Bildschirmrand liegt, muss sie verwenden. Oben zeichnet iOS im Vollbild zusätzlich einen unscharfen Streifen, der etwa 20 Pixel tiefer reicht als der gemeldete Rand. Das gleicht `--top-inset` aus, auf dem `--edge-top` aufbaut. Sie wirken nur mit `viewport-fit=cover` im `viewport`-Tag.

Damit Seccolo vom Home-Bildschirm als eigene App läuft, verweist jede Seite auf `manifest.webmanifest`. Entscheidend ist dort `scope`: Es umfasst die ganze App. Ohne diese Angabe hält das iPhone die Seiten unter `html/` für fremd und zeigt sie mit Adresse und Safari-Leisten an. Das iPhone liest das Manifest nur beim Hinzufügen, nach einer Änderung muss das Symbol gelöscht und neu angelegt werden. Eine neue Seite braucht den Verweis ebenfalls, `tests/browser/spiel.spec.js` prüft das für die vorhandenen Seiten.

Die Leiste mit der Uhrzeit färbt iOS nach dem Element, das oben fest am Rand liegt, sonst nach der Grundfarbe der Seite. Dafür sorgt der feste Streifen `.page::before`. Seiten mit grünem Kopf bekommen zusätzlich die Klasse `page-green`. Auf der Startseite nimmt das Glas den Platz ein, den der Rest übrig lässt.

Auf Karten gibt es nur zwei Schriftgrößen, `--text-large` und `--text-normal` in `css/style.css`. Groß und fett sind Titel und Ergebnis, groß, aber nicht fett ist die Aufgabe einer Textkarte, alles andere steht normal. Im Text sind nur Namen und die Zahl der Schlücke fett, das erledigen `addParagraph()`, `addList()` und `showTask()` in `js/view.js` von selbst (Regeln in `js/emphasis.js`). Beginnt eine Textkarte mit einem Ausruf wie „Abstimmung!“, wird er zum Titel. Größer ist nur, was man über den Tisch hinweg liest, zum Beispiel ein Countdown oder der Name an der Stirn. Wird eine Anleitung zu lang, den Text kürzen und nicht die Schrift verkleinern.

Knöpfe innerhalb einer Karte immer mit `addButton()`, `addChoices()` oder `addCoin()` (Münzwurf) aus `js/view.js` erzeugen, dann stehen sie unten auf der Karte. Würfel und Münze zeichnet und bewegt `js/throwing.js`. `addRollingDice()` verbirgt den Rest der Karte, bis die Würfel liegen, was erst danach erscheinen darf, gehört in `onDone`. Der Schriftzug `img/schriftzug.svg` nimmt seine Farben von der Seite (`color` und `--eye-color`).

## Spieler während des Spiels ändern

Der Knopf „Spieler“ in der Kopfzeile öffnet den Dialog „Spieler ändern“ (`js/playerlist.js`). Er ruft `addPlayer()` und `removePlayer()` in `js/game.js` auf, Änderungen gelten sofort. Es bleiben immer 2 bis 12 Spieler, bei einzelnen Spielen teils mindestens 3. Während eines Spiels mit eigenem Ablauf und beim Zurückblättern ist der Knopf ausgeblendet.

- **Kommende Karten:** `adaptRound()` in `js/deck.js` tauscht beim Wechsel auf 2 Spieler die Dreieraufgabe gegen eine Schätzfrage, Abstimmungen über Personen gegen andere Abstimmungen sowie Quiz- und Handyspiele für mindestens drei gegen andere derselben Art. Beim Wechsel auf 3 kommt die Dreieraufgabe zurück, soweit sie in der Runde fehlt. Länge der Runde und Position von Trinkregel oder Geheimauftrag bleiben gleich.
- **Sichtbare Karte:** Steht die entfernte Person darauf, springt jemand anderes ein. Reichen die Spieler für die Karte nicht mehr, zum Beispiel zu zweit bei einer Abstimmung über Personen, kommt die nächste. Bei den anderen Abstimmungen wechselt nur die Regel.
- **Reihenfolge:** Neue Spieler kommen ans Ende der Liste, das Handy erreicht sie bei Imposter also zuletzt. Beim Auslosen starten sie mit der niedrigsten Anzahl an Nennungen in der Runde.
- **Link:** Die Namen in der URL werden mitgeändert. Nach einem Neuladen beginnt eine neue Runde mit den aktuellen Spielern.

## Bekannte Einschränkungen

Stand 29.12.2026.

- **Der QR-Code öffnet den normalen Browser,** auch wenn Seccolo auf dem Home-Bildschirm liegt. Beide haben getrennte Speicher.
- **Das alte Handy erfährt nichts vom Wechsel.** Spielt dort jemand weiter, laufen beide Runden getrennt.
- **Karten mit einer Zeit pro Zug haben keinen Countdown,** zum Beispiel die Städtekette mit fünf Sekunden pro Stadt. Die Gruppe zählt selbst.
- **Im Stummmodus bleibt das iPhone still.** Das Ende des Countdowns ist dann nur zu sehen.
