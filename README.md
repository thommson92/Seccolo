# Seccolo

Seccolo ist ein deutschsprachiges Trinkspiel für den Browser, ähnlich wie Picolo. Ein Handy reicht: Eine Person ist Spielleiter, liest die Karten vor und tippt auf „Weiter“.

**Spielen:** https://thommson92.github.io/Seccolo/

## So läuft ein Spiel

1. Spielerzahl wählen (2 bis 12) und angeben, ob ihr „Mit Platz“ oder „Am Tisch“ spielt. Am Tisch fallen Karten weg, für die man aufstehen muss, dafür kommen mehr Tischkarten dazu. Unter „Was spielt ihr?“ lässt sich statt „Klassisch (bunt gemischt)“ ein einzelnes Spiel wählen, zum Beispiel nur Imposter. Es läuft, bis ihr auf „Beenden“ tippt.
2. Namen eingeben. Jeder Name darf nur einmal vorkommen.
3. Karten nacheinander durchklicken, zum Beispiel Abstimmungen, Schätzfragen, Sprichwörter, Aufgaben und Trinkregeln. Einige Spielarten haben einen eigenen Ablauf:
   - **Bombe:** Das tickende Handy wandert, jeder nennt einen Begriff zur Kategorie. Wer es beim Knall hält, trinkt.
   - **Imposter** (ab 3 Spielern): Das Handy geht reihum, alle sehen heimlich dasselbe Wort, nur eine Person nicht. Die Runde muss sie finden.
   - **Quiz:** Acht Quizspiele, zum Beispiel „Stimmt’s?“, „Wer wird Promillionär?“ oder „Blamieren oder Kassieren“. In jeder Runde kommen fünf Quizkarten vor.
   - **Handyspiele:** Neben Bombe und Imposter sind das Tabu, Geheime Zahl, Wer bin ich?, Montagsmaler, Vier gewinnt, Tic Tac Toe, Mäxchen und Böse Sechs, abwechselnd mit Würfel und Münze. Auch davon kommen sieben in jeder Runde vor, Bombe und Imposter aber nie zusammen.
   - **Geheimauftrag:** Eine Person erledigt fünf Karten lang heimlich eine Aufgabe. Die anderen versuchen, sie zu erraten, dann wird aufgelöst.
4. Mit dem Pfeil neben „Weiter“ lassen sich frühere Karten noch einmal ansehen.
5. Kommt jemand dazu oder geht, oben über „Spieler“ anpassen. Die Runde läuft weiter.
6. Am Ende mit denselben Spielern neu starten. Bereits gespielte Karten kommen erst wieder, wenn ihre Kategorie durchgespielt ist, auch an einem anderen Abend. Der kleine Kreis oben rechts auf der Startseite zeigt, wie viele Karten schon gespielt sind, und setzt sie auf Wunsch zurück, einzeln je Gruppe oder alle.
7. Auf ein anderes Handy wechseln, mitten im Spiel oder nach einer Runde: oben auf das QR-Symbol tippen und den Code scannen. Das andere Handy übernimmt Namen und gespielte Karten und setzt die angefangene Runde fort.

## Lokal starten

Die Seite lädt ihre Karten per `fetch` und braucht deshalb einen lokalen Webserver. Ein Doppelklick auf `index.html` genügt nicht.

```sh
python3 -m http.server 5500
```

Danach http://localhost:5500/ öffnen. Der Port passt zur Chrome-Konfiguration in `.vscode/launch.json`. Installieren oder bauen muss man nichts. Bootstrap liegt als Kopie in `vendor/`.

## Aufbau

