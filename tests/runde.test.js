// Prüft, wie js/deck.js eine Runde zusammenstellt. Starten mit: npm test

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.join(__dirname, '..');
const REPEATS = 300; // Zufall: jede Eigenschaft muss in vielen Runden gelten

const context = vm.createContext({
    console,
    fetch: async url => ({ ok: true, json: async () => JSON.parse(fs.readFileSync(url, 'utf8')) })
});
for (const file of ['cards.js', 'deck.js']) {
    vm.runInContext(fs.readFileSync(path.join(ROOT, 'js', file), 'utf8'), context);
}
const { ensureCategoryDistribution, hasSameCategoryInARow, mergePlayedIds, shuffle } = context;
const loading = context.loadCards(path.join(ROOT, 'activities') + path.sep).then(result => result.cards);

const SETTINGS = [2, 3, 5, 12].flatMap(playerCount =>
    [false, true].map(tableMode => ({ playerCount, tableMode }))
);

async function forManyRounds(check) {
    const cards = await loading;
    for (const settings of SETTINGS) {
        for (let i = 0; i < REPEATS; i++) check(ensureCategoryDistribution(cards, settings), settings);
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

test('auch nach 40 Runden in Folge bleibt jede Runde vollständig', async () => {
    const cards = await loading;
    for (const settings of SETTINGS) {
        let playedIds = [];
        for (let i = 0; i < 40; i++) {
            const round = ensureCategoryDistribution(cards, { ...settings, playedIds });
            assert.equal(round.length, 21, `Runde ${i + 1}`);
            playedIds = mergePlayedIds(round, playedIds);
        }
        assert.equal(new Set(playedIds).size, playedIds.length);
    }
});

test('Karten wiederholen sich erst, wenn ihre Kategorie durchgespielt ist, und dann die älteste zuerst', () => {
    const cards = ['a', 'b', 'c', 'd'].map(id => ({ id }));
    const draw = (count, playedIds) => context.drawCards(cards, count, playedIds).map(card => card.id).join();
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
