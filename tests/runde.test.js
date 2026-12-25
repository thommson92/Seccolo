// Prüft, wie js/deck.js eine Runde zusammenstellt. Starten mit: npm test

import test from 'node:test';
import assert from 'node:assert/strict';
import {
    adaptRound, createRound, drawCards, fillBlanks, hasSameCategoryInARow, mergePlayedIds, replacePlaceholders, shuffle
} from '../js/deck.js';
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

test('keine Kategorie kommt zweimal direkt hintereinander', () => forManyRounds(round => {
    assert.equal(hasSameCategoryInARow(round), false);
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
            // Kurz vor Schluss kann es unvermeidbar sein, dass sich eine Kategorie wiederholt
            if (nextIndex <= 10) assert.equal(hasSameCategoryInARow(adapted), false);
        }));
}

test('Aufgaben für zwei und drei kommen je zweimal vor, dafür weniger Trinkkarten', () => forManyRounds((round, { playerCount, tableMode }) => {
    assert.equal(countCategory(round, 'doublePlayerActivity'), 2);
    assert.equal(countCategory(round, 'tripplePlayerActivity'), playerCount === 2 ? 0 : 2);
    const drinkCards = countCategory(round, 'allDrink') + countCategory(round, 'single');
    assert.equal(drinkCards, (tableMode ? 3 : 4) - (playerCount === 2 ? 0 : 2));
}));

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

test('ab 3 Spielern kommen Imposter und Dreieraufgaben in die laufende Runde', () =>
    forManyChanges(2, 3, ({ round, nextIndex, adapted }) => {
        const upcoming = round.slice(nextIndex);
        assert.equal(countCategory(adapted, 'imposter'), Math.min(1, countCategory(upcoming, 'sprichwort')));
        assert.equal(countCategory(adapted, 'tripplePlayerActivity'), Math.min(1, countCategory(upcoming, 'allDrink')) + Math.min(1, countCategory(upcoming, 'single')));
    }));

test('ohne Wechsel zwischen 2 und 3 Spielern bleibt die Runde unverändert', () =>
    forManyChanges(4, 5, ({ round, adapted }) => assert.deepEqual(adapted, round)));
