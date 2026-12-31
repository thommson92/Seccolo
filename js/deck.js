// Stellt eine Runde zusammen. Greift nicht auf die Seite zu und ist deshalb testbar.

const FOLLOW_UP_DISTANCE = 5; // So viele Positionen später endet eine Trinkregel oder ein Geheimauftrag
const MIN_CARDS_BETWEEN = 3; // So viele andere Karten liegen mindestens zwischen zwei derselben Kategorie
const MAX_SHUFFLES = 5000; // Verhindert eine Endlosschleife, falls keine Mischung alle Regeln erfüllt

const LAST_ROUNDS = 5; // Ab so wenigen übrigen Runden achtet die Auslosung darauf, dass die letzten Karten zusammenpassen
const DRAW_ATTEMPTS = 200; // So viele Auslosungen für den Rest der Runde werden verglichen
const LONG_CARD_WEIGHT = 3; // So viel stärker zählen Wiederholungen bei Quiz- und Handyspielen

// Mit einer dieser Kategorien beginnt eine Runde: schnell erklärt und niemand muss etwas vorführen
const EASY_START = ['allDrink', 'single', 'vote', 'allPlayerActivity', 'aufdieEins', 'sprichwort', 'categories'];

// Davon kommen nie drei direkt hintereinander
const WORD_GAMES = ['categories', 'bombe', 'koffer', 'singlePlayerSatzbildung', 'sprichwort'];

// So viele Quizspiele und Handyspiele kommen in jeder Runde vor
export const QUIZ_COUNT = 5;
export const PHONE_COUNT = 7;
export const QUIZ_CATEGORIES = [
    'quizBlamieren', 'quizBuchstaben', 'quizJahr', 'quizPromillionaer', 'quizSortieren', 'quizStimmts', 'quizWerLuegt', 'quizZocken'
];
export const PHONE_CATEGORIES = [
    'bombe', 'imposter', 'handyBier', 'handyBoeseSechs', 'handyEntenrennen', 'handyGluecksrad', 'handyHuetchen', 'handyKrokodil',
    'handyMaexchen', 'handyMalen', 'handySkala', 'handyTicTacToe', 'handyVerboten', 'handyVierGewinnt', 'handyWerBinIch',
    'handyWortwuerfel', 'handyWuerfelblock'
];

// Von jedem Paar kommt pro Runde höchstens eins vor. Bei Promillionär und Zocken geht es beide Male um Fragen,
// die mit der Zahl der Schlücke schwerer werden, bei Glücksrad und Würfelblock beide Male nur um Glück,
// bei Vier gewinnt und Tic Tac Toe beide Male um eine Reihe auf dem Brett.
const RIVALS = [
    ['bombe', 'imposter'], ['quizPromillionaer', 'quizZocken'], ['handyGluecksrad', 'handyWuerfelblock'],
    ['handyTicTacToe', 'handyVierGewinnt']
];
// Kommt auch beim Anpassen an eine neue Spielerzahl kein zweites Mal in eine Runde
const ONCE_PER_ROUND = ['bombe', 'imposter', 'quizPromillionaer'];
const areRivals = (a, b) => a !== b && RIVALS.some(pair => pair.includes(a) && pair.includes(b));

// Karten, die einige Positionen später eine zweite Karte auslösen. Beide behalten immer ihre Stelle.
const FOLLOW_UPS = { drinkRules: 'drinkRuleFinished', geheimauftrag: 'geheimauftragEnde' };
const FIXED_CATEGORIES = Object.entries(FOLLOW_UPS).flat();

