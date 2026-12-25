# Karten schreiben

Alle Karten liegen als JSON-Listen in `activities/`. Wer eine Karte ergänzt, muss keinen Code ändern.

## Neue Karte in fünf Schritten

1. Passende Datei aus der Tabelle unten wählen.
2. Eine vorhandene Karte dieser Datei kopieren und **ans Ende** der Liste setzen.
3. Text ändern.
4. Die ID hochzählen: Dateiname ohne Endung plus die Nummer der letzten Karte plus eins, zum Beispiel `koffer25` nach `koffer24`. Nicht die Karten zählen, denn gelöschte Karten hinterlassen Lücken (`allDrink15` und `sprichwort55` fehlen).
5. `npm test` ausführen. Die Prüfung meldet zum Beispiel fehlende Angaben, doppelte IDs oder Texte und zu wenige Spieler für die `X` im Text. Ungeprüft würde eine Datei mit ungültigem JSON beim Laden komplett übersprungen.

## Felder

```json
{
    "text": ["X packt den Koffer. Wer scheitert, trinkt 2 Schlücke."],
    "playersNeeded": 1,
    "multiStep": false,
    "category": "koffer",
    "endAfterRows": 0,
    "id": "koffer25"
}
```

| Feld | Bedeutung |
| --- | --- |
| `text` | Liste mit einem oder zwei Texten. Der zweite ist die Auflösung oder das Ende einer Trinkregel |
| `playersNeeded` | Wie viele Spieler ausgelost werden. Mindestens so viele wie `X` in einem Text |
| `multiStep` | `true`, wenn der zweite Text beim nächsten Klick folgen soll |
| `category` | Bestimmt, wie oft die Karte in einer Runde vorkommt. Genau wie in der Tabelle schreiben |
| `endAfterRows` | Wird zurzeit nicht ausgewertet. Wert der Nachbarkarten übernehmen |
| `needsSpace` | Optional. `true`, wenn man aufstehen oder sich viel bewegen muss. Die Karte entfällt dann am Tisch |
| `minPlayers` | Optional. Die Karte kommt erst ab dieser Spielerzahl vor |
| `bombText` | Optional, nur in `categories.json`. Kurzer Name der Kategorie, macht die Karte auch als Bombe spielbar |
| `duoText` | Optional, nur in `vote.json`. Kurze Entweder-oder-Frage, die in der Lücke `{fragen}` vorkommen kann |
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
| `activitiesAll.json` | `allPlayerActivity` | Aktivitäten für die ganze Runde | 37 |
| `activitiesDouble.json` | `doublePlayerActivity` | Aufgaben und Schätzfragen für zwei | 52 |
| `activitiesTripple.json` | `tripplePlayerActivity` | Aufgaben und Schätzfragen für drei | 44 |
| `activitySingle.json` | `singlePlayerActivity` | Aufgaben für eine Person | 49 |
| `allDrink.json` | `allDrink` | „Alle, die …, trinken“ | 88 |
| `aufDieEins.json` | `aufdieEins` | „Was setzt du auf die 1?“ | 38 |
| `categories.json` | `categories` | Reihum Begriffe zu einer Kategorie nennen, 49 davon auch als Bombe | 112 |
| `drinkRules.json` | `drinkRules` | Trinkregeln, die einige Karten lang gelten | 23 |
| `imposter.json` | `imposter` | Geheime Wörter mit Thema | 85 |
| `kettenBildung.json` | `kettenBildung` | Wortketten, **wird zurzeit nicht geladen** | 1 |
| `koffer.json` | `koffer` | Varianten von „Ich packe meinen Koffer“ | 25 |
| `satzbildung.json` | `singlePlayerSatzbildung` | Satz aus drei Wörtern bilden | 32 |
| `single.json` | `single` | Trinkkarten für eine Person | 31 |
| `sprichwort.json` | `sprichwort` | Sprichwort ergänzen, mit Auflösung | 77 |
| `tischkarten.json` | `tableActivity` | Aktivitäten, nur im Tischmodus | 28 |
| `vote.json` | `vote` | Abstimmungen | 64 |

Stand 25.12.2026: 786 Einträge, davon 785 geladen. 21 Karten haben `needsSpace`.

## Besonderheiten

- **Kurzform:** In `activitySingle.json`, `allDrink.json` und `categories.json` genügen `text` und `id`, in `vote.json` zusätzlich `multiStep`. Den Rest ergänzt `prepareArray()` in `js/cards.js`.
- **Imposter-Wörter** haben keinen `text`, sondern nur `word`, `topic` und `id`. Das Thema bekommt auch der Imposter zu sehen, es darf das Wort also nicht verraten.
- **Bomben-Kategorien** brauchen genug Begriffe für bis zu 45 Sekunden.
- **Trinkregeln** haben immer zwei Texte und trotzdem `multiStep: false`. Der zweite Text erscheint automatisch einige Karten später. Er darf kein `X` enthalten, weil dafür neu ausgelost würde.
- **Neue Datei oder Kategorie:** Den Dateinamen in `CARD_FILES` in `js/cards.js` ergänzen und die Kategorie mit ihrem Anteil in `ensureCategoryDistribution()` in `js/deck.js`. Fehlt eins von beiden, erscheinen die Karten nie. Eine vergessene Datei meldet `npm test`, einen fehlenden Anteil nicht.
