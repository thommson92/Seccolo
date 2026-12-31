// Prüft die animierten Handyspiele, soweit das ohne Browser geht. Starten mit: npm test

import test from 'node:test';
import assert from 'node:assert/strict';
import { describeBeers, describeLevel, deviation, LINE_LEVEL, OVERFLOW_LEVEL, rankBeers } from '../js/beertap.js';
import { createBoard, findRow, FOUR, landingCell, TIC_TAC_TOE } from '../js/boardgames.js';
import { describeBlocks, drawSips, SIP_WEIGHTS } from '../js/blocks.js';
import { seatNeighbours } from '../js/crocodile.js';
import { createRace, describeBet, DUCKS, INCIDENTS, READING_TIME } from '../js/duckrace.js';
import { createSwaps, ROUNDS, swapTimes } from '../js/shellgame.js';
import { BLANK, describeField, FIELDS, neighboursOf } from '../js/wheel.js';
import { WAYS } from '../js/wordroll.js';

const PLAYERS = ['Anna', 'Ben', 'Clara', 'David'];

test('Würfelblock: 0 bis 6 Schlücke, im Schnitt zwischen 2 und 3', () => {
    const count = 100000;
    const amounts = Array(7).fill(0);
    for (let i = 0; i < count; i++) amounts[drawSips()]++;
    const weightSum = SIP_WEIGHTS.reduce((sum, weight) => sum + weight, 0);
    SIP_WEIGHTS.forEach((weight, sips) => assert.ok(Math.abs(amounts[sips] / count - weight / weightSum) < 0.01, `${sips}: ${amounts[sips]}`));
    const average = SIP_WEIGHTS.reduce((sum, weight, sips) => sum + weight * sips, 0) / weightSum;
    assert.ok(average > 2 && average < 3, `${average}`);
});

test('Würfelblock: Bei 0 ist es Glück oder Pech, sonst zählt die Zahl', () => {
    assert.match(describeBlocks('Anna', 'trinkt', 0), /^Glück gehabt/);
    assert.match(describeBlocks('Anna', 'verteilt', 0), /^Pech gehabt/);
    assert.equal(describeBlocks('Anna', 'verteilt', 1), 'Anna verteilt 1 Schluck.');
    assert.equal(describeBlocks('Anna', 'trinkt', 6), 'Anna trinkt 6 Schlücke.');
});

test('Glücksrad: Jedes Feld hat einen Text, auch zu zweit und doppelt', () => {
    for (const { id } of [...FIELDS, BLANK]) {
        for (const factor of [1, 2]) assert.ok(describeField(id, 'Anna', PLAYERS, factor).length > 10, id);
        assert.doesNotMatch(describeField(id, 'Anna', ['Anna', 'Ben']), /undefined/);
    }
    assert.equal(describeField('verteile', 'Anna', PLAYERS, 2), 'Anna verteilt 6 Schlücke.');
});

test('Glücksrad: Die Nachbarn stimmen auch am Anfang und Ende der Sitzreihe', () => {
    assert.deepEqual(neighboursOf('Anna', PLAYERS), ['David', 'Ben']);
    assert.deepEqual(neighboursOf('David', PLAYERS), ['Clara', 'Anna']);
    assert.deepEqual(neighboursOf('Ben', ['Anna', 'Ben']), ['Anna']);
});

test('Hütchenspiel: nie zweimal derselbe Tausch, der Ball ist immer gleich oft dabei und landet überall', () => {
    for (const { swaps: count } of ROUNDS.flat()) {
        const ends = [0, 0, 0];
        for (let i = 0; i < 3000; i++) {
            const start = i % 3;
            const swaps = createSwaps(count, start);
            assert.equal(swaps.length, count);
            assert.ok(swaps.every((pair, k) => k === 0 || pair !== swaps[k - 1]));
            let ball = start;
            let moves = 0;
            for (const [a, b] of swaps) {
                if (ball !== a && ball !== b) continue;
                ball = ball === a ? b : a;
                moves++;
            }
            assert.equal(moves, Math.round(count * 2 / 3));
            ends[ball]++;
        }
        // Sonst könnte man raten, ohne hinzusehen
        for (const amount of ends) assert.ok(amount > 800 && amount < 1200, ends.join());
    }
});

