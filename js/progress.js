// Zählt, wie viele Karten jedes Spiels schon gespielt wurden, und setzt den Stand einzelner Gruppen zurück.
// Greift nicht auf die Seite zu und ist deshalb testbar.

import { cardsOf, optionsOf } from './deck.js';
import { GAME_GROUPS } from './games.js';

// Karten, die es nur in gemischten Runden gibt und die deshalb in js/games.js fehlen
const OTHER_GROUP = {
    label: 'Sonstige Karten',
    games: [
        { label: 'Trinkregeln', categories: ['drinkRules'] },
        { label: 'Geheimaufträge', categories: ['geheimauftrag'] },
        { label: 'Einfache Trinkkarten', categories: ['single'] }
    ]
};

// Bombe und Kategorien nutzen dieselben Karten und zählen deshalb gemeinsam
const SHARED = { category: 'categories', label: 'Kategorien und Bombe', skipped: 'bombe' };

const MIN_CARDS = 3; // Mit weniger Karten gibt es keinen Fortschritt zu zeigen

// Eine Karte mit wechselnden Einträgen, zum Beispiel „Falsche Antwort“, zählt so viel wie ihre Einträge
function countGame(category, cards, playedIds, usedOptions) {
    const gameCards = cardsOf(category, cards);
    const [entries, done] = gameCards.some(card => card.itemsShown)
        ? [gameCards.flatMap(card => card.items), usedOptions]
        : [gameCards.map(card => card.id), playedIds];
    const doneSet = new Set(done);
    return { played: entries.filter(entry => doneSet.has(entry)).length, count: entries.length };
}

const sum = parts => ({
    played: parts.reduce((total, part) => total + part.played, 0),
    count: parts.reduce((total, part) => total + part.count, 0)
});

// Ergibt { played, count, groups: [{ label, played, count, categories, games: [{ label, played, count }] }] }.
// Die gemischten Spiele fehlen, weil ihre Karten schon bei den einzelnen zählen, und Spiele mit nur einer
// oder zwei Karten, zum Beispiel Mäxchen, weil es dort keinen Fortschritt gibt.
export function countProgress(cards, { playedIds, usedOptions }) {
    const groups = [...GAME_GROUPS, OTHER_GROUP].map(({ label, games }) => {
        const single = games.filter(({ categories }) => categories.length === 1 && categories[0] !== SHARED.skipped);
        const counted = single.map(game => ({
            label: game.categories[0] === SHARED.category ? SHARED.label : game.label,
            ...countGame(game.categories[0], cards, playedIds, usedOptions)
        })).filter(game => game.count >= MIN_CARDS);
        return { label, categories: single.map(game => game.categories[0]), games: counted, ...sum(counted) };
    });
    return { groups, ...sum(groups) };
}

// Entfernt alles, was zu diesen Kategorien gemerkt ist, und lässt den übrigen Stand unverändert
export function forgetCategories(categories, cards, { playedIds, usedOptions, playerHistory, recentGames }) {
    const isForgotten = card => categories.includes(card.category);
    const forgotten = cards.filter(isForgotten);
    // „Tiere“ zum Beispiel steht auch auf einer Karte einer anderen Gruppe und bleibt dann gemerkt
    const stillUsed = new Set(cards.filter(card => !isForgotten(card)).flatMap(optionsOf));
    const ids = new Set(forgotten.map(card => card.id));
    const options = new Set(forgotten.flatMap(optionsOf).filter(option => !stillUsed.has(option)));
    const historyCategories = categories.includes(SHARED.category) ? [...categories, SHARED.skipped] : categories;
    return {
        playedIds: playedIds.filter(id => !ids.has(id)),
        usedOptions: usedOptions.filter(option => !options.has(option)),
        playerHistory: Object.fromEntries(Object.entries(playerHistory)
            .filter(([key]) => !historyCategories.includes(key.split(':')[0]))),
        recentGames: recentGames.filter(category => !historyCategories.includes(category))
    };
}
