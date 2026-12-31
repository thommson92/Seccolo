// Merkt sich im Browser, was schon gespielt wurde und wer dabei dran war, auch über mehrere Abende.
// Andere Handys und Browser wissen davon nichts, dafür gibt es js/handover.js.
// Nur die Einstellungen der Startseite und die eingetippten Namen gelten bloß, bis der Tab geschlossen wird.
// Die Listen beginnen mit den neuesten Einträgen.

function createStored(key, emptyValue, storage = 'localStorage') {
    return {
        load() {
            try {
                return JSON.parse(window[storage].getItem(key)) ?? emptyValue;
            } catch {
                return emptyValue; // Unlesbar gespeichert, sonst ließe sich nie wieder ein Spiel starten
            }
        },
        save: value => window[storage].setItem(key, JSON.stringify(value)),
        clear: () => window[storage].removeItem(key)
    };
}

// IDs der gespielten Karten
export const playedIds = createStored('playedIds', []);

// Wer bei welcher Kategorie zuletzt ausgelost wurde, siehe rememberPlayers() in js/deck.js
export const playerHistory = createStored('playerHistory', {});

// Quiz- und Handyspiele, die zuletzt dran waren, siehe rememberGame() in js/deck.js
export const recentGames = createStored('recentGames', []);

// Inhalte, die schon in einer Textlücke wie "{kategorie}" standen
export const usedOptions = createStored('usedOptions', []);

// Einstellungen der Startseite: { players: '4', mode: 'tisch', game: 'imposter' }, vor dem ersten „Weiter“ null
export const settings = createStored('settings', null, 'sessionStorage');

// Eingetippte Namen in der Reihenfolge der Felder, leere Felder als ''
export const names = createStored('names', [], 'sessionStorage');

// Rest einer angefangenen Runde von einem anderen Handy, bis js/game.js ihn übernommen hat: { link, round },
// link sind Spieler und Einstellungen, zu denen er gehört
export const startedRound = createStored('startedRound', null, 'sessionStorage');

const mergeLists = (newer, older = []) => [...new Set([...newer, ...older])];

// Übernimmt den Stand eines anderen Handys. Er gilt als neuer als der eigene, der aber erhalten bleibt.
export function mergeProgress(received) {
    playedIds.save(mergeLists(received.playedIds, playedIds.load()));
    usedOptions.save(mergeLists(received.usedOptions, usedOptions.load()));
    recentGames.save(mergeLists(received.recentGames, recentGames.load()));
    const history = { ...playerHistory.load() };
    for (const [key, names] of Object.entries(received.playerHistory)) history[key] = mergeLists(names, history[key]);
    playerHistory.save(history);
}

export function forgetProgress() {
    for (const stored of [playedIds, playerHistory, recentGames, usedOptions]) stored.clear();
}