test('Hütchenspiel: wird in jeder Runde und von Runde zu Runde schneller', () => {
    ROUNDS.flat().forEach((round, i, levels) => {
        const times = swapTimes(round);
        assert.equal(times[0], round.slowest);
        assert.equal(times.at(-1), round.fastest);
        assert.ok(times.every((time, k) => k === 0 || time < times[k - 1]));
        if (i === 0) return;
        assert.ok(round.swaps > levels[i - 1].swaps && round.slowest < levels[i - 1].slowest && round.fastest < levels[i - 1].fastest);
    });
});

test('Wortwürfel: keine doppelten Einträge', () => assert.equal(new Set(WAYS).size, WAYS.length));

test('Entenrennen: Jede Ente gewinnt etwa gleich oft, und es dauert weder zu kurz noch zu lang', () => {
    const count = 2000;
    const wins = DUCKS.map(() => 0);
    let total = 0;
    for (let i = 0; i < count; i++) {
        const race = createRace();
        let seconds = 0;
        while (race.winner() === -1) {
            race.step(0.05);
            seconds += 0.05;
            assert.ok(seconds < 60, 'Das Rennen nimmt kein Ende');
        }
        wins[race.winner()]++;
        total += seconds;
    }
    for (const amount of wins) assert.ok(amount / count > 0.2 && amount / count < 0.3, wins.join());
    assert.ok(total / count > 24 && total / count < 34, `im Schnitt ${total / count} Sekunden`);
});

test('Entenrennen: In einem Rennen passiert nichts doppelt, und jeder Satz passt zu jeder Ente', () => {
    const race = createRace();
    const seen = [];
    let shown = Infinity; // So lange steht der letzte Satz schon da
    while (race.winner() === -1) {
        const news = race.step(0.05);
        shown += 0.05;
        if (!news) continue;
        assert.ok(shown >= READING_TIME, `nur ${shown} Sekunden zu lesen`);
        shown = 0;
        seen.push(news.incident);
    }
    assert.ok(shown >= READING_TIME, `der letzte Satz steht nur ${shown} Sekunden`);
    assert.ok(seen.length >= 3 && new Set(seen).size === seen.length);
    for (const { tell } of INCIDENTS) {
        for (const duck of DUCKS) assert.match(tell(duck), new RegExp(`^${duck.name} (?!.*undefined).+[.!…]$`));
    }
    const sip = INCIDENTS.find(({ sign }) => sign === '🍺');
    assert.deepEqual([DUCKS[0], DUCKS[1]].map(sip.tell), ['Erna nippt kurz an ihrem Getränk.', 'Horst nippt kurz an seinem Getränk.']);
});

test('Entenrennen: Wer richtig setzt, verteilt, alle anderen trinken', () => {
    assert.equal(describeBet({ player: 'Anna', duck: 0, stake: 3 }, 0), 'Anna (Erna) verteilt 3 Schlücke');
    assert.equal(describeBet({ player: 'Ben', duck: 1, stake: 1 }, 0), 'Ben (Horst) trinkt 1 Schluck');
});

test('Bier zapfen: Der Abstand zum Strich entscheidet, Überlaufen ist am schlechtesten', () => {
    assert.equal(deviation(LINE_LEVEL), 0);
    assert.ok(deviation(OVERFLOW_LEVEL) > deviation(0));
    assert.deepEqual([0.8, 0.74, 0.86, OVERFLOW_LEVEL].map(describeLevel), ['perfekt', '6 % zu wenig', '6 % zu viel', 'übergelaufen']);
    const beers = levels => levels.map((level, i) => ({ player: PLAYERS[i], level }));
    assert.equal(describeBeers(beers([0.8, 0.7, OVERFLOW_LEVEL])), 'Clara trinkt 3 Schlücke, Anna verteilt 2 Schlücke.');
    assert.equal(describeBeers(beers([0.7, 0.9, 0.8])), 'Anna und Ben trinken je 3 Schlücke, Clara verteilt 2 Schlücke.');
    assert.equal(describeBeers(beers([0.7, 0.9])), 'Gleichstand! Beide trinken 1 Schluck.');
});

