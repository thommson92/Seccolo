// Prüft, wie js/deck.js eine Runde zusammenstellt. Starten mit: npm test

import test from 'node:test';
import assert from 'node:assert/strict';
import {
    adaptRound, adaptRule, createRound, drawCards, drawGames, drawPlayersFor, fillBlanks, fitsPlayers, hasEasyStart, hasLongCardsInARow, hasSameCategoryWithin,
    hasThreeWordGamesInARow, mergePlayedIds, MINORITY_RULE, PHONE_CATEGORIES, PHONE_COUNT, playersOnCard, QUIZ_CATEGORIES, QUIZ_COUNT,
    rememberGame, rememberPlayers, replacePlaceholders, sharesTheme, shuffle
} from '../js/deck.js';
import { loadAllCards } from './helpers.js';

const REPEATS = 300; // Zufall: jede Eigenschaft muss in vielen Runden gelten
const cards = await loadAllCards();

// Karte, die eine Trinkregel oder einen Geheimauftrag beendet
const isEnd = card => ['drinkRuleFinished', 'geheimauftragEnde'].includes(card.category);

const SETTINGS = [2, 3, 5, 12].flatMap(playerCount =>
    [false, true].map(tableMode => ({ playerCount, tableMode }))
);

// Einmal gemischt und von mehreren Tests geprüft, das spart etwa die Hälfte der Zeit
const manyRounds = SETTINGS.flatMap(settings =>
    Array.from({ length: REPEATS }, () => ({ round: createRound(cards, settings), settings }))
);
const forManyRounds = check => manyRounds.forEach(({ round, settings }) => check(round, settings));

test('eine Runde hat 31 Karten und keine doppelt', () => forManyRounds(round => {
    assert.equal(round.length, 31);
    const ids = round.filter(card => !isEnd(card)).map(card => card.id);
    assert.equal(new Set(ids).size, ids.length);
}));

// Karten, deren Thema in derselben Runde schon vorkam. Das Ende einer Trinkregel gehört zu ihrem Anfang
function findRepeatedThemes(round) {
    const started = round.filter(card => !isEnd(card));
    return started.filter((card, i) => sharesTheme(card, started.slice(0, i))).map(card => card.id);
}

test('Themen und Wörter zählen als gemeinsames Thema', () => {
    const [potter, wizard, word] = [{ themes: ['Harry Potter', 'Film'] }, { themes: ['Harry Potter'] }, { word: 'Film' }];
    assert.ok(sharesTheme(potter, [{}, wizard]));
    assert.ok(sharesTheme(word, [potter]));
    assert.ok(!sharesTheme(word, [wizard]));
    assert.ok(!sharesTheme({}, [{}]));
});

test('jedes Thema kommt pro Runde nur einmal vor, auch nach vielen Runden', () => {
    forManyRounds(round => assert.deepEqual(findRepeatedThemes(round), []));
    for (const settings of SETTINGS) {
        let playedIds = [];
        for (let i = 1; i <= 60; i++) {
            const round = createRound(cards, { ...settings, playedIds });
            assert.deepEqual(findRepeatedThemes(round), [], `Runde ${i}, ${JSON.stringify(settings)}`);
            playedIds = mergePlayedIds(round, playedIds);
        }
    }
});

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
            assert.equal(round.length, 31, `Runde ${i + 1}`);
            playedIds = mergePlayedIds(round, playedIds);
        }
        assert.equal(new Set(playedIds).size, playedIds.length);
    }
});

// Ziel sind 50 Runden ohne doppelte Karte, in jeder Kategorie. Wer eine weitere Kategorie so weit ausbaut, trägt sie hier ein.
// Zu zweit braucht ein Quizspiel dafür bis zu 50 Karten, ein Handyspiel bis zu 30
const ENOUGH_FOR_50_ROUNDS = ['allDrink', 'allPlayerActivity', 'doublePlayerActivity', 'handySkala', 'handyVerboten',
    'quizBuchstaben', 'quizJahr', 'quizSortieren', 'quizStimmts', 'quizWerLuegt', 'schaetzfrage',
    'single', 'singlePlayerActivity', 'tableActivity', 'tripplePlayerActivity', 'vote'];

