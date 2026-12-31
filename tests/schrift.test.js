import assert from 'node:assert/strict';
import { test } from 'node:test';
import { splitEmphasis, splitTitle } from '../js/emphasis.js';
import { loadAllCards } from './helpers.js';

const bold = (text, names = ['Anna', 'Ben']) => splitEmphasis(text, names).filter(part => part.bold).map(part => part.text);

test('Namen und Schlücke werden fett, der Text bleibt vollständig', () => {
    const text = 'Anna sagt Ben die Wahrheit oder trinkt 2 Schlücke.';
    assert.deepEqual(bold(text), ['Anna', 'Ben', '2 Schlücke']);
    assert.equal(splitEmphasis(text, ['Anna', 'Ben']).map(part => part.text).join(''), text);
});

test('ein Name mitten in einem Wort wird nicht fett', () => {
    assert.deepEqual(bold('Annas Benzin, Benö und Anna'), ['Anna']);
});

test('der längere Name gewinnt, Sonderzeichen stören nicht', () => {
    assert.deepEqual(bold('Anna Lena und A.B. (Max)', ['Anna', 'Anna Lena', 'A.B.', '(Max)']), ['Anna Lena', 'A.B.', '(Max)']);
});

test('ein Name aus Ziffern zerlegt die Schlücke nicht', () => {
    assert.deepEqual(bold('2 trinkt 2 Schlücke, 2Pac verteilt 3.', ['2', '2Pac']), ['2', '2 Schlücke', '2Pac', '3']);
});

test('Zahlen ohne „Schlücke“ werden nur beim Trinken und Verteilen fett', () => {
    assert.deepEqual(bold('Sonst trinkt ihr beide je 2.'), ['2']);
    assert.deepEqual(bold('Weigerst du dich: 3 trinken.'), ['3']);
    assert.deepEqual(bold('Auf 3 zeigen alle. Nennt 5 Dinge in 10 Sekunden.'), []);
    assert.deepEqual(bold('Setze 1 bis 5 Schlücke oder trink einen Schluck.'), ['1 bis 5 Schlücke', 'einen Schluck']);
    assert.deepEqual(bold('Alle mit einer Zahl kleiner 54 trinken 2 Schlücke.'), ['2 Schlücke']);
});

test('der Name des Spiels wird zum Titel, eine Anrede nicht', () => {
    assert.deepEqual(splitTitle('Abstimmung! Wer lügt? Alle zeigen.'), { title: 'Abstimmung!', task: 'Wer lügt? Alle zeigen.' });
    assert.deepEqual(splitTitle('X gib X 5! Sonst trinkt ihr.'), { title: null, task: 'X gib X 5! Sonst trinkt ihr.' });
    assert.deepEqual(splitTitle('Alle trinken 2 Schlücke!'), { title: null, task: 'Alle trinken 2 Schlücke!' });
});

test('jede Kategorie-Karte hat ihre Kategorie als Titel', async () => {
    for (const card of (await loadAllCards()).filter(({ category }) => category === 'categories')) {
        assert.match(splitTitle(card.text[0]).title ?? '', /^Kategorie: .+!$/, card.id);
    }
});
