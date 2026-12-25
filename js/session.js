// Merkt sich im Browser, was schon gespielt wurde. Das gilt, bis der Tab geschlossen wird.
// Beide Listen beginnen mit den neuesten Einträgen.

function createStoredList(key) {
    return {
        load: () => JSON.parse(sessionStorage.getItem(key) || '[]'),
        save: entries => sessionStorage.setItem(key, JSON.stringify(entries))
    };
}

// IDs der gespielten Karten
export const playedIds = createStoredList('playedIds');

// Inhalte, die schon in einer Textlücke wie "{kategorie}" standen
export const usedOptions = createStoredList('usedOptions');
