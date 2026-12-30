// Prüft Glücksrad, Würfelblock, Hütchenspiel und Wortwürfel. Starten mit: npm test

import test from 'node:test';
import assert from 'node:assert/strict';
import { describeBlocks, drawSips, SIP_WEIGHTS } from '../js/blocks.js';
import { createSwaps, DIFFICULTY, swapTimes } from '../js/shellgame.js';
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
    const ends = [0, 0, 0];
    for (let i = 0; i < 3000; i++) {
        const start = i % 3;
        const swaps = createSwaps(DIFFICULTY.swaps, start);
        assert.equal(swaps.length, DIFFICULTY.swaps);
        assert.ok(swaps.every((pair, k) => k === 0 || pair !== swaps[k - 1]));
        let ball = start;
        let moves = 0;
        for (const [a, b] of swaps) {
            if (ball !== a && ball !== b) continue;
            ball = ball === a ? b : a;
            moves++;
        }
        assert.equal(moves, 6);
        ends[ball]++;
    }
    // Sonst könnte man raten, ohne hinzusehen
    for (const amount of ends) assert.ok(amount > 800 && amount < 1200, ends.join());
});

test('Hütchenspiel: wird immer schneller', () => {
    const times = swapTimes(DIFFICULTY);
    assert.equal(times[0], DIFFICULTY.slowest);
    assert.equal(times.at(-1), DIFFICULTY.fastest);
    assert.ok(times.every((time, i) => i === 0 || time < times[i - 1]));
});

test('Wortwürfel: keine doppelten Einträge', () => assert.equal(new Set(WAYS).size, WAYS.length));
