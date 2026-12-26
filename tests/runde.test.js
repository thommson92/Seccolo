// Prüft, wie js/deck.js eine Runde zusammenstellt. Starten mit: npm test

import test from 'node:test';
import assert from 'node:assert/strict';
import {
    adaptRound, createRound, drawCards, fillBlanks, hasEasyStart, hasSameCategoryWithin, hasThreeWordGamesInARow,
    mergePlayedIds, pickPlayers, replacePlaceholders, shuffle
} from '../js/deck.js';
import { isQuiz } from '../js/quiz.js';
import { loadAllCards } from './helpers.js';

const REPEATS = 300; // Zufall: jede Eigenschaft muss in vielen Runden gelten
const cards = await loadAllCards();

const SETTINGS = [2, 3, 5, 12].flatMap(playerCount =>
    [false, true].map(tableMode => ({ playerCount, tableMode }))
);

function forManyRounds(check) {
    for (const settings of SETTINGS) {
        for (let i = 0; i < REPEATS; i++) check(createRound(cards, settings), settings);
    }
}

test('eine Runde hat 21 Karten und keine doppelt', () => forManyRounds(round => {
    assert.equal(round.length, 21);
    const ids = round.filter(card => card.category !== 'drinkRuleFinished').map(card => card.id);
    assert.equal(new Set(ids).size, ids.length);
}));

test('alle Karten passen zu Spielerzahl und Spielort', () => forManyRounds((round, { playerCount, tableMode }) => {
    for (const card of round) {
        assert.ok(card.playersNeeded <= playerCount, card.id);
        assert.ok((card.minPlayers || 0) <= playerCount, card.id);
        if (tableMode) assert.ok(!card.needsSpace, card.id);
    }
}));

test('eine Trinkregel beginnt nie die Runde und wird nach 5 Positionen aufgehoben', () => forManyRounds(round => {
    const start = round.findIndex(card => card.category === 'drinkRules');
    const end = round.findIndex(card => card.category === 'drinkRuleFinished');
    assert.ok(start >= 1);
    assert.equal(end - start, 5);
    assert.equal(round[end].text[0], round[start].text[1]);
}));

test('auch nach 40 Runden in Folge bleibt jede Runde vollständig', () => {
    for (const settings of SETTINGS) {
        let playedIds = [];
        for (let i = 0; i < 40; i++) {
            const round = createRound(cards, { ...settings, playedIds });
            assert.equal(round.length, 21, `Runde ${i + 1}`);
            playedIds = mergePlayedIds(round, playedIds);
        }
        assert.equal(new Set(playedIds).size, playedIds.length);
    }
});

// Fehlt eine Kategorie in categoryCounts(), erscheinen ihre Karten nie
test('jede Kategorie kommt im Spiel vor', () => {
    const played = new Set();
    forManyRounds(round => round.forEach(card => played.add(card.category)));
    const missing = [...new Set(cards.map(card => card.category))].filter(category => !played.has(category));
    assert.deepEqual(missing, []);
});

test('jedes X wird der Reihe nach durch einen Namen ersetzt, auch wenn ein Name ein X enthält', () => {
    assert.equal(replacePlaceholders('X gegen X', ['Xaver', 'Mia']), 'Xaver gegen Mia');
    assert.equal(replacePlaceholders('X gegen X', ['Mia']), 'Mia gegen X');
});

test('Karten wiederholen sich erst, wenn ihre Kategorie durchgespielt ist, und dann die älteste zuerst', () => {
    const cards = ['a', 'b', 'c', 'd'].map(id => ({ id }));
    const draw = (count, playedIds) => drawCards(cards, count, playedIds).map(card => card.id).join();
    assert.equal(draw(1, ['c', 'b', 'a']), 'd');
    assert.equal(draw(2, ['c', 'b', 'a']), 'd,a');
    assert.equal(draw(2, ['d', 'c', 'b', 'a']), 'a,b');
});

test('Mischen ist fair und verändert die Vorlage nicht', () => {
    const names = ['A', 'B', 'C', 'D', 'E'];
    const draws = 50000;
    let sameAgain = 0;
    let previous = null;
    for (let i = 0; i < draws; i++) {
        const [first] = shuffle(names);
        if (first === previous) sameAgain++;
        previous = first;
    }
    assert.deepEqual(names, ['A', 'B', 'C', 'D', 'E']);
    // Bei 5 Spielern ist jeder fünfte Zug zufällig dieselbe Person
    assert.ok(Math.abs(sameAgain / draws - 0.2) < 0.02, `${sameAgain / draws}`);
});

// Passt Runden an jeder Stelle von einer Spielerzahl auf eine andere an
function forManyChanges(from, to, check) {
    for (const tableMode of [false, true]) {
        for (let i = 0; i < REPEATS; i++) {
            const round = createRound(cards, { playerCount: from, tableMode });
            const nextIndex = i % (round.length + 1);
            const adapted = adaptRound(round, nextIndex, cards, { playerCount: to, tableMode });
            check({ round, nextIndex, adapted, tableMode });
        }
    }
}

const countCategory = (cards, category) => cards.filter(card => card.category === category).length;

