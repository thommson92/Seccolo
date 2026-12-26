// Prüft, wie js/deck.js eine Runde zusammenstellt. Starten mit: npm test

import test from 'node:test';
import assert from 'node:assert/strict';
import {
    adaptRound, createRound, drawCards, fillBlanks, hasEasyStart, hasLongCardsInARow, hasSameCategoryWithin,
    hasThreeWordGamesInARow, mergePlayedIds, PHONE_CATEGORIES, pickPlayers, playersOnCard, QUIZ_CATEGORIES,
    replacePlaceholders, shuffle
} from '../js/deck.js';
import { loadAllCards } from './helpers.js';

const REPEATS = 300; // Zufall: jede Eigenschaft muss in vielen Runden gelten
const cards = await loadAllCards();

// Karte, die eine Trinkregel oder einen Geheimauftrag beendet
const isEnd = card => ['drinkRuleFinished', 'geheimauftragEnde'].includes(card.category);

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
    const ids = round.filter(card => !isEnd(card)).map(card => card.id);
    assert.equal(new Set(ids).size, ids.length);
}));

test('alle Karten passen zu Spielerzahl und Spielort', () => forManyRounds((round, { playerCount, tableMode }) => {
    for (const card of round) {
        assert.ok(card.playersNeeded <= playerCount, card.id);
        assert.ok((card.minPlayers || 0) <= playerCount, card.id);
        if (tableMode) assert.ok(!card.needsSpace, card.id);
    }
}));

test('Trinkregel oder Geheimauftrag beginnen nie die Runde und enden nach 5 Positionen', () => forManyRounds(round => {
    const start = round.findIndex(card => ['drinkRules', 'geheimauftrag'].includes(card.category));
    const end = round.findIndex(isEnd);
    assert.ok(start >= 1);
    assert.equal(end - start, 5);
    assert.equal(round[end].id, round[start].id);
    assert.equal(round[end].category, round[start].category === 'drinkRules' ? 'drinkRuleFinished' : 'geheimauftragEnde');
    if (round[start].text) assert.equal(round[end].text[0], round[start].text[1]);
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
            const ids = adapted.filter(card => !isEnd(card)).map(card => card.id);
            assert.equal(new Set(ids).size, ids.length);
            for (const category of ['drinkRules', 'drinkRuleFinished', 'geheimauftrag', 'geheimauftragEnde']) {
                const position = cards => cards.findIndex(card => card.category === category);
                assert.equal(position(adapted), position(round));
            }
            assertGames(adapted);
            assert.equal(hasLongCardsInARow(adapted), false);
            // Kurz vor Schluss kann es unvermeidbar sein, dass sich eine Kategorie wiederholt
            if (nextIndex <= 10) assert.equal(hasSameCategoryWithin(adapted, 1), false);
        }));
}

// Vier verschiedene Quizspiele und vier verschiedene Handyspiele
function assertGames(round) {
    for (const games of [QUIZ_CATEGORIES, PHONE_CATEGORIES]) {
        const categories = round.map(card => card.category).filter(category => games.includes(category));
        assert.equal(categories.length, 4);
        assert.equal(new Set(categories).size, 4);
    }
}

test('jede Runde enthält die vorgesehene Anzahl je Kategorie', () => forManyRounds((round, { playerCount, tableMode }) => {
    const pair = playerCount === 2;
    const expected = {
        allDrink: 1,
        single: (pair ? 2 : 1) - (tableMode ? 1 : 0),
        vote: pair ? 0 : 1,
        doublePlayerActivity: pair ? 2 : 1,
        tripplePlayerActivity: pair ? 0 : 1,
        allPlayerActivity: 1,
        aufdieEins: 1,
        tableActivity: tableMode ? 2 : 0
    };
    for (const [category, count] of Object.entries(expected)) assert.equal(countCategory(round, category), count, category);
    const wordGames = ['koffer', 'singlePlayerSatzbildung', 'sprichwort', 'categories'].filter(category => countCategory(round, category));
    assert.equal(wordGames.length, 2);
    assert.ok(countCategory(round, 'falscheAntwort') <= 1);
    assert.equal(countCategory(round, 'singlePlayerActivity') + countCategory(round, 'falscheAntwort'), tableMode ? 1 : 2);
    assert.equal(countCategory(round, 'drinkRules') + countCategory(round, 'geheimauftrag'), 1);
    assertGames(round);
}));

test('eine Runde beginnt leicht, hat Abstand zwischen gleichen Kategorien und kurze Karten zwischen langen Spielen', () => forManyRounds(round => {
    assert.ok(hasEasyStart(round), round[0].category);
    assert.equal(hasSameCategoryWithin(round, 3), false);
    assert.equal(hasThreeWordGamesInARow(round), false);
    assert.equal(hasLongCardsInARow(round), false);
}));

test('jede Person wird in einer Runde mindestens einmal genannt und alle fast gleich oft', () => {
    for (let playerCount = 2; playerCount <= 12; playerCount++) {
        const players = Array.from({ length: playerCount }, (_, i) => `P${i}`);
        for (const tableMode of [false, true]) {
            for (let i = 0; i < REPEATS; i++) {
                const mentions = new Map(players.map(player => [player, 0]));
                for (const card of createRound(cards, { playerCount, tableMode })) {
                    const count = isEnd(card) ? 0 : playersOnCard(card, playerCount);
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
    }));

test('sinkt die Zahl auf 2, kommen keine Spiele mehr, die eine dritte Person brauchen', () =>
    forManyChanges(3, 2, ({ nextIndex, adapted }) => {
        const upcoming = adapted.slice(nextIndex);
        for (const category of ['vote', 'imposter', 'handyMaexchen', 'quizWerLuegt', 'quizBlamieren']) {
            assert.equal(countCategory(upcoming, category), 0);
        }
    }));

test('ohne Wechsel zwischen 2 und 3 Spielern bleibt die Runde unverändert', () =>
    forManyChanges(4, 5, ({ round, adapted }) => assert.deepEqual(adapted, round)));
