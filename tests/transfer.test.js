// Prüft den Code, mit dem ein anderes Handy weiterspielt. Starten mit: npm test

import test from 'node:test';
import assert from 'node:assert/strict';
import { createRound, mergePlayedIds, rememberPlayers, shuffle } from '../js/deck.js';
import { createCode, readCode } from '../js/transfer.js';
import { loadAllCards } from './helpers.js';

const cards = await loadAllCards();
const players = ['Thomas', 'Jürgen', 'Zoë 🎉', 'A&B=C', '<b>Max</b>', 'Anna-Lena', 'Li', 'X'];
const options = [...new Set(cards.flatMap(card => [card.bombText, ...(card.variants || [])]).filter(Boolean))];

function playRounds(count, names = players) {
    let playedIds = [];
    let playerHistory = {};
    for (let i = 0; i < count; i++) {
        const round = createRound(cards, { playerCount: names.length, playedIds });
        for (const card of round) {
            playedIds = mergePlayedIds([card], playedIds);
            playerHistory = rememberPlayers(card, shuffle(names).slice(0, 2), playerHistory);
        }
    }
    return { players: names, settings: 'mode=tisch', playedIds, usedOptions: options.slice(0, count * 3), playerHistory };
}

test('Spieler, Einstellungen und gespielte Karten kommen vollständig an', () => {
    for (const rounds of [0, 1, 3, 10, 40]) {
        const state = playRounds(rounds);
        const received = readCode(createCode(state, cards), cards);
        assert.deepEqual(received.players, players);
        assert.equal(received.settings, 'mode=tisch');
        assert.deepEqual([...received.progress.playedIds].sort(), [...state.playedIds].sort());
        assert.deepEqual([...received.progress.usedOptions].sort(), [...state.usedOptions].sort());
        assert.deepEqual(received.progress.playedIds.slice(0, 60), state.playedIds.slice(0, 60), 'neueste zuerst');
    }
});

test('wer zuletzt dran war, kommt in der richtigen Reihenfolge an', () => {
    const state = playRounds(3);
    const { playerHistory } = readCode(createCode(state, cards), cards).progress;
    for (const [category, names] of Object.entries(state.playerHistory)) {
        if (!cards.some(card => card.category === category.replace(':first', ''))) continue;
        assert.deepEqual(playerHistory[category], names.slice(0, category.endsWith(':first') ? 2 : 4), category);
    }
});

test('auf dem nächsten Handy kommt keine Karte doppelt', () => {
    const single = id => cards.filter(card => card.category === cards.find(other => other.id === id).category).length === 1;
    for (let i = 0; i < 100; i++) {
        const state = playRounds(4);
        const { playedIds } = readCode(createCode(state, cards), cards).progress;
        const next = createRound(cards, { playerCount: 8, playedIds });
        const repeated = next.filter(card => state.playedIds.includes(card.id) && !single(card.id));
        assert.deepEqual(repeated, []);
    }
});

test('ein unvollständiger oder veränderter Code wird abgelehnt', () => {
    const code = createCode(playRounds(2), cards);
    const swapped = (code[50] === 'A' ? 'B' : 'A');
    for (const broken of ['', 'A', code.slice(0, -10), code.slice(0, 50) + swapped + code.slice(51), `${code}!`]) {
        assert.throws(() => readCode(broken, cards));
    }
    for (const names of [['Allein'], ['Max', 'Max'], ['Max', ' ']]) {
        assert.throws(() => readCode(createCode(playRounds(0, names), cards), cards));
    }
});

test('bei anderen Karten kommen nur Spieler und Einstellungen an', () => {
    const received = readCode(createCode(playRounds(2), cards), cards.slice(1));
    assert.deepEqual(received, { players, settings: 'mode=tisch', progress: null });
});

test('der Code bleibt kurz genug für einen gut lesbaren QR-Code', () => {
    const names = Array.from({ length: 12 }, (_, i) => `Maximilian${i}`);
    for (const rounds of [1, 5, 15, 40]) {
        const { length } = createCode(playRounds(rounds, names), cards);
        assert.ok(length < 1000, `${rounds} Runden: ${length} Zeichen`);
    }
});
