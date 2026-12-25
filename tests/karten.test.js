// Prüft alle Karten in activities/. Starten mit: npm test
//
// Die Karten werden über das echte js/cards.js geladen. So gelten hier dieselbe
// Dateiliste und dieselben ergänzten Angaben (prepareArray) wie im Spiel.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.join(__dirname, '..');
const CARD_DIR = path.join(ROOT, 'activities');

// Dateien, die das Spiel absichtlich (noch) nicht lädt
const NOT_LOADED = ['kettenBildung.json'];

// Führt js/cards.js ohne Browser aus und gibt zurück, was es geladen hat
async function loadCardsLikeTheGame() {
    const loadedFiles = [];
    const errors = [];
    const context = vm.createContext({
        console: { error: (...args) => errors.push(args.join(' ')) },
        fetch: async url => {
            loadedFiles.push(path.basename(url));
            const content = fs.readFileSync(url, 'utf8');
            return { ok: true, json: async () => JSON.parse(content) };
        }
    });
    vm.runInContext(fs.readFileSync(path.join(ROOT, 'js/cards.js'), 'utf8'), context);
    const { cards } = await context.loadCards(CARD_DIR + path.sep);
    // Über JSON, damit die Objekte aus derselben Umgebung stammen wie die Tests
    return { cards: JSON.parse(JSON.stringify(cards)), loadedFiles, errors };
}

const loading = loadCardsLikeTheGame();

// Sammelt alle Verstöße, damit ein Lauf jede fehlerhafte Karte nennt
async function checkCards(findProblem) {
    const { cards } = await loading;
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

test('alle Kartendateien lassen sich laden', async () => {
    const { cards, errors } = await loading;
    assert.deepEqual(errors, []);
    assert.ok(cards.length > 0);
});

test('jede Datei in activities/ wird vom Spiel geladen', async () => {
    const { loadedFiles } = await loading;
    const files = fs.readdirSync(CARD_DIR).filter(file => file.endsWith('.json'));
    const forgotten = files.filter(file => !loadedFiles.includes(file) && !NOT_LOADED.includes(file));
    assert.deepEqual(forgotten, []);
});

test('jede Karte hat gültige Pflichtangaben', () => checkCards(card => {
    if (!Number.isInteger(card.playersNeeded) || card.playersNeeded < 0) return 'playersNeeded fehlt oder ist ungültig';
    if (typeof card.multiStep !== 'boolean') return 'multiStep muss true oder false sein';
    if (!card.category) return 'category fehlt';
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

test('jede ID ist eindeutig', async () => {
    const { cards } = await loading;
    assert.deepEqual(findDuplicates(cards.map(card => card.id)), []);
});

test('jeder Karteninhalt kommt nur einmal vor', async () => {
    const { cards } = await loading;
    assert.deepEqual(findDuplicates(cards.map(card => JSON.stringify(card.text ?? card.word))), []);
});

// Ein Tippfehler in der Kategorie führt sonst dazu, dass die Karte nie gezogen wird
test('ID und Kategorie passen zur Datei', async () => {
    const { cards, loadedFiles } = await loading;
    const cardById = new Map(cards.map(card => [card.id, card]));
    for (const file of loadedFiles) {
        const name = path.basename(file, '.json');
        const ids = JSON.parse(fs.readFileSync(path.join(CARD_DIR, file), 'utf8')).map(card => card.id);
        const wrongIds = ids.filter(id => !new RegExp(`^${name}\\d+$`).test(id));
        assert.deepEqual(wrongIds, [], `IDs in ${file} müssen aus "${name}" und einer Nummer bestehen`);
        const categories = [...new Set(ids.map(id => cardById.get(id).category))];
        assert.equal(categories.length, 1, `${file} enthält mehrere Kategorien: ${categories.join(', ')}`);
    }
});