test('50 Runden lang wiederholt sich in den ausgebauten Kategorien keine Karte', () => {
    for (const settings of SETTINGS.filter(({ playerCount }) => playerCount <= 3)) {
        let playedIds = [];
        let recentGames = [];
        for (let i = 1; i <= 50; i++) {
            const round = createRound(cards, { ...settings, playedIds, recentGames });
            for (const card of round) recentGames = rememberGame(card, recentGames);
            const repeated = round.filter(card => ENOUGH_FOR_50_ROUNDS.includes(card.category) && playedIds.includes(card.id));
            assert.deepEqual(repeated.map(card => card.id), [], `Runde ${i}, ${JSON.stringify(settings)}`);
            playedIds = mergePlayedIds(round, playedIds);
        }
    }
});

test('Abstimmungen haben zu zweit eine eigene Regel', () => {
    const text = `Abstimmung! Hund oder Katze? ${MINORITY_RULE}`;
    assert.equal(adaptRule(text, 3), text);
    assert.ok(!adaptRule(text, 2).includes('Minderheit'));
});

// Fehlt eine Kategorie in categoryCounts(), erscheinen ihre Karten nie
test('„Wer wird Promillionär?“ kommt auch dann nur einmal vor, wenn Kartendateien fehlen', () => {
    const available = cards.filter(card => !['quizJahr', 'quizSortieren', 'quizWerLuegt'].includes(card.category));
    for (let i = 0; i < REPEATS; i++) {
        const games = drawGames(QUIZ_CATEGORIES, available, QUIZ_COUNT, { once: ['quizPromillionaer'] });
        assert.equal(games.length, QUIZ_COUNT);
        assert.ok(games.filter(category => category === 'quizPromillionaer').length <= 1, games.join());
    }
    const onlyPromillionaire = cards.filter(card => !QUIZ_CATEGORIES.includes(card.category) || card.category === 'quizPromillionaer');
    assert.equal(countCategory(createRound(onlyPromillionaire, { playerCount: 3 }), 'quizPromillionaer'), 1);
    // Ohne die Begrenzung, also beim einzelnen Quizspiel, wechseln sich alle gleichmäßig ab
    const single = drawGames(QUIZ_CATEGORIES, cards, 20);
    assert.ok(single.every((category, i) => i < 7 || category === single[i - 7]), single.join());
    assert.deepEqual(drawGames(['quizPromillionaer'], cards, 3, { once: ['quizPromillionaer'] }), ['quizPromillionaer']);
});

test('Handyspiele wiederholen sich nicht in der nächsten Runde, Quizspiele so selten wie möglich', () => {
    for (const settings of SETTINGS) {
        for (let i = 0; i < 20; i++) {
            let recentGames = [];
            let last = [];
            const evening = new Set();
            for (let roundNumber = 1; roundNumber <= 6; roundNumber++) {
                const round = createRound(cards, { ...settings, recentGames });
                for (const card of round) recentGames = rememberGame(card, recentGames);
                const repeated = games => games.filter(category => last.includes(category) && countCategory(round, category) > 0);
                const info = `Runde ${roundNumber}, ${JSON.stringify(settings)}`;
                // Zu zweit gibt es weniger Spiele, dort lassen sich einzelne Wiederholungen nicht vermeiden
                assert.ok(repeated(PHONE_CATEGORIES).length <= (settings.playerCount === 2 ? 3 : 1), `${info}: ${repeated(PHONE_CATEGORIES)}`);
                if (settings.playerCount > 2) assert.ok(repeated(QUIZ_CATEGORIES).length <= 3, `${info}: ${repeated(QUIZ_CATEGORIES)}`);
                last = categories(round);
                if (roundNumber <= 3) last.forEach(category => evening.add(category));
            }
            if (settings.playerCount > 2) assert.ok(PHONE_CATEGORIES.every(category => evening.has(category)), [...evening].join());
        }
    }
});

test('zwei Quizspiele folgen nie aufeinander und zwei Handyspiele höchstens einmal', () => forManyRounds(round => {
    const kinds = categories(round).filter(category => [...QUIZ_CATEGORIES, ...PHONE_CATEGORIES].includes(category))
        .map(category => (QUIZ_CATEGORIES.includes(category) ? 'quiz' : 'phone'));
    const inARow = kind => kinds.filter((other, i) => i > 0 && other === kind && kinds[i - 1] === kind).length;
    assert.equal(inARow('quiz'), 0, kinds.join());
    assert.ok(inARow('phone') <= 1, kinds.join());
}));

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

