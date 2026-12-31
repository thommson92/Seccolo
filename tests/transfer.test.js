// Prüft den Code, mit dem ein anderes Handy weiterspielt. Starten mit: npm test

import test from 'node:test';
import assert from 'node:assert/strict';
import { createRound, mergePlayedIds, rememberGame, rememberPlayers, shuffle } from '../js/deck.js';
import { createCode, readCode } from '../js/transfer.js';
import { loadAllCards } from './helpers.js';

const cards = await loadAllCards();
const players = ['Thomas', 'Jürgen', 'Zoë 🎉', 'A&B=C', '<b>Max</b>', 'Anna-Lena', 'Li', 'X'];
const options = [...new Set(cards.flatMap(card => [card.bombText, ...(card.variants || [])]).filter(Boolean))];

function playRounds(count, names = players) {
    let playedIds = [];
    let playerHistory = {};
    let recentGames = [];
    for (let i = 0; i < count; i++) {
        const round = createRound(cards, { playerCount: names.length, playedIds, recentGames });
        for (const card of round) {
            playedIds = mergePlayedIds([card], playedIds);
            playerHistory = rememberPlayers(card, shuffle(names).slice(0, 2), playerHistory);
            recentGames = rememberGame(card, recentGames);
        }
    }
    return { players: names, settings: 'mode=tisch', playedIds, usedOptions: options.slice(0, count * 3), playerHistory, recentGames };
}

test('Spieler, Einstellungen und gespielte Karten kommen vollständig an', () => {
    for (const rounds of [0, 1, 3, 10, 40]) {
        const state = playRounds(rounds);
        const received = readCode(createCode(state, cards), cards);
        assert.deepEqual(received.players, players);
        assert.equal(received.settings, 'mode=tisch');
        assert.deepEqual([...received.progress.playedIds].sort(), [...state.playedIds].sort());
        assert.deepEqual([...received.progress.usedOptions].sort(), [...state.usedOptions].sort());
        assert.deepEqual(received.progress.playedIds.slice(0, 31), state.playedIds.slice(0, 31), 'neueste zuerst');
        assert.deepEqual(received.progress.recentGames, state.recentGames);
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
    // Bei Spielen mit nur einer oder zwei Karten sind bald alle gespielt
    const hasFewCards = ({ category }) => cards.filter(card => card.category === category).length <= 2;
    for (let i = 0; i < 100; i++) {
        const state = playRounds(4);
        const { playedIds } = readCode(createCode(state, cards), cards).progress;
        const next = createRound(cards, { playerCount: 8, playedIds });
        const repeated = next.filter(card => state.playedIds.includes(card.id) && !hasFewCards(card));
        assert.deepEqual(repeated, []);
    }
});

test('eine angefangene Runde geht auf dem anderen Handy genau so weiter', () => {
    for (let i = 0; i < 200; i++) {
        const state = playRounds(1);
        const cardsLeft = createRound(cards, { playerCount: 8 }).slice(i % 31);
        const round = {
            cards: cardsLeft,
            mentions: [3, 4, 3, 5, 3, 3, 4, 3],
            rulePlayers: ['Li'],
            missionPlayers: i % 2 ? ['Thomas'] : null,
            nextPlayers: i % 3 ? ['X', 'Jürgen'] : []
        };
        const received = readCode(createCode({ ...state, round }, cards), cards).progress.round;
        assert.deepEqual(received, { ...round, mentions: [0, 1, 0, 2, 0, 0, 1, 0] });
    }
});

test('wer die Runde verlassen hat, bleibt in der laufenden Trinkregel stehen', () => {
    const round = {
        cards: [], mentions: players.map(() => 0), rulePlayers: ['Gegangen', 'Li'], missionPlayers: ['Auch weg'], nextPlayers: null
    };
    const received = readCode(createCode({ ...playRounds(1), round }, cards), cards).progress.round;
    assert.deepEqual(received, round);
});

test('ohne angefangene Runde beginnt eine neue', () => {
    assert.equal(readCode(createCode(playRounds(1), cards), cards).progress.round, null);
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
        const { length } = createCode({ ...playRounds(rounds, names), round: {
            cards: createRound(cards, { playerCount: 12 }), mentions: names.map(() => 1), rulePlayers: names, missionPlayers: null, nextPlayers: null
        } }, cards);
        // Mit der Adresse der Seite passen bis zu 1290 Zeichen in einen QR-Code der Version 21.
        // Je fünf neue Karten wird der Code nach vielen Runden ein Zeichen länger
        assert.ok(length < 1280, `${rounds} Runden: ${length} Zeichen`);
    }
});
