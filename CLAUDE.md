# Seccolo: Kontext für Claude

Deutschsprachiges Trinkspiel für den Browser, Vorbild ist Picolo. Gespielt wird in einer Gruppe mit einem einzigen Handy, eine Person ist Spielleiter. Live unter https://thommson92.github.io/Seccolo/.

Reines HTML, CSS und JavaScript (ES-Module) mit Bootstrap 5.3 und einem QR-Code-Generator als Kopie in `vendor/`. Kein Backend, kein Build, keine Pakete im Spiel. Nur die Prüfungen brauchen Playwright und ESLint als Entwicklungspakete. Automatisch getestet werden Karten, Spiellogik und der Ablauf im Browser, nicht das Aussehen.

## Vor der Arbeit lesen

- Spiellogik ändern: [docs/architektur.md](docs/architektur.md)
- Karten hinzufügen oder ändern: [docs/karten.md](docs/karten.md)
- Grundsätzliches ändern: [docs/entscheidungen.md](docs/entscheidungen.md)

## Regeln

- **`main` ist live, entwickelt wird auf `dev`.** GitHub Pages veröffentlicht jeden Merge nach `main` sofort. Feature-Branches von `dev` abzweigen und per Pull Request nach `dev` mergen. Nach `main` kommt nur `dev`, als Release per Pull Request und erst, wenn Thomson ihn freigibt.
- **Merge-Commit statt Squash oder Rebase,** sonst laufen `dev` und `main` auseinander. `dev` nach dem Release nicht löschen.
- **Gemergt wird nur bei grüner CI,** nach `dev` wie nach `main`. Der Check `test` muss am letzten Commit des Pull Requests erfolgreich sein. Wartend, abgebrochen oder fehlend zählt nicht als grün. Das gilt auch, wenn Thomson dem Merge schon zugestimmt hat: dann warten und danach mergen.
- **Review von CodeRabbit nur beim Release,** also beim Pull Request von `dev` nach `main`. Es startet nicht von selbst und ist kostenlos nur etwa einmal pro Stunde möglich. Dort `@coderabbitai review` allein in eine Zeile kommentieren. Jede Anmerkung vor dem Release prüfen: umsetzen (über einen Pull Request nach `dev`) oder im Pull Request begründen, warum nicht. Kommt kein Review zustande, Thomson fragen.
- **Jeder Release bekommt eine Version.** Nach dem Merge nach `main` gibt es dafür ein GitHub-Release mit Tag, zum Beispiel `v1.1.0`, und einer kurzen deutschen Liste der Neuerungen. Fehlt Claude das Recht dazu, bekommt Thomson einen fertig ausgefüllten Link auf `releases/new`. Erste Zahl: grundlegender Umbau. Zweite Zahl: neue Spiele, Funktionen oder Karten. Dritte Zahl: nur Korrekturen. Die Version steht auch im Titel des Pull Requests.
- **Spielernamen nie per `innerHTML` einfügen.** Sie kommen aus der URL, ein präparierter Link könnte sonst fremden Code ausführen. `textContent` oder die Bausteine in `js/view.js` verwenden.
- **Das Repo ist öffentlich.** Keine Zugangsdaten und keine privaten Angaben committen.
- **Neue Spielarten zuerst mit Thomson planen,** dann bauen.
- **Sprache:** Oberfläche, Karten, Kommentare und Dokumentation sind deutsch.
- **Karten-IDs nicht ändern oder doppelt vergeben.** Neue Karten ans Ende der Datei.
- **Dokumentation im selben Pull Request anpassen,** wenn sich Ablauf, Kartenformat, Struktur oder eine Entscheidung ändert.

## Starten und prüfen

```sh
npm test                      # Karten und Rundenaufbau prüfen, ohne Installation
npm ci && npm run lint        # Code mit ESLint prüfen
npm run test:browser          # Ablauf im Browser prüfen, Einrichtung siehe README.md
python3 -m http.server 5500   # Seite lokal starten
```

Vor einem Pull Request müssen `npm test`, `npm run lint` und `npm run test:browser` grün sein. Schlägt ein Test nur manchmal fehl, ihn mit der Zahl `SECCOLO_SEED` aus der Ausgabe nachstellen und die Ursache beheben, nicht einfach neu starten. Die Browser-Tests in `tests/browser/` spielen ganze Runden, jedes einzelne Spiel, Zurückblättern, „Spieler ändern“, das Weitergeben an ein anderes Handy und den Spielfortschritt durch, und die Browser-Konsole muss dabei frei von Fehlern bleiben. Ein neuer Ablauf oder Knopf bekommt dort einen Test.

Was die Tests nicht sehen, von Hand prüfen: das Aussehen der geänderten Stellen auf Handygröße (http://localhost:5500/) sowie Ton, Vibration und den Scan des QR-Codes auf einem echten Handy.

Nach einem Release muss der Ablauf „Live-Seite“ (`.github/workflows/smoke.yml`) grün sein. Schlägt er fehl, Thomson sofort Bescheid geben.

Karten laden gehört nach `js/cards.js`, Ziehen und Mischen nach `js/deck.js` (mit Test in `tests/runde.test.js`), einzeln wählbare Spiele nach `js/games.js` (mit Test in `tests/spiele.test.js`), Anzeige und Ablauf nach `js/game.js`, Spielarten mit eigenem Ablauf in die Liste in `js/minigames.js`, ihr Ablauf nach `js/phonegames.js`, `js/drawing.js`, `js/dice.js`, `js/wheel.js`, `js/blocks.js`, `js/shellgame.js`, `js/wordroll.js`, `js/duckrace.js`, `js/beertap.js`, `js/crocodile.js` oder `js/boardgames.js` (die letzten acht mit Test in `tests/animationsspiele.test.js`), Zeichnungen als SVG nach `js/svg.js`, Fettschrift und Titel in Kartentexten nach `js/emphasis.js` (mit Test in `tests/schrift.test.js`), Aussehen und Bewegung von Würfel und Münze nach `js/throwing.js`, Quizspiele nach `js/quiz.js` (mit Test in `tests/quiz.test.js`), „Wer wird Promillionär?“ nach `js/promillionaer.js` (mit Test in `tests/promillionaer.test.js`), das Zählen gespielter Karten nach `js/progress.js` (mit Test in `tests/progress.test.js`), seine Anzeige nach `js/progresspage.js`, der Dialog „Spieler ändern“ nach `js/playerlist.js`, was über eine Runde hinaus gemerkt wird nach `js/session.js`, das Weitergeben an ein anderes Handy nach `js/handover.js`, der Aufbau des Codes dafür nach `js/transfer.js` (mit Test in `tests/transfer.test.js`).
