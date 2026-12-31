// Prüft das Zählen und Zurücksetzen des Spielfortschritts aus js/progress.js. Starten mit: npm test

import test from 'node:test';
import assert from 'node:assert/strict';
import { countProgress, forgetCategories } from '../js/progress.js';
import { loadAllCards } from './helpers.js';

const cards = await loadAllCards();
const NOTHING = { playedIds: [], usedOptions: [], playerHistory: {}, recentGames: [] };
const idsOf = category => cards.filter(card => card.category === category).map(card => card.id);
const falscheAntwort = cards.find(card => card.category === 'falscheAntwort');
const gameIn = (progress, label) => progress.groups.flatMap(group => group.games).find(game => game.label === label);

test('jede Kategorie mit mehr als einer Karte zählt genau einmal', () => {
    const { groups } = countProgress(cards, NOTHING);
    const categories = groups.flatMap(group => group.categories);
    assert.equal(new Set(categories).size, categories.length);
    for (const category of new Set(cards.map(card => card.category))) {
        if (idsOf(category).length > 1) assert.ok(categories.includes(category), category);
    }
});

test('anfangs ist nichts gespielt, am Ende alles', () => {
    const start = countProgress(cards, NOTHING);
    assert.equal(start.played, 0);
    const end = countProgress(cards, { playedIds: cards.map(card => card.id), usedOptions: falscheAntwort.items });
    assert.equal(end.played, end.count);
    assert.equal(end.count, start.count);
});

test('gespielte Karten zählen beim richtigen Spiel, unbekannte IDs gar nicht', () => {
    const playedIds = [...idsOf('vote').slice(0, 3), ...idsOf('categories').slice(0, 2), 'gibtsnicht1'];
    const progress = countProgress(cards, { playedIds, usedOptions: [] });
    assert.equal(progress.played, 5);
    assert.equal(gameIn(progress, 'Abstimmungen').played, 3);
    assert.equal(gameIn(progress, 'Kategorien und Bombe').played, 2);
    assert.equal(gameIn(progress, 'Bombe'), undefined);
});

test('Falsche Antwort zählt die gezeigten Fragen, nicht die eine Karte', () => {
    const progress = countProgress(cards, { playedIds: [falscheAntwort.id], usedOptions: falscheAntwort.items.slice(0, 5) });
    const game = gameIn(progress, 'Falsche Antwort');
    assert.deepEqual([game.played, game.count], [5, falscheAntwort.items.length]);
});

test('eine Gruppe zurücksetzen lässt die anderen unverändert', () => {
    const allPlayed = {
        playedIds: cards.map(card => card.id),
        usedOptions: falscheAntwort.items,
        playerHistory: { categories: ['A'], 'categories:first': ['A'], bombe: ['B'], quizJahr: ['C'], 'quizJahr:first': ['C'] },
        recentGames: ['bombe', 'quizJahr']
    };
    const before = countProgress(cards, allPlayed);
    const talking = before.groups.find(group => group.label === 'Reden und Raten');
    const rest = forgetCategories(talking.categories, cards, allPlayed);
    for (const group of countProgress(cards, rest).groups) {
        assert.equal(group.played, group.label === talking.label ? 0 : group.count, group.label);
    }
    assert.deepEqual(rest.playerHistory, { quizJahr: ['C'], 'quizJahr:first': ['C'] });
    assert.deepEqual(rest.recentGames, ['quizJahr']);
});

test('das Zurücksetzen behält Einträge und Reihenfolgen anderer Gruppen', () => {
    const stored = {
        playedIds: [],
        // „Tiere“ steht auf einer Karte aus „Aufgaben“ und auf einer aus „Reden und Raten“
        usedOptions: ['Tiere', 'Automarken', ...falscheAntwort.items.slice(0, 2)],
        playerHistory: { bombe: ['A'], 'bombe:first': ['A'], vote: ['B'], quizJahr: ['C'] },
        recentGames: []
    };
    const groups = countProgress(cards, NOTHING).groups;
    const reset = label => forgetCategories(groups.find(group => group.label === label).categories, cards, stored);

    const withoutTalking = reset('Reden und Raten');
    assert.deepEqual(withoutTalking.usedOptions, ['Tiere']);
    assert.deepEqual(withoutTalking.playerHistory, { quizJahr: ['C'] });

    const withoutQuiz = reset('Quiz');
    assert.deepEqual(withoutQuiz.usedOptions, stored.usedOptions);
    assert.deepEqual(withoutQuiz.playerHistory, { bombe: ['A'], 'bombe:first': ['A'], vote: ['B'] });
});
