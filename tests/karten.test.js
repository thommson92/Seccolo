// Prüft alle Karten in activities/. Starten mit: npm test

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { CARD_FILES } from '../js/cards.js';
import { MINORITY_RULE } from '../js/deck.js';
import { countLetters } from '../js/quiz.js';
import { CARD_DIR, loadAllCards, readCardFile } from './helpers.js';

const cards = await loadAllCards();

// Alle Angaben, die eine Karte haben darf. Beschrieben in docs/karten.md
const KNOWN_FIELDS = [
    'text', 'word', 'topic', 'question', 'answer', 'asOf', 'questions', 'story', 'items', 'wrong', 'variants',
    'itemsShown', 'low', 'high', 'example', 'exampleNumber', 'status', 'mission', 'morePlayersFrom', 'bombText', 'duoText', 'thumbs', 'coin', 'seconds', 'stopwatch', 'playersNeeded',
    'minPlayers', 'needsSpace', 'multiStep', 'themes', 'category', 'id'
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

// Welche Angaben eine Karte statt text braucht
const CONTENT_FIELDS = {
    falscheAntwort: ['items'],
    geheimauftrag: ['mission'],
    handyBier: [],
    handyBoeseSechs: [],
    handyEntenrennen: [],
    handyGluecksrad: [],
    handyHuetchen: [],
    handyKrokodil: [],
    handyMaexchen: [],
    handyMalen: ['word'],
    handySkala: ['low', 'high', 'example'],
    handyTicTacToe: [],
    handyVerboten: ['word', 'items'],
    handyVierGewinnt: [],
    handyWerBinIch: ['word', 'topic', 'status'],
    handyWortwuerfel: ['word'],
    handyWuerfelblock: [],
    imposter: ['word', 'topic'],
    quizBlamieren: ['story', 'question', 'answer'],
    quizBuchstaben: ['word'],
    quizJahr: ['question', 'answer'],
    quizSortieren: ['topic', 'items'],
    quizStimmts: ['question', 'answer'],
    quizPromillionaer: ['questions'],
    quizWerLuegt: ['topic', 'items', 'wrong', 'answer'],
    quizZocken: ['topic', 'questions'],
    schaetzfrage: ['question', 'answer']
};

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
    const fields = CONTENT_FIELDS[card.category];
    if (fields) {
        const isComplete = {
            items: items => items?.every(isFilled),
            questions: questions => questions?.every(({ question, answer }) => isFilled(question) && isFilled(answer))
        };
        const missing = fields.filter(field => !(isComplete[field] || isFilled)(card[field]));
        return missing.length ? `${missing.join(', ')} fehlt` : null;
    }
    if (!Array.isArray(card.text) || !card.text.every(isFilled)) return 'text muss eine Liste aus Texten sein';
    if (card.text.length < 1 || card.text.length > 2) return 'text braucht einen oder zwei Einträge';
}));

