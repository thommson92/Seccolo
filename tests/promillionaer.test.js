// Prüft den Ablauf von „Wer wird Promillionär?“ aus js/promillionaer.js. Starten mit: npm test

import test from 'node:test';
import assert from 'node:assert/strict';
import { canStop, describeEnd, playerAt } from '../js/promillionaer.js';

const players = ['Anna', 'Ben', 'Carla', 'David'];
const order = (names, starter) => [1, 2, 3, 4, 5].map(stage => playerAt(names, starter, stage)).join();

test('die Fragen gehen in Sitzreihenfolge herum, egal wer beginnt', () => {
    assert.equal(order(players, 'Anna'), 'Anna,Ben,Carla,David,Anna');
    assert.equal(order(players, 'Carla'), 'Carla,David,Anna,Ben,Carla');
    assert.equal(order(['Anna', 'Ben'], 'Ben'), 'Ben,Anna,Ben,Anna,Ben');
});

test('aufhören darf man erst ab Stufe 3', () => {
    assert.deepEqual([1, 2, 3, 4, 5].filter(canStop), [3, 4, 5]);
});

test('wer falsch liegt, trinkt so viel, wie die Stufe hoch ist', () => {
    assert.equal(describeEnd('wrong', 1, players, 'Anna'), 'Anna trinkt 1 Schluck.');
    assert.equal(describeEnd('wrong', 4, players, 'Anna'), 'David trinkt 4 Schlücke.');
});

test('hört jemand auf, verteilt die Person davor den Topf', () => {
    assert.equal(describeEnd('stopped', 3, players, 'Anna'),
        'Carla hört auf. Der Topf gehört Ben: Ben verteilt 2 Schlücke, gern auch an Carla.');
});

test('wer Stufe 5 schafft, verteilt 5 Schlücke', () => {
    assert.equal(describeEnd('finished', 5, players, 'Anna'), 'Anna hat Stufe 5 geschafft und verteilt 5 Schlücke!');
});
