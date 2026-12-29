// Merkt sich im Browser, was schon gespielt wurde, wer dabei dran war und was auf der Startseite eingestellt ist.
// Das gilt, bis der Tab geschlossen wird. Die Listen beginnen mit den neuesten Einträgen.

function createStored(key, emptyValue) {
    return {
        load: () => JSON.parse(sessionStorage.getItem(key)) ?? emptyValue,
        save: value => sessionStorage.setItem(key, JSON.stringify(value))
    };
}

// IDs der gespielten Karten
export const playedIds = createStored('playedIds', []);

// Wer bei welcher Kategorie zuletzt ausgelost wurde, siehe rememberPlayers() in js/deck.js
export const playerHistory = createStored('playerHistory', {});

// Inhalte, die schon in einer Textlücke wie "{kategorie}" standen
export const usedOptions = createStored('usedOptions', []);

// Einstellungen der Startseite: { players: '4', mode: 'tisch', game: 'imposter', count: '5' }, vor dem ersten „Weiter“ null
export const settings = createStored('settings', null);
