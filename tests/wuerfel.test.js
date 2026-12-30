// Prüft den Würfel, die Regeln von Mäxchen und das Zocken mit der Münze aus js/dice.js. Starten mit: npm test

import test from 'node:test';
import assert from 'node:assert/strict';
import { CLAIMS, coinLoss, coinPot, higherClaims, isLie, rollDie, toClaim } from '../js/dice.js';

test('der Würfel ist fair und merkt sich den letzten Wurf nicht', () => {
    const count = 120000;
    const faces = Array(7).fill(0);
    let repeats = 0;
    let previous = null;
    for (let i = 0; i < count; i++) {
        const roll = rollDie();
        faces[roll]++;
        if (roll === previous) repeats++;
        previous = roll;
    }
    // Erwartet ist jeweils ein Sechstel. 5 Prozent Abweichung kommen bei so vielen Würfen praktisch nie vor
    const expected = count / 6;
    for (const amount of [...faces.slice(1), repeats]) assert.ok(Math.abs(amount - expected) < expected * 0.05, `${amount} statt ${expected}`);
});

test('jeder Wurf mit zwei Würfeln ist ein gültiger Wert, die höhere Zahl vorn', () => {
    const rolls = new Set();
    for (let first = 1; first <= 6; first++) {
        for (let second = 1; second <= 6; second++) rolls.add(toClaim(first, second));
    }
    assert.deepEqual([...rolls].sort(), [...CLAIMS].sort());
    assert.equal(toClaim(1, 2), 21);
    assert.equal(toClaim(4, 6), 64);
});

test('Päsche schlagen normale Würfe und Mäxchen schlägt alles', () => {
    assert.deepEqual(higherClaims(null), CLAIMS);
    assert.equal(higherClaims(65)[0], 11);
    assert.deepEqual(higherClaims(66), [21]);
    assert.deepEqual(higherClaims(21), []);
});

test('gelogen ist nur eine Ansage über dem Wurf', () => {
    assert.equal(isLie(54, 54), false);
    assert.equal(isLie(54, 61), true);
    assert.equal(isLie(11, 65), false);
    assert.equal(isLie(66, 21), true);
    assert.equal(isLie(21, 21), false);
});

test('beim Zocken mit der Münze verdoppelt jeder Treffer, ein falscher Tipp kostet das Gesammelte', () => {
    assert.deepEqual([1, 2, 3].map(coinPot), [2, 4, 8]);
    assert.deepEqual([0, 1, 2].map(coinLoss), [2, 2, 4]);
});