const categories = cards => cards.map(card => card.category);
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
            assert.deepEqual(findRepeatedThemes(adapted), []);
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

// Lauter verschiedene Quizspiele und Handyspiele
function assertGames(round) {
    for (const [games, count] of [[QUIZ_CATEGORIES, QUIZ_COUNT], [PHONE_CATEGORIES, PHONE_COUNT]]) {
        const categories = round.map(card => card.category).filter(category => games.includes(category));
        assert.equal(categories.length, count);
        assert.equal(new Set(categories).size, count, categories.join());
    }
    assert.ok(countCategory(round, 'bombe') + countCategory(round, 'imposter') <= 1, 'Bombe und Imposter in einer Runde');
    const stakes = ['quizPromillionaer', 'quizZocken'].filter(category => categories(round).includes(category));
    assert.ok(stakes.length <= 1, 'Promillionär und Zocken in einer Runde');
    assert.ok(countCategory(round, 'quizPromillionaer') <= 1, 'zweimal Promillionär in einer Runde');
}

test('jede Runde enthält die vorgesehene Anzahl je Kategorie', () => forManyRounds((round, { playerCount, tableMode }) => {
    const pair = playerCount === 2;
    const expected = {
        allDrink: 2,
        single: pair && tableMode ? 0 : 1,
        vote: 1,
        doublePlayerActivity: 2,
        tripplePlayerActivity: pair ? 0 : 1,
        schaetzfrage: pair ? 2 : 1,
        allPlayerActivity: 2,
        aufdieEins: 1,
        sprichwort: 1,
        categories: 1,
        tableActivity: tableMode ? 2 : 1
    };
    for (const [category, count] of Object.entries(expected)) assert.equal(countCategory(round, category), count, category);
    assert.equal(countCategory(round, 'koffer') + countCategory(round, 'singlePlayerSatzbildung'), 1);
    assert.ok(countCategory(round, 'falscheAntwort') <= 1);
    assert.equal(countCategory(round, 'singlePlayerActivity') + countCategory(round, 'falscheAntwort'), tableMode && !pair ? 1 : 2);
    assert.equal(countCategory(round, 'drinkRules') + countCategory(round, 'geheimauftrag'), 1);
    assertGames(round);
}));

test('eine Runde beginnt leicht, hat Abstand zwischen gleichen Kategorien und kurze Karten zwischen langen Spielen', () => forManyRounds(round => {
    assert.ok(hasEasyStart(round), round[0].category);
    assert.equal(hasSameCategoryWithin(round, 3), false);
    assert.equal(hasThreeWordGamesInARow(round), false);
    assert.equal(hasLongCardsInARow(round), false);
}));

// Lost alle Karten einer Runde aus wie js/game.js. Gibt die Auslosungen und den neuen Verlauf zurück
function playRound(round, players, history) {
    const mentions = new Map(players.map(player => [player, 0]));
    const draws = round.map((card, i) => {
        const drawn = drawPlayersFor(round.slice(i), players, mentions, history);
        drawn.forEach(player => mentions.set(player, mentions.get(player) + 1));
        history = rememberPlayers(card, drawn, history);
        return { card, drawn };
    });
    return { draws, history, counts: [...mentions.values()] };
}

const createPlayers = count => Array.from({ length: count }, (_, i) => `P${i}`);

test('jede Person wird in einer Runde mindestens einmal genannt und alle fast gleich oft', () => {
    for (let playerCount = 2; playerCount <= 12; playerCount++) {
        for (const tableMode of [false, true]) {
            let history = {};
            for (let i = 0; i < 3; i++) {
                const round = createRound(cards, { playerCount, tableMode });
                const result = playRound(round, createPlayers(playerCount), history);
                history = result.history;
                for (const { card, drawn } of result.draws) {
                    assert.equal(new Set(drawn).size, isEnd(card) ? 0 : playersOnCard(card, playerCount));
                }
                const { counts } = result;
                assert.ok(Math.min(...counts) >= 1, `${playerCount} Spieler: ${counts}`);
                assert.ok(Math.max(...counts) - Math.min(...counts) <= 1, `${playerCount} Spieler: ${counts}`);
            }
        }
    }
});

