// Prüft die Regeln von Mäxchen aus js/dice.js. Starten mit: npm test

import test from 'node:test';
import assert from 'node:assert/strict';
import { CLAIMS, higherClaims, isLie, toClaim } from '../js/dice.js';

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
