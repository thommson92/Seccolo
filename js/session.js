// Merkt sich im Browser, was schon gespielt wurde und wer dabei dran war, auch über mehrere Abende.
// Andere Handys und Browser wissen davon nichts, dafür gibt es js/handover.js.
// Die Listen beginnen mit den neuesten Einträgen.

function createStored(key, emptyValue) {
    return {
        load() {
            try {
                return JSON.parse(localStorage.getItem(key)) ?? emptyValue;
            } catch {
                return emptyValue; // Unlesbar gespeichert, sonst ließe sich nie wieder ein Spiel starten
            }
        },
        save: value => localStorage.setItem(key, JSON.stringify(value)),
        clear: () => localStorage.removeItem(key)
    };
}

// IDs der gespielten Karten
export const playedIds = createStored('playedIds', []);

// Wer bei welcher Kategorie zuletzt ausgelost wurde, siehe rememberPlayers() in js/deck.js
export const playerHistory = createStored('playerHistory', {});

// Inhalte, die schon in einer Textlücke wie "{kategorie}" standen
export const usedOptions = createStored('usedOptions', []);

const mergeLists = (newer, older = []) => [...new Set([...newer, ...older])];

// Übernimmt den Stand eines anderen Handys. Er gilt als neuer als der eigene, der aber erhalten bleibt.
export function mergeProgress(received) {
    playedIds.save(mergeLists(received.playedIds, playedIds.load()));
    usedOptions.save(mergeLists(received.usedOptions, usedOptions.load()));
    const history = { ...playerHistory.load() };
    for (const [key, names] of Object.entries(received.playerHistory)) history[key] = mergeLists(names, history[key]);
    playerHistory.save(history);
}

export function forgetProgress() {
    for (const stored of [playedIds, playerHistory, usedOptions]) stored.clear();
}