test('in aufeinanderfolgenden Runden treffen Quiz- und Handyspiele fast immer andere Personen', () => {
    let games = 0;
    let repeated = 0;
    for (let i = 0; i < 10; i++) {
        let history = {};
        const lastDrawn = {};
        for (let roundNumber = 0; roundNumber < 4; roundNumber++) {
            const result = playRound(createRound(cards, { playerCount: 8 }), createPlayers(8), history);
            history = result.history;
            for (const { card: { category }, drawn } of result.draws) {
                if (![...QUIZ_CATEGORIES, ...PHONE_CATEGORIES].includes(category) || drawn.length === 0) continue;
                if (lastDrawn[category]) {
                    games++;
                    if (drawn.some(player => lastDrawn[category].includes(player))) repeated++;
                }
                lastDrawn[category] = drawn;
            }
        }
    }
    // Ohne den Verlauf wären es etwa 37 %
    assert.ok(repeated / games < 0.1, `${repeated} von ${games}`);
});

test('bei Spielen für zwei wechselt, wer an erster Stelle steht, auch wenn immer beide mitspielen', () => {
    const card = cards.find(({ category }) => category === 'handyVerboten');
    const mentions = new Map([['A', 0], ['B', 0]]);
    let history = {};
    const starters = [];
    for (let i = 0; i < 6; i++) {
        const drawn = drawPlayersFor([card], ['A', 'B'], mentions, history);
        history = rememberPlayers(card, drawn, history);
        starters.push(drawn[0]);
    }
    assert.ok(starters.every((starter, i) => i === 0 || starter !== starters[i - 1]), starters.join());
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

test('ab 3 Spielern kommt eine Dreieraufgabe in die laufende Runde', () =>
    forManyChanges(2, 3, ({ round, nextIndex, adapted }) => {
        const upcoming = round.slice(nextIndex);
        assert.equal(countCategory(adapted, 'tripplePlayerActivity'), Math.min(1, countCategory(upcoming, 'schaetzfrage')));
    }));

test('sinkt die Zahl auf 2, darf Zocken ein zweites Mal vorkommen, Promillionär nicht', () => {
    const adapt = category => {
        const available = cards.filter(card => [category, 'quizWerLuegt'].includes(card.category));
        const round = [category, 'quizWerLuegt'].map(wanted => available.find(card => card.category === wanted));
        return adaptRound(round, 0, available, { playerCount: 2 }).map(card => card.category);
    };
    assert.deepEqual(adapt('quizZocken'), ['quizZocken', 'quizZocken']);
    assert.equal(adapt('quizPromillionaer').filter(category => category === 'quizPromillionaer').length, 1);
});

test('sinkt die Zahl auf 2, kommen keine Spiele mehr, die eine dritte Person brauchen', () =>
    forManyChanges(3, 2, ({ nextIndex, adapted }) => {
        const upcoming = adapted.slice(nextIndex);
        assert.ok(upcoming.every(card => fitsPlayers(card, 2)));
        for (const category of ['imposter', 'handyMaexchen', 'quizWerLuegt', 'quizBlamieren']) {
            assert.equal(countCategory(upcoming, category), 0);
        }
    }));

test('ohne Wechsel zwischen 2 und 3 Spielern bleibt die Runde unverändert', () =>
    forManyChanges(4, 5, ({ round, adapted }) => assert.deepEqual(adapted, round)));

test('auch in gemischten Runden wechselt Böse Sechs zwischen Würfel und Münze', () => {
    let playedIds = [];
    const shown = [];
    for (let i = 0; i < 40; i++) {
        for (const card of createRound(cards, { playerCount: 4, playedIds })) {
            if (card.category === 'handyBoeseSechs') shown.push(Boolean(card.coin));
            playedIds = mergePlayedIds([card], playedIds);
        }
    }
    assert.ok(shown.length > 5);
    assert.ok(shown.every((coin, i) => i === 0 || coin !== shown[i - 1]));
});