test('ein zweiter Text wird auch angezeigt', () => checkCards(card => {
    const textCount = (card.text || []).length;
    if (card.category === 'drinkRules') {
        if (textCount !== 2) return 'Trinkregeln brauchen einen zweiten Text für das Ende der Regel';
        if (card.multiStep) return 'Trinkregeln brauchen multiStep: false';
        if (countPlaceholders(card.text[1]) !== card.playersNeeded) return 'das Ende einer Trinkregel muss dieselben Personen nennen wie der Anfang';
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

test('Spiele, die eine dritte Person brauchen, gibt es erst ab 3 Spielern', () => checkCards(card => {
    if (['imposter', 'handyMaexchen', 'quizWerLuegt', 'quizBlamieren'].includes(card.category) && !(card.minPlayers >= 3)) return 'minPlayers muss mindestens 3 sein';
}));

test('Abstimmungen zwischen zwei Antworten sagen, was Daumen hoch und runter heißt', () => checkCards(card => {
    if (card.thumbs && (card.thumbs.length !== 2 || card.thumbs[0] === card.thumbs[1] || !card.thumbs.every(Boolean))) return 'thumbs braucht zwei verschiedene Antworten';
    if (card.category !== 'vote') return card.thumbs ? 'thumbs gibt es nur bei Abstimmungen' : null;
    const isAboutPerson = card.text[0].startsWith('Abstimmung! Wer ');
    if (isAboutPerson === Boolean(card.thumbs)) return isAboutPerson ? 'hier wird auf Personen gezeigt, ohne thumbs' : 'thumbs fehlt';
    // Zu zweit ist klar, wer auf wen zeigt. Alle anderen Abstimmungen gibt es auch dort, mit eigener Regel
    if (isAboutPerson !== (card.minPlayers === 3)) return 'minPlayers muss 3 sein, wenn auf Personen gezeigt wird, sonst fehlen';
    if (card.text.length === 1 && !card.text[0].endsWith(` ${MINORITY_RULE}`)) return `muss mit „${MINORITY_RULE}“ enden`;
}));

test('Schätzfragen haben keine Kommazahlen und nennen den Datenstand getrennt von der Lösung', () => checkCards(card => {
    if (card.asOf !== undefined && (card.category !== 'schaetzfrage' || !/\b20\d\d$/.test(card.asOf))) return 'asOf gibt es nur bei Schätzfragen und endet mit einem Jahr';
    if (card.category !== 'schaetzfrage') return null;
    if (!card.question.endsWith('?')) return 'question muss eine Frage sein';
    if (/\d,\d/.test(card.question + card.answer)) return 'keine Kommazahlen, lieber eine kleinere Einheit oder gerundet';
    if (/\bStand\b/.test(card.answer)) return 'der Datenstand gehört nach asOf';
}));

test('eine Münze gibt es nur auf Textkarten und bei Böse Sechs', () => checkCards(card => {
    if (card.coin !== undefined && (card.coin !== true || !(card.text || card.category === 'handyBoeseSechs'))) return 'coin muss true sein und braucht einen text';
}));

// Hier gilt die Zeit pro Zug, oder sie gehört zur Frage. Dafür gibt es keinen Countdown
const NO_COUNTDOWN = [
    'activitiesDouble82', 'activitiesDouble85', 'activitiesDouble115', 'tischkarten41', 'tischkarten51', 'vote52'
];

test('Textkarten mit einer Zeitangabe haben einen passenden Countdown', () => checkCards(card => {
    if (card.stopwatch !== undefined && (card.stopwatch !== true || !card.text || card.seconds)) return 'stopwatch muss true sein, braucht einen text und schließt seconds aus';
    if (card.seconds !== undefined && (!Number.isInteger(card.seconds) || card.seconds < 1 || !card.text)) return 'seconds muss eine ganze Zahl sein und braucht einen text';
    if (card.seconds && (card.coin || card.multiStep)) return 'seconds geht nicht zusammen mit coin oder multiStep';
    const text = card.text?.[0] ?? '';
    if (card.stopwatch || NO_COUNTDOWN.includes(card.id)) return null;
    const minutes = /\bMinute\b/.test(text) ? 1 : Number(text.match(/(\d+)[ -]Minuten?\b/)?.[1]);
    const named = minutes * 60 || Number(text.match(/(\d+)[ -]Sekunden/)?.[1]) || undefined;
    if (/Sekunde|Minute/.test(text) !== Boolean(card.seconds)) return 'seconds fehlt oder die Zeit steht nicht im Text';
    if (card.seconds !== named) return `seconds passt nicht zum Text (${named})`;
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
    // Dasselbe Wort darf bei Imposter und beim Buchstabenzählen vorkommen
    const content = card => JSON.stringify(card.text ?? [card.category, card.word, card.question, card.questions, card.items, card.mission, card.low, card.high, card.coin]);
    assert.deepEqual(findDuplicates(cards.map(content)), []);
});

// Ein Tippfehler im Thema würde sonst nicht auffallen
test('jedes Thema steht auf mindestens zwei Karten', () => {
    checkCards(card => {
        if (card.themes === undefined) return null;
        if (!Array.isArray(card.themes) || !card.themes.length || findDuplicates(card.themes).length) return 'themes muss eine Liste ohne Doppelte sein';
    });
    const themes = cards.flatMap(card => card.themes || []);
    assert.deepEqual([...new Set(themes)].filter(theme => themes.indexOf(theme) === themes.lastIndexOf(theme)), []);
});

test('Quizkarten sind eindeutig lösbar', () => checkCards(card => {
    if (card.items && findDuplicates(card.items).length) return 'ein Eintrag in items ist doppelt';
    if (card.category === 'quizWerLuegt') {
        if (!card.items.includes(card.wrong)) return 'wrong steht nicht in items';
        if (!card.answer.startsWith(card.wrong)) return 'answer nennt nicht den Eintrag aus wrong';
    }
    if (card.category === 'quizStimmts' && !/^(Stimmt|Falsch)\./.test(card.answer)) return 'answer muss mit "Stimmt." oder "Falsch." beginnen';
    if (card.category === 'quizJahr' && !/^\d{4}$/.test(card.answer)) return 'answer muss ein Jahr sein';
    if (card.category === 'quizBuchstaben' && countLetters(card.word) >= 30) return 'das Wort hat 30 oder mehr Buchstaben';
}));

test('beim Zocken gibt es zu jedem Einsatz von 1 bis 5 eine eigene Frage', () => {
    checkCards(card => {
        if (card.category === 'quizZocken' && card.questions.length !== 5) return 'questions braucht genau fünf Fragen';
    });
    const zocken = cards.filter(card => card.category === 'quizZocken');
    assert.deepEqual(findDuplicates(zocken.map(card => card.topic)), []);
    assert.deepEqual(findDuplicates(zocken.flatMap(card => card.questions).map(({ question }) => question)), []);
});

test('bei „Wer wird Promillionär?“ gibt es fünf Stufen mit je drei Antworten zu verschiedenen Themen', () => {
    checkCards(card => {
        if (card.category !== 'quizPromillionaer') return;
        if (card.questions.length !== 5) return 'questions braucht genau fünf Fragen';
        if (findDuplicates(card.questions.map(({ topic }) => topic)).length) return 'ein Thema kommt doppelt vor';
        for (const { topic, answer, wrong } of card.questions) {
            if (!topic) return 'topic fehlt';
            if (wrong?.length !== 2 || new Set([answer, ...wrong]).size !== 3) return 'wrong braucht zwei andere Antworten';
        }
    });
    const questions = cards.filter(card => card.category === 'quizPromillionaer').flatMap(card => card.questions);
    assert.deepEqual(findDuplicates(questions.map(({ question }) => question)), []);
});

test('Handyspiele haben gültige Angaben', () => checkCards(card => {
    if (card.category === 'handySkala' && !(card.exampleNumber >= 1 && card.exampleNumber <= 10)) return 'exampleNumber muss von 1 bis 10 gehen';
    if (card.category === 'handyWerBinIch' && !['lebt', 'lebt nicht mehr', 'erfunden'].includes(card.status)) return 'status ist ungültig';
    if (card.category === 'handyVerboten' && card.items.length !== 4) return 'es müssen vier verbotene Wörter sein';
    if (card.itemsShown && !(card.items?.length >= card.itemsShown)) return 'weniger items als itemsShown';
    if (card.morePlayersFrom && card.morePlayersFrom <= card.playersNeeded) return 'morePlayersFrom ist zu klein';
}));

test('in einer Geschichte steht nur eine Frage, und zwar am Ende', () => checkCards(card => {
    if (card.category !== 'quizBlamieren') return;
    if (card.story.includes('?')) return 'in story steht eine Frage';
    if (card.question.split('?').length !== 2 || !card.question.endsWith('?')) return 'question muss genau eine Frage sein';
}));

// Ein Tippfehler in der Kategorie führt sonst dazu, dass die Karte nie gezogen wird
// Die ersten Schätzfragen standen früher in diesen Dateien. Ihre IDs bleiben, sonst kämen sie als ungespielt zurück
const MOVED_IDS = { schaetzfragen: 'activitiesDouble|activitiesTripple' };

test('ID und Kategorie passen zur Datei', () => {
    for (const file of CARD_FILES) {
        const name = path.basename(file, '.json');
        const fileCards = readCardFile(file);
        const wrongIds = fileCards.map(card => card.id).filter(id => !new RegExp(`^(${[name, MOVED_IDS[name]].filter(Boolean).join('|')})\\d+$`).test(id));
        assert.deepEqual(wrongIds, [], `IDs in ${file} müssen aus "${name}" und einer Nummer bestehen`);
        const categories = [...new Set(fileCards.map(card => card.category))];
        assert.equal(categories.length, 1, `${file} enthält mehrere Kategorien: ${categories.join(', ')}`);
    }
});