for (const [from, to] of [[3, 2], [2, 3], [4, 5], [5, 4]]) {
    test(`Wechsel von ${from} auf ${to} Spieler: Runde bleibt vollständig und passend`, () =>
        forManyChanges(from, to, ({ round, nextIndex, adapted, tableMode }) => {
            assert.equal(adapted.length, round.length);
            assert.deepEqual(adapted.slice(0, nextIndex), round.slice(0, nextIndex));
            for (const card of adapted.slice(nextIndex)) {
                assert.ok(Math.max(card.minPlayers || 0, card.playersNeeded) <= to, card.id);
                if (tableMode) assert.ok(!card.needsSpace, card.id);
            }
            const ids = adapted.filter(card => card.category !== 'drinkRuleFinished').map(card => card.id);
            assert.equal(new Set(ids).size, ids.length);
            for (const category of ['drinkRules', 'drinkRuleFinished']) {
                const position = cards => cards.findIndex(card => card.category === category);
                assert.equal(position(adapted), position(round));
            }
            assertFourQuizGames(adapted);
            // Kurz vor Schluss kann es unvermeidbar sein, dass sich eine Kategorie wiederholt
            if (nextIndex <= 10) assert.equal(hasSameCategoryWithin(adapted, 1), false);
        }));
}

// Vier Quizkarten, jede aus einem anderen Quizspiel
function assertFourQuizGames(round) {
    const categories = round.filter(isQuiz).map(card => card.category);
    assert.equal(categories.length, 4);
    assert.equal(new Set(categories).size, 4);
}

test('jede Runde enthält die vorgesehene Anzahl je Kategorie', () => forManyRounds((round, { playerCount, tableMode }) => {
    const pair = playerCount === 2;
    const expected = {
        allDrink: tableMode ? 1 : 2,
        single: pair ? 2 : 1,
        vote: pair ? 0 : 1,
        doublePlayerActivity: pair ? 2 : 1,
        tripplePlayerActivity: pair ? 0 : 1,
        allPlayerActivity: 1,
        categories: 1,
        singlePlayerActivity: tableMode ? 1 : 2,
        tableActivity: tableMode ? 2 : 0,
        sprichwort: 2
    };
    for (const [category, count] of Object.entries(expected)) assert.equal(countCategory(round, category), count, category);
    assert.equal(countCategory(round, 'koffer') + countCategory(round, 'singlePlayerSatzbildung'), 1);
    assert.equal(countCategory(round, 'bombe') + countCategory(round, 'imposter'), 1);
    if (pair) assert.equal(countCategory(round, 'bombe'), 1);
    assertFourQuizGames(round);
}));

test('eine Runde beginnt leicht, hat Abstand zwischen gleichen Kategorien und nie drei Wortspiele in Folge', () => forManyRounds(round => {
    assert.ok(hasEasyStart(round), round[0].category);
    assert.equal(hasSameCategoryWithin(round, 3), false);
    assert.equal(hasThreeWordGamesInARow(round), false);
}));

test('jede Person wird in einer Runde mindestens einmal genannt und alle fast gleich oft', () => {
    for (let playerCount = 2; playerCount <= 12; playerCount++) {
        const players = Array.from({ length: playerCount }, (_, i) => `P${i}`);
        for (const tableMode of [false, true]) {
            for (let i = 0; i < REPEATS; i++) {
                const mentions = new Map(players.map(player => [player, 0]));
                for (const card of createRound(cards, { playerCount, tableMode })) {
                    const count = card.category === 'bombe' ? 1 : card.category === 'drinkRuleFinished' ? 0 : card.playersNeeded;
                    const drawn = pickPlayers(players, count, mentions);
                    assert.equal(new Set(drawn).size, count);
                    drawn.forEach(player => mentions.set(player, mentions.get(player) + 1));
                }
                const counts = [...mentions.values()];
                assert.ok(Math.min(...counts) >= 1, `${playerCount} Spieler: ${counts}`);
                assert.ok(Math.max(...counts) - Math.min(...counts) <= 1, `${playerCount} Spieler: ${counts}`);
            }
        }
    }
});

test('Lücken bekommen erst dann wieder denselben Inhalt, wenn alle dran waren', () => {
    const card = { text: ['X baut eine {variante}.'], variants: ['A', 'B', 'C'] };
    const texts = [];
    let used = [];
    for (let i = 0; i < 6; i++) {
        const filled = fillBlanks(card, [], used);
        texts.push(filled.text);
        used = filled.used;
    }
    assert.equal(new Set(texts.slice(0, 3)).size, 3);
    assert.deepEqual(texts.slice(3), texts.slice(0, 3));
});

test('jede Lücke in den echten Karten wird gefüllt', () => {
    const withBlanks = cards.filter(card => card.text && card.text[0].includes('{'));
    assert.ok(withBlanks.length >= 3);
    for (const card of withBlanks) {
        const { text, used } = fillBlanks(card, cards, []);
        assert.ok(!/[{}]|undefined/.test(text), text);
        assert.equal(used.length, card.text[0].includes('{fragen}') ? 3 : 1);
    }
});

test('ab 3 Spielern kommen Dreieraufgaben und Abstimmungen in die laufende Runde', () =>
    forManyChanges(2, 3, ({ round, nextIndex, adapted }) => {
        const upcoming = round.slice(nextIndex);
        const available = (...categories) => categories.filter(category => countCategory(upcoming, category)).length;
        assert.equal(countCategory(adapted, 'tripplePlayerActivity'), available('single'));
        assert.equal(countCategory(adapted, 'vote'), available('doublePlayerActivity'));
        assert.equal(countCategory(adapted, 'bombe') + countCategory(adapted, 'imposter'), 1);
    }));

test('sinkt die Zahl auf 2, wird Imposter zur Bombe und es kommen keine Abstimmungen mehr', () =>
    forManyChanges(3, 2, ({ nextIndex, adapted }) => {
        const upcoming = adapted.slice(nextIndex);
        assert.equal(countCategory(upcoming, 'vote') + countCategory(upcoming, 'imposter'), 0);
        assert.equal(countCategory(adapted, 'bombe') + countCategory(adapted, 'imposter'), 1);
    }));

test('ohne Wechsel zwischen 2 und 3 Spielern bleibt die Runde unverändert', () =>
    forManyChanges(4, 5, ({ round, adapted }) => assert.deepEqual(adapted, round)));