| Pfad | Inhalt |
| --- | --- |
| `index.html`, `js/index.js` | Startseite: Spielerzahl, Spielort und Spiel wählen, Karten vorab laden |
| `html/player.html`, `js/player.js` | Namen eingeben und prüfen |
| `html/game.html`, `js/game.js` | Karten anzeigen und Runde steuern |
| `js/playerlist.js` | Dialog „Spieler ändern“ während des Spiels |
| `js/cards.js` | Kartendateien laden und merken |
| `js/deck.js` | Runde zusammenstellen: Karten ziehen und mischen |
| `js/games.js` | Einzeln wählbare Spiele und ihr Rundenaufbau |
| `js/minigames.js` | Bombe, Imposter und die Liste aller Spielarten mit eigenem Ablauf |
| `js/phonegames.js` | Tabu, Geheime Zahl, Wer bin ich?, Geheimauftrag und Falsche Antwort |
| `js/drawing.js` | Zeichenfläche für Montagsmaler |
| `js/dice.js` | Mäxchen und Böse Sechs mit Würfel und Münze |
| `js/wheel.js`, `js/blocks.js`, `js/shellgame.js`, `js/wordroll.js` | Glücksrad, Würfelblock, Hütchenspiel und Wortwürfel |
| `js/boardgames.js` | Vier gewinnt und Tic Tac Toe |
| `js/duckrace.js`, `js/beertap.js`, `js/crocodile.js` | Entenrennen, Bier zapfen und Krokodil |
| `js/svg.js` | Zeichnungen für diese Spiele |
| `js/throwing.js` | Aussehen und Bewegung von Würfel und Münze |
| `js/quiz.js` | Ablauf und Regeln der Quizspiele |
| `js/promillionaer.js` | Ablauf und Regeln von „Wer wird Promillionär?“ |
| `js/timer.js`, `js/sound.js` | Countdown, Stoppuhr und Töne |
| `js/wakelock.js` | Bildschirm während des Spiels anlassen |
| `js/session.js` | Merkt sich dauerhaft im Browser, was gespielt wurde und wer bei welchem Spiel dran war, und bis zum Schließen des Tabs die Einstellungen der Startseite und die Namen |
| `js/handover.js`, `js/transfer.js` | QR-Code und Link zum Weiterspielen auf einem anderen Handy, Aufbau des Codes darin |
| `js/emphasis.js` | Was in Kartentexten fett steht und welcher Teil ein Titel ist |
| `js/view.js` | Bausteine für die Anzeige von Texten und Knöpfen |
| `vendor/bootstrap/` | Bootstrap 5.3.0, unverändert übernommen |
| `vendor/qrcode/` | qrcode-generator 2.0.4 (MIT), unverändert übernommen |
| `vendor/quizify/` | Lizenz (MIT) der Fragensammlung Quizify, aus der viele Fragen für „Wer wird Promillionär?“ und einige Schätzfragen stammen |
| `activities/*.json` | Alle Karten, nach Art getrennt |
| `manifest.webmanifest` | Angaben für den Home-Bildschirm: Name, Symbol, Startseite und Umfang der App |
| `css/style.css`, `img/` | Eigenes Styling, Logo, Schriftzug und Icon für den iPhone-Home-Bildschirm |
| `tests/*.test.js` | Automatische Tests für Karten, Rundenaufbau und den Code zum Weiterspielen |
| `tests/browser/`, `playwright.config.js` | Browser-Tests: spielen Seccolo von der Startseite bis zum Rundenende durch |
| `tests/zufall.js` | Macht den Zufall in allen Tests wiederholbar |
| `eslint.config.js` | Regeln für ESLint |
| `package.json`, `package-lock.json` | Befehle für die Tests und die Entwicklungspakete Playwright und ESLint. Das Spiel selbst braucht keine Pakete |

## Tests

```sh
npm test
```

Prüft Karten und Spiellogik und braucht nur Node.js, keine weiteren Pakete.

```sh
npm ci              # einmalig: Entwicklungspakete installieren
npm run lint
```

Sucht mit ESLint nach Tippfehlern, vergessenen Variablen und Namen, die per `innerHTML` in die Seite kämen.

```sh
npx playwright install --only-shell chromium        # einmalig: Browser dafür laden
npm run test:browser
```

Spielt ganze Runden, jedes einzelne Spiel, das Zurückblättern, „Spieler ändern“, den Wechsel auf ein anderes Handy und den Spielfortschritt im Browser durch. Jeder Fehler in der Browser-Konsole lässt den Test scheitern. Ein neues Spiel in `js/games.js` ist von selbst dabei.

Karten und Namen werden in allen Tests bei jedem Lauf anders ausgelost. In der Ausgabe steht dafür eine Zahl, bei `npm test` für jede Testdatei eine eigene. Damit lässt sich ein Fehlschlag nachstellen: `SECCOLO_SEED=123 npm test` oder `SECCOLO_SEED=123 npm run test:browser`.

GitHub führt alle drei Prüfungen bei jedem Pull Request sowie auf `dev` und `main` aus. Nach jedem Release wartet der Ablauf „Live-Seite“, bis alle Dateien der neuen Version online sind, und spielt dort die ersten Karten. Er lässt sich unter „Actions“ auch von Hand starten.

## Veröffentlichen

GitHub Pages veröffentlicht `main` automatisch. Jeder Merge nach `main` ist also kurz darauf live. Neue Funktionen kommen deshalb zuerst nach `dev`. Ein Release ist ein Pull Request von `dev` nach `main`, gemergt wird er nur, wenn die Tests grün und die Anmerkungen von CodeRabbit bearbeitet sind.

Jeder Release hat eine Version. Was sich geändert hat, steht unter [Releases](https://github.com/thommson92/Seccolo/releases).

## Mehr Dokumentation

- [Architektur](docs/architektur.md): Datenfluss, Aufbau einer Runde, bekannte Einschränkungen
- [Karten schreiben](docs/karten.md): Dateiformat und Anleitung für neue Karten
- [Entscheidungen](docs/entscheidungen.md): Was wann festgelegt wurde und warum
- [CLAUDE.md](CLAUDE.md): Kurzfassung und Regeln für die Arbeit mit Claude