// Mischt fair (Fisher-Yates) und lässt die übergebene Liste unverändert
export function shuffle(items) {
    const shuffled = [...items];
    for (let i = shuffled.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    return shuffled;
}

// Die Bombe ist auch ein Kategorie-Spiel und zählt beim Abstand als solches
const spacingCategory = card => (card.category === 'bombe' ? 'categories' : card.category);

function kindOf({ category }) {
    if (QUIZ_CATEGORIES.includes(category)) return 'quiz';
    return PHONE_CATEGORIES.includes(category) ? 'phone' : 'short';
}

// Quiz- und Handyspiele dauern länger, deshalb liegt zwischen ihnen immer eine kurze Karte
export function hasLongCardsInARow(cards) {
    return cards.some((card, i) => i > 0 && kindOf(card) !== 'short' && kindOf(cards[i - 1]) !== 'short');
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

// Verteilt Quiz- und Handyspiele abwechselnd. Von der häufigeren Art folgen nur so oft zwei aufeinander, wie es
// sein muss, und an zufälliger Stelle.
function alternateKinds(quizCount, phoneCount) {
    const [more, fewer] = quizCount > phoneCount ? ['quiz', 'phone'] : ['phone', 'quiz'];
    const moreCount = Math.max(quizCount, phoneCount);
    // Lücke i liegt hinter dem i-ten Spiel der häufigeren Art, Lücke 0 ganz vorn. Die äußeren sind nur nötig, wenn es
    // von beiden gleich viele gibt
    const innerGaps = shuffle(Array.from({ length: Math.max(0, moreCount - 1) }, (_, i) => i + 1));
    const filled = [...innerGaps, randomOf(0, moreCount)].slice(0, Math.min(quizCount, phoneCount));
    return Array.from({ length: moreCount + 1 }, (_, i) => [
        ...(i > 0 ? [more] : []),
        ...(filled.includes(i) ? [fewer] : [])
    ]).flat();
}

// Legt fest, an welcher Stelle welche Art Karte liegt: Quiz- und Handyspiele jeweils nach einer kurzen Karte.
// Welche Lücken sie füllen, ist Zufall.
function createPattern(cards) {
    const count = kind => cards.filter(card => kindOf(card) === kind).length;
    const longKinds = alternateKinds(count('quiz'), count('phone'));
    const shortPositions = Array.from({ length: count('short') }, (_, i) => i);
    const gaps = shuffle(shortPositions).slice(0, longKinds.length);
    const pattern = shortPositions.flatMap(i => (gaps.includes(i) ? ['short', longKinds.shift()] : ['short']));
    return [...pattern, ...longKinds];
}

// Mischt die Karten so, dass an jeder Stelle die Art aus dem Muster liegt
function fillPattern(pattern, cards) {
    const shuffled = shuffle(cards);
    return pattern.map(kind => shuffled.splice(shuffled.findIndex(card => kindOf(card) === kind), 1)[0]);
}

// Mischt so lange neu, bis die Reihenfolge passt. Bei einer ganzen Runde klappt das im Schnitt nach
// höchstens etwa 5 Versuchen. Geht es nicht, zum Beispiel kurz vor Schluss, soll wenigstens keine Kategorie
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

// Wie lange eine Person oder ein Spiel nicht dran war. recent beginnt mit den neuesten, wer fehlt, war noch nie dran.
function waitingTime(entry, recent) {
    const position = recent.indexOf(entry);
    return position === -1 ? recent.length : position;
}

// Lost Spieler aus und nimmt zuerst die, die in dieser Runde am seltensten genannt wurden.
// So unterscheiden sich alle um höchstens eine Nennung. mentions ordnet jedem Namen seine Anzahl zu.
// Bei Gleichstand kommt, wer in recentPlayers am weitesten hinten oder gar nicht steht.
export function pickPlayers(players, count, mentions, recentPlayers = []) {
    return shuffle(players)
        .sort((a, b) => (mentions.get(a) || 0) - (mentions.get(b) || 0) ||
            waitingTime(b, recentPlayers) - waitingTime(a, recentPlayers))
        .slice(0, count);
}

// Setzt die ausgelosten Personen an den Anfang, jeden Namen nur einmal
const mergeRecent = (drawn, recentPlayers = []) => [...new Set([...drawn, ...recentPlayers])];

// Merkt sich, wer bei einer Kategorie dran war und wer dabei an erster Stelle stand
export function rememberPlayers({ category }, drawn, history) {
    const firstKey = `${category}:first`;
    return {
        ...history,
        [category]: mergeRecent(drawn, history[category]),
        [firstKey]: mergeRecent(drawn.slice(0, 1), history[firstKey])
    };
}

// Bewertet, wie sehr sich ein Spiel bei denselben Personen wiederholt. 0 heißt: Alle anderen waren zuletzt dran.
// Bei Quiz- und Handyspielen fällt es mehr auf als bei kurzen Karten.
function repetition(card, drawn, players, recentPlayers) {
    const penalties = drawn.map(player => {
        const longerWaiting = players.filter(other =>
            waitingTime(other, recentPlayers) > waitingTime(player, recentPlayers)
        ).length;
        return Math.max(0, longerWaiting - (drawn.length - 1)) ** 2;
    });
    return penalties.reduce((sum, penalty) => sum + penalty, 0) * (kindOf(card) === 'short' ? 1 : LONG_CARD_WEIGHT);
}

// Lost die Spieler für die erste der übergebenen Karten aus. history kommt aus rememberPlayers() und enthält auch
// frühere Runden. Weil alle gleich oft genannt werden, bleiben für eine Karte manchmal nur wenige Personen übrig.
// Deshalb wird der Rest der Runde mehrmals durchgespielt und die Auslosung mit den wenigsten Wiederholungen genommen.
export function drawPlayersFor(upcomingCards, players, mentions, history) {
    let best = [];
    let lowestScore = Infinity;
    for (let attempt = 0; attempt < DRAW_ATTEMPTS && lowestScore > 0; attempt++) {
        const attemptMentions = new Map(mentions);
        let attemptHistory = history;
        let first = null;
        let score = 0;
        for (const card of upcomingCards) {
            const recentPlayers = attemptHistory[card.category] || [];
            // Ab und zu rein zufällig, sonst wären alle Versuche fast gleich
            const preferred = attempt === 0 || Math.random() < 0.7 ? recentPlayers : [];
            const drawn = pickPlayers(players, playersOnCard(card, players.length), attemptMentions, preferred);
            first ??= drawn;
            score += repetition(card, drawn, players, recentPlayers);
            if (score >= lowestScore) break;
            drawn.forEach(player => attemptMentions.set(player, attemptMentions.get(player) + 1));
            attemptHistory = rememberPlayers(card, drawn, attemptHistory);
        }
        if (score < lowestScore) {
            lowestScore = score;
            best = first;
        }
    }

    // An erster Stelle steht, wer bei dieser Kategorie am längsten nicht vorne war, zum Beispiel beim Erklären in Tabu
    const recentFirst = history[`${upcomingCards[0].category}:first`] || [];
    const [starter] = pickPlayers(best, 1, new Map(), recentFirst);
    return best.length === 0 ? [] : [starter, ...shuffle(best.filter(player => player !== starter))];
}

// Zieht zufällige Karten, zuerst ungespielte. Reichen die nicht, kommen die Karten
// zurück, die am längsten nicht dran waren. playedIds beginnt mit den neuesten.
export function drawCards(cards, count, playedIds) {
    const positions = new Map(playedIds.map((id, i) => [id, i]));
    const unplayed = shuffle(cards.filter(card => !positions.has(card.id)));
    const oldestFirst = cards
        .filter(card => positions.has(card.id))
        .sort((a, b) => positions.get(b.id) - positions.get(a.id));
    return [...unplayed, ...oldestFirst].slice(0, count);
}

// Alle Karten einer Kategorie. Bomben sind Kategorie-Karten mit bombText
export const cardsOf = (category, cards) => (category === 'bombe'
    ? cards.filter(card => card.bombText).map(card => ({ ...card, category }))
    : cards.filter(card => card.category === category));

// Worum es auf einer Karte geht. Ein Wort, zum Beispiel aus Imposter oder Tabu, zählt auch als Thema
const themesOf = card => [...(card.themes || []), ...(card.word ? [card.word] : [])];

export const sharesTheme = (card, others) => {
    const themes = new Set(others.flatMap(themesOf));
    return themesOf(card).some(theme => themes.has(theme));
};

// Reichen die ungespielten Karten nur noch für wenige Runden, kommen die zuerst, deren Thema sich darunter am öftesten
// wiederholt. Sonst blieben am Ende zwei Karten zum selben Thema übrig, die nicht zusammen in eine Runde dürfen.
function splitThemes(cards, count, playedIds) {
    const played = new Set(playedIds);
    const unplayed = cards.filter(card => !played.has(card.id));
    if (unplayed.length > count * LAST_ROUNDS) return cards;
    const sharing = new Map(unplayed.map(card => [card, unplayed.filter(other => sharesTheme(card, [other])).length]));
    return [...unplayed.sort((a, b) => sharing.get(b) - sharing.get(a)), ...cards.filter(card => played.has(card.id))];
}

// Zieht wie drawCards(), aber möglichst keine Karte, deren Thema schon auf einer anderen in roundCards vorkommt.
// Lieber kommt eine schon gespielte Karte zurück als dasselbe Thema zweimal in einer Runde.
function drawNewThemes(cards, count, playedIds, roundCards) {
    const drawn = [];
    const waiting = splitThemes(drawCards(cards, cards.length, playedIds), count, playedIds);
    while (drawn.length < count && waiting.length > 0) {
        const index = waiting.findIndex(card => !sharesTheme(card, [...roundCards, ...drawn]));
        drawn.push(...waiting.splice(Math.max(0, index), 1));
    }
    return drawn;
}

// Je weniger ungespielte Karten eine Kategorie nach dieser Runde noch übrig hätte, desto früher wird gezogen, damit deren
// Themen noch frei sind.
// Ganz durchgespielte kommen zuletzt, dort sind wieder alle Karten möglich.
function byFewestUnplayed(counts, cards, playedIds) {
    const played = new Set(playedIds);
    const spare = ([category, count]) => {
        const unplayed = cardsOf(category, cards).filter(card => !played.has(card.id)).length;
        return unplayed === 0 ? Infinity : unplayed - count;
    };
    return shuffle(Object.entries(counts))
        .map(entry => ({ entry, left: spare(entry) }))
        .sort((a, b) => (a.left === b.left ? 0 : a.left - b.left))
        .map(({ entry }) => entry);
}

export const fitsPlayers = (card, playerCount) =>
    playerCount >= Math.max(card.minPlayers || 0, card.playersNeeded || 0);

// Setzt ein Quiz- oder Handyspiel an den Anfang der zuletzt gespielten. Andere Karten ändern nichts.
export const rememberGame = (card, recentGames) =>
    (kindOf(card) === 'short' ? recentGames : [...new Set([card.category, ...recentGames])]);

// Lost Spiele aus, für die es passende Karten gibt, und nimmt zuerst die, die am längsten nicht dran waren.
// recentGames kommt aus rememberGame() und beginnt mit dem neuesten. Ein Spiel kommt erst dann ein zweites Mal vor,
// wenn es zu wenige verschiedene gibt, zum Beispiel weil Kartendateien fehlen.
// Spiele aus once kommen nie doppelt vor. Gibt es keine anderen, bleibt die Runde kürzer.
export function drawGames(categories, cards, count, { once = [], recentGames = [] } = {}) {
    const available = categories.filter(category => cardsOf(category, cards).length > 0);
    const shuffled = shuffle(available).sort((a, b) => waitingTime(b, recentGames) - waitingTime(a, recentGames));
    const games = shuffled.filter((category, i) => !shuffled.slice(0, i).some(other => areRivals(category, other)));
    const repeatable = games.filter(category => !once.includes(category));
    const drawn = games.slice(0, count);
    while (repeatable.length > 0 && drawn.length < count) {
        drawn.push(repeatable[(drawn.length - games.length) % repeatable.length]);
    }
    return drawn;
}

// Wie viele Personen eine Karte neu auslost. Manche Spiele losen in größeren Gruppen eine mehr aus,
// das Ende einer Trinkregel oder eines Geheimauftrags nennt dieselben Personen wie der Anfang.
export function playersOnCard(card, playerCount) {
    if (Object.values(FOLLOW_UPS).includes(card.category)) return 0;
    return card.playersNeeded + (playerCount >= (card.morePlayersFrom || Infinity) ? 1 : 0);
}

// Lücken in Kartentexten wie "{kategorie}" und woher ihr Inhalt kommt
const BLANKS = {
    '{kategorie}': { count: 1, options: (card, cards) => cards.map(other => other.bombText) },
    '{fragen}': { count: 3, options: (card, cards) => [...(card.variants || []), ...cards.map(other => other.duoText)] },
    '{variante}': { count: 1, options: card => card.variants || [] }
};

// Alles auf einer Karte, was in usedOptions stehen kann
export const optionsOf = card => [
    card.bombText, card.duoText, ...(card.variants || []), ...(card.itemsShown ? card.items : [])
].filter(Boolean);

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

// Wie viele Karten jeder Kategorie eine Runde enthält. Zusammen sind es immer 30,
// dazu kommt die Karte, die die Trinkregel oder den Geheimauftrag beendet.
// games sind die ausgelosten Quiz- und Handyspiele.
function categoryCounts({ playerCount, tableMode, games }) {
    const counts = {
        allDrink: 2,
        single: 1,
        vote: 1,
        singlePlayerActivity: 2,
        aufdieEins: 1,
        allPlayerActivity: 2,
        doublePlayerActivity: 2,
        tableActivity: 1,
        schaetzfrage: 2,
        sprichwort: 1,
        categories: 1,
        [randomOf('koffer', 'singlePlayerSatzbildung')]: 1,
        [randomOf(...Object.keys(FOLLOW_UPS))]: 1
    };
    for (const category of games) counts[category] = (counts[category] || 0) + 1;

    // Am Tisch ersetzt eine zweite Tischkarte eine Einzelaufgabe. Zu zweit entfällt stattdessen die Trinkkarte,
    // weil dort immer dieselben zwei drankommen
    if (tableMode) {
        counts.tableActivity++;
        counts[playerCount >= 3 ? 'singlePlayerActivity' : 'single']--;
    }

    // In jeder zweiten Runde ist eine der Einzelaufgaben "Falsche Antwort"
    if (randomOf(true, false)) {
        counts.falscheAntwort = 1;
        counts.singlePlayerActivity--;
    }

    // Ab 3 Spielern ersetzt eine Aufgabe für drei eine Schätzfrage
    if (playerCount >= 3) {
        counts.tripplePlayerActivity = 1;
        counts.schaetzfrage--;
    }

    return counts;
}

// Wählt aus jeder Kategorie eine feste Anzahl Karten und bringt sie in eine Reihenfolge
export function createRound(allCards, { playerCount, tableMode = false, playedIds = [], recentGames = [] }) {
    const cards = allCards.filter(card =>
        playerCount >= (card.minPlayers || 0) && !(tableMode && card.needsSpace)
    );
    // „Wer wird Promillionär?“ dauert zu lange, um in einer Runde zweimal vorzukommen
    const games = [
        ...drawGames(QUIZ_CATEGORIES, cards, QUIZ_COUNT, { once: ['quizPromillionaer'], recentGames }),
        ...drawGames(PHONE_CATEGORIES, cards, PHONE_COUNT, { recentGames })
    ];
    const counts = categoryCounts({ playerCount, tableMode, games });

    const drawnCards = [];
    for (const [category, count] of byFewestUnplayed(counts, cards, playedIds)) {
        // Bomben sind Kategorie-Karten, dieselbe darf nicht in beiden Formen vorkommen
        const available = cardsOf(category, cards).filter(card => !drawnCards.some(({ id }) => id === card.id));
        drawnCards.push(...drawNewThemes(available, count, playedIds, drawnCards));
    }
    const isFixed = card => FIXED_CATEGORIES.includes(card.category);
    const roundCards = drawnCards.filter(card => !isFixed(card));
    const ordered = shuffleUntil(
        () => fillPattern(createPattern(roundCards), roundCards),
        order => hasEasyStart(order) && isVaried(order)
    );
    return addFollowUps(ordered, drawnCards.filter(isFixed));
}

// Eine Karte kann in einer Runde auch in anderer Form vorkommen: als Bombe oder als Ende einer Trinkregel oder eines
// Geheimauftrags. Zusammen mit ihrer ID beschreibt die Form eine Karte vollständig, siehe js/transfer.js.
export function formOf({ category }) {
    if (category === 'bombe') return 'bomb';
    return Object.values(FOLLOW_UPS).includes(category) ? 'end' : 'normal';
}

export function toForm(card, form) {
    if (form === 'bomb') return { ...card, category: 'bombe' };
    if (form === 'normal') return card;
    const end = { ...card, category: FOLLOW_UPS[card.category] };
    if (card.text) end.text = [card.text[1]];
    return end;
}

// Streut Trinkregel oder Geheimauftrag ein, nie an erster Stelle, und einige Karten später das Ende dazu
function addFollowUps(cards, starts) {
    const lastPosition = cards.length - FOLLOW_UP_DISTANCE;
    if (lastPosition < 1) return cards; // Zu wenige Karten, um sie auch wieder zu beenden

    const round = [...cards];
    for (const start of starts) {
        const position = 1 + Math.floor(Math.random() * lastPosition);
        round.splice(position, 0, start);
        round.splice(position + FOLLOW_UP_DISTANCE, 0, toForm(start, 'end'));
    }
    return round;
}

// Kategorien erst ab 3 Spielern und was in kleineren Runden an ihrer Stelle kommt,
// ein Eintrag je Karte pro Runde
const TWO_PLAYER_SUBSTITUTES = { tripplePlayerActivity: ['schaetzfrage'] };

// Passt eine laufende Runde an eine neue Spielerzahl an. Karten vor nextIndex sind schon
// gespielt und bleiben, ebenso Länge der Runde und Position von Trinkregel oder Geheimauftrag.
export function adaptRound(round, nextIndex, allCards, { playerCount, tableMode = false, playedIds = [], recentGames = [] }) {
    const fits = card => fitsPlayers(card, playerCount);
    const adapted = [...round];
    let changed = false;

    function replaceCard(index, category) {
        const usedIds = adapted.map(card => card.id);
        const candidates = allCards.filter(card => fits(card) && !(tableMode && card.needsSpace) && !usedIds.includes(card.id));
        const others = adapted.filter((_, i) => i !== index);
        const [replacement] = drawNewThemes(cardsOf(category, candidates), 1, playedIds, others);
        if (!replacement) return;
        adapted[index] = replacement;
        changed = true;
    }

    // Ein Quiz- oder Handyspiel durch ein anderes ersetzen, möglichst eins, das in dieser Runde noch nicht vorkommt
    function replaceGame(index, games) {
        const others = adapted.filter((_, i) => i !== index).map(card => card.category);
        const hasRival = category => others.some(other => areRivals(category, other));
        const isUsedUp = category => ONCE_PER_ROUND.includes(category) && others.includes(category);
        const allowed = games.filter(category => !hasRival(category) && !isUsedUp(category));
        const unused = allowed.filter(category => !others.includes(category));
        const fitting = allCards.filter(fits);
        const [category] = [unused, allowed].flatMap(options => drawGames(options, fitting, 1, { recentGames }));
        if (category) replaceCard(index, category);
    }

    // Zu wenige Spieler: unpassende Karten austauschen
    const replacedCount = {};
    for (let i = nextIndex; i < adapted.length; i++) {
        const { category } = adapted[i];
        if (fits(adapted[i])) continue;
        const games = [QUIZ_CATEGORIES, PHONE_CATEGORIES].find(categories => categories.includes(category));
        if (games) {
            replaceGame(i, games);
            continue;
        }
        const substitutes = TWO_PLAYER_SUBSTITUTES[category] || [category];
        const position = replacedCount[category] || 0;
        replacedCount[category] = position + 1;
        replaceCard(i, substitutes[position % substitutes.length]);
    }

    // Ab 3 Spielern: die Dreieraufgabe nachholen, soweit sie in der Runde fehlt
    if (playerCount >= 3) {
        for (const [category, substitutes] of Object.entries(TWO_PLAYER_SUBSTITUTES)) {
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
// Trinkregel und Geheimauftrag bleiben an ihrer Stelle, damit ihre Dauer stimmt.
function reshuffleUpcoming(round, nextIndex) {
    // Die letzten gespielten Karten zählen beim Abstand mit
    const fromLastPlayed = cards => cards.slice(Math.max(0, nextIndex - MIN_CARDS_BETWEEN));
    if (isVaried(fromLastPlayed(round))) return round;

    const slots = round.map((_, i) => i).filter(i => i >= nextIndex && !FIXED_CATEGORIES.includes(round[i].category));
    const upcoming = slots.map(i => round[i]);
    const pattern = upcoming.map(kindOf);
    return shuffleUntil(() => {
        const result = [...round];
        fillPattern(pattern, upcoming).forEach((card, i) => { result[slots[i]] = card; });
        return result;
    }, result => isVaried(fromLastPlayed(result)));
}

// Setzt die übergebenen Karten an den Anfang der gespielten, jede ID nur einmal
export function mergePlayedIds(cards, playedIds) {
    return [...new Set([...cards.map(card => card.id), ...playedIds])];
}

// Zu zweit gibt es bei einer Abstimmung keine Minderheit, deshalb gilt dort eine andere Regel
export const MINORITY_RULE = 'Die Minderheit trinkt 2 Schlücke.';
export const PAIR_RULE = 'Seid ihr euch einig, trinkt niemand. Sonst trinkt ihr beide 2 Schlücke.';
export const adaptRule = (text, playerCount) => (playerCount === 2 ? text.replace(MINORITY_RULE, PAIR_RULE) : text);

// Ersetzt jedes große X im Text der Reihe nach durch einen Spielernamen
export function replacePlaceholders(text, selectedPlayers) {
    let index = 0;
    return text.replace(/X/g, placeholder =>
        index < selectedPlayers.length ? selectedPlayers[index++] : placeholder
    );
}
