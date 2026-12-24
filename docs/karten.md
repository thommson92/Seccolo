# Karten schreiben

Alle Karten liegen als JSON-Listen in `activities/`. Wer eine Karte ergänzt, muss keinen Code ändern.

## Neue Karte in fünf Schritten

1. Passende Datei aus der Tabelle unten wählen.
2. Eine vorhandene Karte dieser Datei kopieren und **ans Ende** der Liste setzen.
3. Text ändern.
4. Die ID hochzählen: Dateiname ohne Endung plus nächste Nummer, zum Beispiel `koffer15` nach `koffer14`.
5. Prüfen, ob die Datei gültiges JSON ist. Eine fehlerhafte Datei wird beim Laden komplett übersprungen, sichtbar nur als Meldung in der Browser-Konsole.

```sh
python3 -m json.tool activities/koffer.json > /dev/null && echo OK
```

## Felder

```json
{
    "text": ["X packt den Koffer. Wer scheitert, trinkt 2 Schlücke."],
    "playersNeeded": 1,
    "multiStep": false,
    "category": "koffer",
    "endAfterRows": 0,
    "id": "koffer15"
}
```

| Feld | Bedeutung |
| --- | --- |
| `text` | Liste mit einem oder zwei Texten. Der zweite ist die Auflösung oder das Ende einer Trinkregel |
| `playersNeeded` | Wie viele Spieler ausgelost werden. Mindestens so viele wie `X` in einem Text |
| `multiStep` | `true`, wenn der zweite Text beim nächsten Klick folgen soll |
| `category` | Bestimmt, wie oft die Karte in einer Runde vorkommt. Genau wie in der Tabelle schreiben |
| `endAfterRows` | Wird zurzeit nicht ausgewertet. Wert der Nachbarkarten übernehmen |
| `id` | Eindeutig über alle Dateien. Verhindert Wiederholungen in Folgerunden |

## Platzhalter X

Jedes große `X` wird durch einen Spielernamen ersetzt, das erste durch den ersten ausgelosten Spieler, das zweite durch den zweiten. Zwei `X` sind also immer zwei verschiedene Personen. Soll dieselbe Person noch einmal gemeint sein, den Satz mit „du“ oder „diese Person“ formulieren.

Ein großes `X` in einem normalen Wort wie „Xylophon“ würde ebenfalls ersetzt und ist deshalb zu vermeiden.

## Dateien und Kategorien

| Datei | Kategorie | Inhalt | Karten |
| --- | --- | --- | --- |
| `activitiesAll.json` | `allPlayerActivity` | Aktivitäten für die ganze Runde | 26 |
| `activitiesDouble.json` | `doublePlayerActivity` | Aufgaben für zwei | 22 |
| `activitiesTripple.json` | `tripplePlayerActivity` | Aufgaben für drei | 10 |
| `activitySingle.json` | `singlePlayerActivity` | Aufgaben für eine Person | 34 |
| `allDrink.json` | `allDrink` | „Alle, die …, trinken“ | 76 |
| `aufDieEins.json` | `aufdieEins` | „Was setzt du auf die 1?“ | 21 |
| `categories.json` | `categories` | Reihum Begriffe zu einer Kategorie nennen | 104 |
| `drinkRules.json` | `drinkRules` | Trinkregeln, die einige Karten lang gelten | 12 |
| `kettenBildung.json` | `kettenBildung` | Wortketten, **wird zurzeit nicht geladen** | 1 |
| `koffer.json` | `koffer` | Varianten von „Ich packe meinen Koffer“ | 15 |
| `satzbildung.json` | `singlePlayerSatzbildung` | Satz aus drei Wörtern bilden | 12 |
| `single.json` | `single` | Trinkkarten für eine Person | 16 |
| `sprichwort.json` | `sprichwort` | Sprichwort ergänzen, mit Auflösung | 62 |
| `vote.json` | `vote` | Abstimmungen | 44 |

Stand 24.12.2026: 455 Karten, davon 454 geladen.

## Besonderheiten

- **Kurzform:** In `activitySingle.json`, `allDrink.json` und `categories.json` genügen `text` und `id`, in `vote.json` zusätzlich `multiStep`. Den Rest ergänzt `prepareArray()` in `js/index.js`.
- **Trinkregeln** haben immer zwei Texte und trotzdem `multiStep: false`. Der zweite Text erscheint automatisch einige Karten später. Er darf kein `X` enthalten, weil dafür neu ausgelost würde.
- **Neue Datei oder Kategorie:** Den Dateinamen in `ladeJSONDateien()` in `js/index.js` ergänzen und die Kategorie mit ihrem Anteil in `ensureCategoryDistribution()` in `js/game.js`. Fehlt eins von beiden, erscheinen die Karten nie.

## Hilfsskripte

Beide Skripte in `python/` enthalten feste Pfade zu einem bestimmten Rechner, die vor dem Ausführen angepasst werden müssen.

- `addKeyValueToJSON.py` nummeriert die IDs **aller** Karten nach ihrer Position neu und überschreibt die Dateien. Trotz des Namens fügt es nur IDs hinzu.
- `editJSON.py` ergänzt in einer Datei bei jeder Karte dasselbe Feld und speichert das Ergebnis als neue Datei.
