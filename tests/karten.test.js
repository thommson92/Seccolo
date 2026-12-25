// Prüft alle Karten in activities/. Starten mit: npm test

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { CARD_FILES } from '../js/cards.js';
import { CARD_DIR, loadAllCards, readCardFile } from './helpers.js';

const cards = await loadAllCards();

// Alle Angaben, die eine Karte haben darf. Beschrieben in docs/karten.md
const KNOWN_FIELDS = [
    'text', 'word', 'topic', 'variants', 'bombText', 'duoText', 'playersNeeded',
    'minPlayers', 'needsSpace', 'multiStep', 'category', 'id'
];

// Sammelt alle Verstöße, damit ein Lauf jede fehlerhafte Karte nennt
function checkCards(findProblem) {
    const problems = cards
        .map(card => [card.id, findProblem(card)])
        .filter(([, problem]) => problem)
        .map(([id, problem]) => `${id}: ${problem}`);
    assert.deepEqual(problems, []);
}

function findDuplicates(values) {
    return [...new Set(values.filter((value, index) => values.indexOf(value) !== index))];
}

const countPlaceholders = text => (text.match(/X/g) || []).length;

test('jede Datei in activities/ wird vom Spiel geladen', () => {
    const files = fs.readdirSync(CARD_DIR).filter(file => file.endsWith('.json'));
    assert.deepEqual([...CARD_FILES].sort(), files.sort());
});

test('jede Karte hat gültige Pflichtangaben', () => checkCards(card => {
    if (!Number.isInteger(card.playersNeeded) || card.playersNeeded < 0) return 'playersNeeded fehlt oder ist ungültig';
    if (typeof card.multiStep !== 'boolean') return 'multiStep muss true oder false sein';
    if (!card.category) return 'category fehlt';
    const unknown = Object.keys(card).filter(field => !KNOWN_FIELDS.includes(field));
    if (unknown.length) return `unbekannte Angabe ${unknown.join(', ')}`;
}));

test('jede Karte hat einen Inhalt', () => checkCards(card => {
    const isFilled = value => typeof value === 'string' && value.trim() !== '';
    // Imposter-Karten bestehen aus Wort und Thema statt aus einem Text
    if (card.category === 'imposter') {
        return isFilled(card.word) && isFilled(card.topic) ? null : 'word oder topic fehlt';
    }
    if (!Array.isArray(card.text) || !card.text.every(isFilled)) return 'text muss eine Liste aus Texten sein';
    if (card.text.length < 1 || card.text.length > 2) return 'text braucht einen oder zwei Einträge';
}));

test('ein zweiter Text wird auch angezeigt', () => checkCards(card => {
    const textCount = (card.text || []).length;
    if (card.category === 'drinkRules') {
        if (textCount !== 2) return 'Trinkregeln brauchen einen zweiten Text für das Ende der Regel';
        if (card.multiStep) return 'Trinkregeln brauchen multiStep: false';
        if (countPlaceholders(card.text[1])) return 'im Ende einer Trinkregel würde für X neu ausgelost';
        return null;
    }
    if (card.multiStep && textCount !== 2) return 'multiStep: true braucht zwei Texte';
    if (!card.multiStep && textCount === 2) return 'der zweite Text erscheint nur mit multiStep: true';
}));

test('für jedes X wird ein Spieler ausgelost', () => checkCards(card => {
    for (const text of card.text || []) {
        if (/\p{L}X|X\p{L}/u.test(text)) return 'ein X innerhalb eines Wortes würde durch einen Namen ersetzt';
        if (countPlaceholders(text) > card.playersNeeded) return `mehr X als playersNeeded (${card.playersNeeded})`;
    }
    // Sonst gilt jemand als genannt, dessen Name gar nicht erscheint
    if (card.text && countPlaceholders(card.text[0]) < card.playersNeeded) return 'weniger X als playersNeeded im ersten Text';
}));

test('Abstimmungen und Imposter gibt es erst ab 3 Spielern', () => checkCards(card => {
    if (['vote', 'imposter'].includes(card.category) && !(card.minPlayers >= 3)) return 'minPlayers muss mindestens 3 sein';
}));

test('Lücken im Text lassen sich füllen', () => checkCards(card => {
    const blanks = (card.text || []).flatMap(text => text.match(/\{[^}]*\}/g) || []);
    const unknown = blanks.filter(blank => !['{kategorie}', '{fragen}', '{variante}'].includes(blank));
    if (unknown.length) return `unbekannte Lücke ${unknown.join(', ')}`;
    if (card.text && /\{/.test(card.text[1] || '')) return 'Lücken werden nur im ersten Text gefüllt';
    if (blanks.includes('{variante}') && !(card.variants || []).length) return 'für {variante} fehlt variants';
    const options = [card.bombText, card.duoText, ...(card.variants || [])].filter(Boolean);
    if (options.some(option => option.includes('X'))) return 'ein X in bombText, duoText oder variants würde durch einen Namen ersetzt';
}));

test('jede ID ist eindeutig', () => {
    assert.deepEqual(findDuplicates(cards.map(card => card.id)), []);
});

test('jeder Karteninhalt kommt nur einmal vor', () => {
    assert.deepEqual(findDuplicates(cards.map(card => JSON.stringify(card.text ?? card.word))), []);
});

// Ein Tippfehler in der Kategorie führt sonst dazu, dass die Karte nie gezogen wird
test('ID und Kategorie passen zur Datei', () => {
    for (const file of CARD_FILES) {
        const name = path.basename(file, '.json');
        const fileCards = readCardFile(file);
        const wrongIds = fileCards.map(card => card.id).filter(id => !new RegExp(`^${name}\\d+$`).test(id));
        assert.deepEqual(wrongIds, [], `IDs in ${file} müssen aus "${name}" und einer Nummer bestehen`);
        const categories = [...new Set(fileCards.map(card => card.category))];
        assert.equal(categories.length, 1, `${file} enthält mehrere Kategorien: ${categories.join(', ')}`);
    }
});
