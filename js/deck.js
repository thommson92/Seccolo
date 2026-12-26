// Stellt eine Runde zusammen. Greift nicht auf die Seite zu und ist deshalb testbar.

const DRINK_RULE_DURATION = 5; // So viele Positionen später wird eine Trinkregel aufgehoben
const MIN_CARDS_BETWEEN = 3; // So viele andere Karten liegen mindestens zwischen zwei derselben Kategorie
const MAX_SHUFFLES = 5000; // Verhindert eine Endlosschleife, falls keine Mischung alle Regeln erfüllt

// Mit einer dieser Kategorien beginnt eine Runde: schnell erklärt und niemand muss etwas vorführen
const EASY_START = ['allDrink', 'single', 'vote', 'allPlayerActivity', 'aufdieEins', 'sprichwort', 'categories'];

// Davon kommen nie drei direkt hintereinander
const WORD_GAMES = ['categories', 'bombe', 'koffer', 'singlePlayerSatzbildung', 'sprichwort'];

// Quizspiele. In jeder Runde kommen QUIZ_COUNT verschiedene davon mit je einer Karte vor.
const QUIZ_COUNT = 4;
const QUIZ_CATEGORIES = [
    'quizBlamieren', 'quizBuchstaben', 'quizJahr', 'quizSortieren', 'quizStimmts', 'quizWerLuegt', 'quizZocken'
];

