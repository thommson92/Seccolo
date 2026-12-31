// Prüft die einzeln wählbaren Spiele aus js/games.js. Starten mit: npm test

import test from 'node:test';
import assert from 'node:assert/strict';
import { fitsPlayers, mergePlayedIds } from '../js/deck.js';
import { adaptGameRound, drawGameCards, GAME_GROUPS, readGame } from '../js/games.js';
import { loadAllCards } from './helpers.js';

const cards = await loadAllCards();
const ALL_GAMES = GAME_GROUPS.flatMap(group => group.games);
const gameFor = id => readGame(new URLSearchParams({ game: id }));

function forManyRounds(check) {
    for (const { id } of ALL_GAMES) {
        const game = gameFor(id);
        for (const playerCount of [game.minPlayers, 3, 12]) {
            for (const tableMode of [false, true]) {
                const settings = { playerCount, tableMode };
                for (let i = 0; i < 20; i++) check(drawGameCards(cards, game, settings), game, settings);
            }
        }
    }
}

test('jedes Spiel hat eine eigene Kennung', () => {
    assert.equal(new Set(ALL_GAMES.map(game => game.id)).size, ALL_GAMES.length);
});

test('der Link bestimmt das Spiel, ohne oder mit unbekanntem Spiel wird gemischt', () => {
    assert.deepEqual(gameFor('imposter').categories, ['imposter']);
    assert.equal(gameFor('gibtsnicht'), null);
    assert.equal(readGame(new URLSearchParams()), null);
});

test('schon mit der kleinsten Spielerzahl ist jeder Nachschub vollständig, alle Karten passen', () => {
    forManyRounds((round, game, { playerCount, tableMode }) => {
        assert.equal(round.length, 20, game.id);
        for (const card of round) {
            assert.ok(game.categories.includes(card.category), `${game.id}: ${card.id}`);
            assert.ok(fitsPlayers(card, playerCount), card.id);
            if (tableMode) assert.ok(!card.needsSpace, card.id);
        }
    });
});

test('Karten wiederholen sich nur, wenn es zu wenige verschiedene gibt', () => forManyRounds((round, game) => {
    const ids = round.map(card => card.id);
    const hasFewCards = card => cards.filter(other => other.category === card.category).length <= 2;
    const repeated = round.filter((card, i) => ids.indexOf(card.id) !== i && !hasFewCards(card));
    assert.deepEqual(repeated.map(card => card.id), [], game.id);
}));

test('beim Nachziehen kommen zuerst neue Karten', () => {
    const settings = { playerCount: 5 };
    const first = drawGameCards(cards, gameFor('imposter'), settings);
    const playedIds = mergePlayedIds(first, []);
    const second = drawGameCards(cards, gameFor('imposter'), { ...settings, playedIds });
    assert.ok(second.every(card => !playedIds.includes(card.id)));
});

test('Böse Sechs wechselt immer zwischen Würfel und Münze, die erste Karte ist Zufall', () => {
    const starts = new Set();
    for (let i = 0; i < 50; i++) {
        const played = [];
        while (played.length < 60) {
            const playedIds = mergePlayedIds([...played].reverse(), []);
            played.push(...drawGameCards(cards, gameFor('boesesechs'), { playerCount: 3, playedIds }));
        }
        starts.add(Boolean(played[0].coin));
        assert.ok(played.every((card, j) => j === 0 || Boolean(card.coin) !== Boolean(played[j - 1].coin)));
    }
    assert.equal(starts.size, 2);
});

test('gemischte Spiele wechseln sich ab', () => forManyRounds((round, game) => {
    if (game.categories.length === 1) return;
    assert.ok(round.every((card, i) => i === 0 || card.category !== round[i - 1].category), game.id);
}));

test('nach einem Wechsel der Spielerzahl passen die kommenden Karten, gespielte bleiben', () => {
    for (const { id } of ALL_GAMES) {
        const game = gameFor(id);
        for (let i = 0; i < 50; i++) {
            const round = drawGameCards(cards, game, { playerCount: 5 });
            const adapted = adaptGameRound(round, 7, cards, game, { playerCount: game.minPlayers });
            assert.equal(adapted.length, 20);
            assert.deepEqual(adapted.slice(0, 7), round.slice(0, 7));
            for (const card of adapted.slice(7)) {
                assert.ok(game.categories.includes(card.category), `${id}: ${card.id}`);
                assert.ok(fitsPlayers(card, game.minPlayers), `${id}: ${card.id}`);
            }
        }
    }
});

test('auch nach 200 Karten am Stück geht jedes Spiel weiter, ohne dieselbe Kategorie zweimal in Folge', () => {
    for (const { id } of ALL_GAMES) {
        const game = gameFor(id);
        const played = [];
        while (played.length < 200) {
            const playedIds = mergePlayedIds([...played].reverse(), []);
            const next = drawGameCards(cards, game, { playerCount: 5, playedIds }, played.at(-1)?.category);
            assert.equal(next.length, 20, id);
            played.push(...next);
        }
        if (game.categories.length === 1) continue;
        assert.ok(played.every((card, i) => i === 0 || card.category !== played[i - 1].category), id);
    }
});
