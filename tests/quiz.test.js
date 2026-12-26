// Prüft die Schritte der Quizspiele aus js/quiz.js. Starten mit: npm test

import test from 'node:test';
import assert from 'node:assert/strict';
import { QUIZ_CATEGORIES } from '../js/deck.js';
import { countLetters, isQuiz, quizSteps } from '../js/quiz.js';
import { loadAllCards } from './helpers.js';

const quizCards = (await loadAllCards()).filter(isQuiz);
const stepsOf = card => quizSteps(card, ['Mia', 'Tom'].slice(0, card.playersNeeded));
const textOf = step => JSON.stringify(step);

test('die Kategorien in js/deck.js und js/quiz.js stimmen überein', () => {
    assert.deepEqual([...new Set(quizCards.map(card => card.category))].sort(), [...QUIZ_CATEGORIES].sort());
});

test('jede Quizkarte endet mit einer Auflösung und hat keine leeren Stellen', () => {
    for (const card of quizCards) {
        const steps = stepsOf(card);
        assert.ok(steps.length >= 2, card.id);
        assert.ok(steps.slice(0, -1).every(step => step.button), card.id);
        assert.equal(steps.at(-1).button, undefined, card.id);
        assert.ok(!/undefined|:null/.test(textOf(steps)), card.id);
    }
});

test('alle ausgelosten Personen stehen auf der ersten Seite', () => {
    for (const card of quizCards) {
        const [first] = stepsOf(card);
        for (const name of ['Mia', 'Tom'].slice(0, card.playersNeeded)) assert.ok(textOf(first).includes(name), card.id);
    }
});

test('die Lösung steht erst auf der letzten Seite', () => {
    for (const card of quizCards.filter(card => card.answer)) {
        const steps = stepsOf(card);
        assert.ok(textOf(steps.at(-1)).includes(card.answer), card.id);
        for (const step of steps.slice(0, -1)) {
            assert.ok(![step.title, step.main].some(text => text?.includes(card.answer)), card.id);
        }
    }
});

test('beim Sortieren wird nie schon die richtige Reihenfolge vorgelesen', () => {
    for (const card of quizCards.filter(card => card.category === 'quizSortieren')) {
        for (let i = 0; i < 50; i++) {
            const [question, solution] = stepsOf(card);
            assert.notDeepEqual(question.list, card.items, card.id);
            assert.deepEqual([...question.list].sort(), [...card.items].sort(), card.id);
            assert.deepEqual(solution.list, card.items, card.id);
        }
    }
});

test('Umlaute und ß zählen als ein Buchstabe', () => {
    assert.equal(countLetters('Schienenersatzverkehr'), 21);
    assert.equal(countLetters('Fußbodenheizung'), 15);
    assert.equal(countLetters('Klobürste'), 9);
});