// Mischt fair (Fisher-Yates) und lässt die übergebene Liste unverändert
export function shuffle(items) {
    const shuffled = [...items];
    for (let i = shuffled.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    return shuffled;
}

// Beim Abstand zählt die Bombe als Kategorie-Spiel, und alle Quizspiele zählen als dasselbe
function spacingCategory({ category }) {
    if (category === 'bombe') return 'categories';
    return QUIZ_CATEGORIES.includes(category) ? 'quiz' : category;
}

export function hasSameCategoryWithin(cards, distance) {
    return cards.some((card, i) =>
        cards.slice(Math.max(0, i - distance), i).some(other => spacingCategory(other) === spacingCategory(card))
    );
}

export function hasThreeWordGamesInARow(cards) {
    return cards.some((_, i) => i >= 2 && cards.slice(i - 2, i + 1).every(card => WORD_GAMES.includes(card.category)));
}

export const hasEasyStart = cards => EASY_START.includes(cards[0].category);

const isVaried = cards => !hasSameCategoryWithin(cards, MIN_CARDS_BETWEEN) && !hasThreeWordGamesInARow(cards);

// Mischt so lange neu, bis die Reihenfolge passt. Bei einer ganzen Runde klappt das im Schnitt nach
// etwa 200 Versuchen, zu zweit nach etwa 400. Geht es nicht, zum Beispiel kurz vor Schluss, soll wenigstens keine Kategorie
// zweimal direkt hintereinander kommen.
function shuffleUntil(shuffleCards, isGood) {
    let shuffled;
    for (const check of [isGood, cards => !hasSameCategoryWithin(cards, 1)]) {
        for (let attempt = 0; attempt < MAX_SHUFFLES; attempt++) {
            shuffled = shuffleCards();
            if (check(shuffled)) return shuffled;
        }
    }
    return shuffled;
}

// Lost Spieler aus und nimmt zuerst die, die in dieser Runde am seltensten genannt wurden.
// So unterscheiden sich alle um höchstens eine Nennung. mentions ordnet jedem Namen seine Anzahl zu.
export function pickPlayers(players, count, mentions) {
    const rarestFirst = shuffle(players).sort((a, b) => (mentions.get(a) || 0) - (mentions.get(b) || 0));
    return shuffle(rarestFirst.slice(0, count));
}

// Zieht zufällige Karten, zuerst ungespielte. Reichen die nicht, kommen die Karten
// zurück, die am längsten nicht dran waren. playedIds beginnt mit den neuesten.
export function drawCards(cards, count, playedIds) {
    const unplayed = shuffle(cards.filter(card => !playedIds.includes(card.id)));
    const oldestFirst = cards
        .filter(card => playedIds.includes(card.id))
        .sort((a, b) => playedIds.indexOf(b.id) - playedIds.indexOf(a.id));
    return [...unplayed, ...oldestFirst].slice(0, count);
}

function pickBombs(cards, count, playedIds) {
    return drawCards(cards.filter(card => card.bombText), count, playedIds)
        .map(card => ({ ...card, category: 'bombe' }));
}

// Lost verschiedene Quizspiele aus, für die es passende Karten gibt
function drawQuizCategories(cards, count) {
    const available = QUIZ_CATEGORIES.filter(category => cards.some(card => card.category === category));
    return shuffle(available).slice(0, count);
}

// Lücken in Kartentexten wie "{kategorie}" und woher ihr Inhalt kommt
const BLANKS = {
    '{kategorie}': { count: 1, options: (card, cards) => cards.map(other => other.bombText) },
    '{fragen}': { count: 3, options: (card, cards) => [...(card.variants || []), ...cards.map(other => other.duoText)] },
    '{variante}': { count: 1, options: card => card.variants || [] }
};

// Füllt die Lücken einer Karte zufällig. usedOptions beginnt mit den zuletzt benutzten Inhalten,
// damit dieselbe Karte in einer späteren Runde einen anderen Inhalt bekommt.
export function fillBlanks(card, cards, usedOptions) {
    let text = card.text[0];
    let used = usedOptions;
    for (const [blank, { count, options }] of Object.entries(BLANKS)) {
        if (!text.includes(blank)) continue;
        const candidates = options(card, cards).filter(Boolean).map(id => ({ id }));
        const drawn = drawCards(candidates, count, used).map(option => option.id);
        text = text.replace(blank, () => drawn.join(' '));
        used = [...new Set([...drawn, ...used])];
    }
    return { text, used };
}

const randomOf = (...options) => options[Math.floor(Math.random() * options.length)];

// Wie viele Karten jeder Kategorie eine Runde enthält. Zusammen sind es immer 20,
// dazu kommt die Karte, die die Trinkregel wieder aufhebt.
function categoryCounts({ playerCount, tableMode, quizCategories }) {
    const counts = {
        ...Object.fromEntries(quizCategories.map(category => [category, 1])),
        allDrink: 2,
        single: 2,
        [randomOf('koffer', 'singlePlayerSatzbildung')]: 1,
        singlePlayerActivity: 2,
        aufdieEins: 1,
        sprichwort: 2,
        categories: 1,
        [playerCount >= 3 ? randomOf('bombe', 'imposter') : 'bombe']: 1,
        allPlayerActivity: 1,
        doublePlayerActivity: 2,
        drinkRules: 1
    };

    // Am Tisch ersetzen Tischkarten einen Teil der Einzelaufgaben und Trinkkarten
    if (tableMode) {
        counts.tableActivity = 2;
        counts.singlePlayerActivity--;
        counts.allDrink--;
    }

    // Ab 3 Spielern ersetzen eine Aufgabe für drei und eine Abstimmung, für die es zu zweit
    // keine Minderheit gäbe, eine einfache Trinkkarte und eine Zweieraufgabe
    if (playerCount >= 3) {
        counts.vote = 1;
        counts.doublePlayerActivity--;
        counts.tripplePlayerActivity = 1;
        counts.single--;
    }

    return counts;
}

// Wählt aus jeder Kategorie eine feste Anzahl Karten und bringt sie in eine Reihenfolge
export function createRound(allCards, { playerCount, tableMode = false, playedIds = [] }) {
    const cards = allCards.filter(card =>
        playerCount >= (card.minPlayers || 0) && !(tableMode && card.needsSpace)
    );
    const quizCategories = drawQuizCategories(cards, QUIZ_COUNT);
    const { bombe = 0, drinkRules, ...regularCounts } = categoryCounts({ playerCount, tableMode, quizCategories });

    // Bomben sind Kategorie-Karten. Sie kommen zuerst dran, damit keine Karte doppelt vorkommt.
    const bombs = pickBombs(cards, bombe, playedIds);
    const bombIds = bombs.map(bomb => bomb.id);
    const draw = (category, count) => drawCards(
        cards.filter(card => card.category === category && !bombIds.includes(card.id)), count, playedIds
    );

    const regularCards = Object.entries(regularCounts).flatMap(([category, count]) => draw(category, count));
    const roundCards = [...bombs, ...regularCards];
    const ordered = shuffleUntil(() => shuffle(roundCards), order => hasEasyStart(order) && isVaried(order));
    return addDrinkRules(ordered, draw('drinkRules', drinkRules));
}

// Streut Trinkregeln ein, nie an erster Stelle, und hebt sie einige Karten später wieder auf
function addDrinkRules(cards, drinkRules) {
    const lastPosition = cards.length - DRINK_RULE_DURATION;
    if (lastPosition < 1) return cards; // Zu wenige Karten, um eine Regel auch wieder zu beenden

    const round = [...cards];
    for (const rule of drinkRules) {
        const position = 1 + Math.floor(Math.random() * lastPosition);
        const ruleEnd = { ...rule, text: [rule.text[1]], category: 'drinkRuleFinished' };
        round.splice(position, 0, rule);
        round.splice(position + DRINK_RULE_DURATION, 0, ruleEnd);
    }
    return round;
}

// Kategorien erst ab 3 Spielern und was in kleineren Runden an ihrer Stelle kommt,
// ein Eintrag je Karte pro Runde
const TWO_PLAYER_SUBSTITUTES = {
    imposter: ['bombe'],
    tripplePlayerActivity: ['single'],
    vote: ['doublePlayerActivity']
};

// Passt eine laufende Runde an eine neue Spielerzahl an. Karten vor nextIndex sind schon
// gespielt und bleiben, ebenso Länge der Runde und Position der Trinkregeln.
export function adaptRound(round, nextIndex, allCards, { playerCount, tableMode = false, playedIds = [] }) {
    const fits = card => playerCount >= Math.max(card.minPlayers || 0, card.playersNeeded || 0);
    const adapted = [...round];
    let changed = false;

    function replaceCard(index, category) {
        const usedIds = adapted.map(card => card.id);
        const candidates = allCards.filter(card => fits(card) && !(tableMode && card.needsSpace) && !usedIds.includes(card.id));
        const [replacement] = category === 'bombe'
            ? pickBombs(candidates, 1, playedIds)
            : drawCards(candidates.filter(card => card.category === category), 1, playedIds);
        if (!replacement) return;
        adapted[index] = replacement;
        changed = true;
    }

    // Ein Quizspiel durch ein anderes ersetzen, das in dieser Runde noch nicht vorkommt
    function replaceQuiz(index) {
        const unused = allCards.filter(card => fits(card) && !adapted.some(other => other.category === card.category));
        const [category] = drawQuizCategories(unused, 1);
        if (category) replaceCard(index, category);
    }

    // Zu wenige Spieler: unpassende Karten austauschen
    const replacedCount = {};
    for (let i = nextIndex; i < adapted.length; i++) {
        const { category } = adapted[i];
        if (fits(adapted[i])) continue;
        if (QUIZ_CATEGORIES.includes(category)) {
            replaceQuiz(i);
            continue;
        }
        const substitutes = TWO_PLAYER_SUBSTITUTES[category] || [category];
        const position = replacedCount[category] || 0;
        replacedCount[category] = position + 1;
        replaceCard(i, substitutes[position % substitutes.length]);
    }

    // Ab 3 Spielern: Dreieraufgaben und Abstimmungen nachholen, soweit sie in der Runde fehlen.
    // Imposter nicht, denn die Runde hat schon eine Bombe.
    if (playerCount >= 3) {
        for (const category of ['tripplePlayerActivity', 'vote']) {
            const substitutes = TWO_PLAYER_SUBSTITUTES[category];
            for (const substitute of substitutes) {
                if (adapted.filter(card => card.category === category).length >= substitutes.length) break;
                const index = adapted.findIndex((card, i) => i >= nextIndex && card.category === substitute);
                if (index !== -1) replaceCard(index, category);
            }
        }
    }

    return changed ? reshuffleUpcoming(adapted, nextIndex) : adapted;
}

// Mischt die kommenden Karten neu, falls ihre Reihenfolge nach einem Austausch nicht mehr passt.
// Trinkregeln bleiben an ihrer Stelle, damit ihre Dauer stimmt.
function reshuffleUpcoming(round, nextIndex) {
    // Die letzten gespielten Karten zählen beim Abstand mit
    const fromLastPlayed = cards => cards.slice(Math.max(0, nextIndex - MIN_CARDS_BETWEEN));
    if (isVaried(fromLastPlayed(round))) return round;

    const isDrinkRule = card => card.category === 'drinkRules' || card.category === 'drinkRuleFinished';
    const slots = round.map((_, i) => i).filter(i => i >= nextIndex && !isDrinkRule(round[i]));
    const upcoming = slots.map(i => round[i]);
    return shuffleUntil(() => {
        const result = [...round];
        shuffle(upcoming).forEach((card, i) => { result[slots[i]] = card; });
        return result;
    }, result => isVaried(fromLastPlayed(result)));
}

// Setzt die übergebenen Karten an den Anfang der gespielten, jede ID nur einmal
export function mergePlayedIds(cards, playedIds) {
    return [...new Set([...cards.map(card => card.id), ...playedIds])];
}

// Ersetzt jedes große X im Text der Reihe nach durch einen Spielernamen
export function replacePlaceholders(text, selectedPlayers) {
    let index = 0;
    return text.replace(/X/g, placeholder =>
        index < selectedPlayers.length ? selectedPlayers[index++] : placeholder
    );
}
