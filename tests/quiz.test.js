// Prüft die Schritte der Quizspiele aus js/quiz.js. Starten mit: npm test

import test from 'node:test';
import assert from 'node:assert/strict';
import { QUIZ_CATEGORIES, playersOnCard } from '../js/deck.js';
import { countLetters, isQuiz, quizSteps } from '../js/quiz.js';
import { loadAllCards } from './helpers.js';

const quizCards = (await loadAllCards()).filter(isQuiz);
const drawnFor = (card, playerCount = 3) => ['Mia', 'Tom', 'Ben'].slice(0, playersOnCard(card, playerCount));
const stepsOf = (card, playerCount) => quizSteps(card, drawnFor(card, playerCount));
const textOf = step => JSON.stringify(step);

// „Wer wird Promillionär?“ hat einen eigenen Ablauf in js/promillionaer.js
test('die Kategorien in js/deck.js und js/quiz.js stimmen überein', () => {
    assert.deepEqual([...new Set(quizCards.map(card => card.category)), 'quizPromillionaer'].sort(), [...QUIZ_CATEGORIES, 'schaetzfrage'].sort());
});

test('bei Schätzfragen treten drei gegeneinander an, zu zweit beide mit eigener Regel', () => {
    for (const card of quizCards.filter(card => card.category === 'schaetzfrage')) {
        assert.deepEqual([2, 3, 12].map(playerCount => drawnFor(card, playerCount).length), [2, 3, 3], card.id);
        assert.ok(stepsOf(card).every(step => step.asOf === card.asOf), card.id);
    }
    const card = quizCards.find(card => card.category === 'schaetzfrage');
    const rulesFor = playerCount => stepsOf(card, playerCount).map(step => step.rules).join(' ');
    assert.ok(/^Mia und Tom, schätzt/.test(rulesFor(2)) && !/am nächsten/.test(rulesFor(2)));
    assert.ok(/^Mia, Tom und Ben, schätzt/.test(rulesFor(3)) && /am nächsten/.test(rulesFor(3)));
});

test('jede Quizkarte endet mit einer Auflösung und hat keine leeren Stellen', () => {
    for (const card of quizCards) {
        const steps = stepsOf(card);
        assert.ok(steps.length >= 2, card.id);
        assert.ok(steps.slice(0, -1).every(step => step.button || step.stakes), card.id);
        assert.equal(steps.at(-1).button, undefined, card.id);
        assert.ok(!/undefined|:null/.test(textOf(steps)), card.id);
    }
});

test('alle ausgelosten Personen stehen auf der ersten Seite', () => {
    for (const card of quizCards) {
        const [first] = stepsOf(card);
        for (const name of drawnFor(card)) assert.ok(textOf(first).includes(name), card.id);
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

test('beim Zocken bestimmt der Einsatz die Frage und die Schlücke', () => {
    for (const card of quizCards.filter(card => card.category === 'quizZocken')) {
        assert.deepEqual(stepsOf(card)[0].stakes, [1, 2, 3, 4, 5], card.id);
        card.questions.forEach(({ question, answer }, i) => {
            const [, asked, solution] = quizSteps(card, ['Mia'], { stake: i + 1 });
            const sips = i === 0 ? '1 Schluck' : `${i + 1} Schlücke`;
            assert.equal(asked.main, question, card.id);
            assert.ok(asked.title.endsWith(sips), card.id);
            assert.ok(!textOf(asked).includes(answer), `${card.id}: ${question}`);
            assert.equal(solution.title, answer, card.id);
            assert.equal(solution.rules, `Richtig: Mia verteilt ${sips}. Falsch: Mia trinkt ${sips}.`, card.id);
        });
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