test('Bier zapfen: Wer gleich weit danebenliegt, teilt sich den Platz', () => {
    const places = levels => rankBeers(levels.map((level, i) => ({ player: PLAYERS[i], level }))).map(({ player, place }) => `${player} ${place}`);
    assert.deepEqual(places([OVERFLOW_LEVEL, 0.8, 0.7]), ['Ben 1', 'Clara 2', 'Anna 3']);
    assert.deepEqual(places([0.7, 0.9, 0.8]), ['Clara 1', 'Anna 2', 'Ben 2']);
    assert.deepEqual(places([0.79, 0.5, 0.81]), ['Anna 1', 'Clara 1', 'Ben 3']);
});

test('Krokodil: höchstens drei, die nebeneinander sitzen', () => {
    assert.deepEqual(seatNeighbours('David', PLAYERS), ['David', 'Anna', 'Ben']);
    assert.deepEqual(seatNeighbours('Ben', ['Anna', 'Ben']), ['Ben', 'Anna']);
});

// Baut ein Brett aus einem Bild: x ist die erste Person, o die zweite, ein Punkt ein freies Feld
const readBoard = rows => [...rows.join('')].map(sign => ({ x: 0, o: 1, '.': null })[sign]);

test('Vier gewinnt: Steine fallen auf den untersten freien Platz, volle Spalten sind gesperrt', () => {
    const board = createBoard(FOUR);
    for (const row of [5, 4, 3, 2, 1, 0]) {
        const cell = landingCell(board, 3, FOUR);
        assert.equal(cell, row * 7 + 3);
        board[cell] = row % 2;
    }
    assert.equal(landingCell(board, 3, FOUR), null);
    assert.equal(landingCell(board, 2, FOUR), 37);
});

test('Tic Tac Toe: Belegte Felder sind gesperrt', () => {
    const board = readBoard(['x..', '...', '...']);
    assert.equal(landingCell(board, 0, TIC_TAC_TOE), null);
    assert.equal(landingCell(board, 4, TIC_TAC_TOE), 4);
});

test('Vier gewinnt: Reihen in jede Richtung zählen, egal welcher Stein zuletzt kam', () => {
    const boards = {
        waagerecht: ['.......', '.......', '.......', '.......', '.......', '...xxxx'],
        senkrecht: ['x......', 'x......', 'x......', 'x......', 'o......', 'o......'],
        steigend: ['.......', '.......', '...x...', '..xo...', '.xoo...', 'xooo...'],
        fallend: ['...x...', '....x..', '.....x.', '......x', '.......', '.......']
    };
    for (const [name, rows] of Object.entries(boards)) {
        const board = readBoard(rows);
        const stones = board.flatMap((stone, cell) => (stone === 0 ? [cell] : []));
        for (const cell of stones) assert.deepEqual(findRow(board, cell, FOUR)?.sort((a, b) => a - b), stones, name);
    }
});

test('Vier gewinnt: Drei Steine, Lücken und der Rand ergeben keine Reihe', () => {
    for (const rows of [
        ['.......', '.......', '.......', '.......', '.......', 'xxx.xxx'],
        ['.......', '.......', '.......', '.......', 'xx.....', '.....xx'], // Läuft nicht in die nächste Reihe weiter
        ['.......', '.......', '.......', '.......', '.......', 'xxxoxxx']
    ]) {
        const board = readBoard(rows);
        board.forEach((stone, cell) => stone === 0 && assert.equal(findRow(board, cell, FOUR), null, rows.join()));
    }
});

test('Tic Tac Toe: Alle acht Reihen gewinnen, ein volles Brett ohne Reihe nicht', () => {
    for (const line of [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]]) {
        const board = createBoard(TIC_TAC_TOE);
        for (const cell of line) board[cell] = 1;
        for (const cell of line) assert.deepEqual(findRow(board, cell, TIC_TAC_TOE)?.sort(), line);
    }
    const draw = readBoard(['xox', 'xoo', 'oxx']);
    draw.forEach((_, cell) => assert.equal(findRow(draw, cell, TIC_TAC_TOE), null));
});
