// Stellt eine Runde zusammen. Greift nicht auf die Seite zu und ist deshalb testbar.

const ROUND_SIZE = 20;
const DRINK_RULE_DURATION = 5; // So viele Positionen später wird eine Trinkregel aufgehoben

// Mischt fair (Fisher-Yates) und lässt die übergebene Liste unverändert
function shuffle(items) {
    const shuffled = [...items];
    for (let i = shuffled.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    return shuffled;
}

function hasSameCategoryInARow(cards) {
    return cards.some((card, i) => i > 0 && card.category === cards[i - 1].category);
}

// Mischt so lange neu, bis keine Kategorie zweimal direkt hintereinander kommt.
// Bei normalen Runden klappt das nach wenigen Versuchen. Die Grenze verhindert eine
// Endlosschleife, falls es mit den vorhandenen Karten unmöglich ist.
function shuffleWithCategoryConstraint(cards) {
    let shuffled = shuffle(cards);
    for (let attempt = 0; attempt < 500 && hasSameCategoryInARow(shuffled); attempt++) {
        shuffled = shuffle(cards);
    }
    return shuffled;
}

// Zieht zufällige Karten, zuerst ungespielte. Reichen die nicht, kommen die Karten
// zurück, die am längsten nicht dran waren. playedIds beginnt mit den neuesten.
function drawCards(cards, count, playedIds) {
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

// Wählt aus jeder Kategorie eine feste Anzahl Karten und bringt sie in eine Reihenfolge
function ensureCategoryDistribution(allCards, { playerCount, tableMode = false, playedIds = [], amount = ROUND_SIZE }) {
    const cards = allCards.filter(card =>
        playerCount >= (card.minPlayers || 0) && !(tableMode && card.needsSpace)
    );

    // Kategorien und deren Anzahl definieren
    const categoryRequirements = {
        'allDrink' : Math.round(0.1*amount),
        'single' : Math.round(0.1*amount),
        'koffer': Math.round(0.05*amount),
        'vote' : Math.round(0.1*amount),
        'singlePlayerActivity' : Math.round(0.1*amount),
        'aufdieEins' : Math.round(0.05*amount),
        'sprichwort' : Math.round(0.1*amount),
        'singlePlayerSatzbildung' : Math.round(0.05*amount),
        'categories' : Math.round(0.1*amount),
        'allPlayerActivity' : Math.round(0.1*amount),
        'drinkRules' : Math.round(0.05*amount)
    };

    // Bomben nutzen geeignete Kategorien und ersetzen dafür eine Kategorie-Karte
    const bombs = pickBombs(cards, Math.round(0.05*amount), playedIds);
    const bombIds = bombs.map(bomb => bomb.id);
    categoryRequirements.categories -= bombs.length;

    // Imposter ersetzt ein Sprichwort, braucht aber mindestens 3 Spieler
    if (playerCount >= 3) {
        categoryRequirements.imposter = Math.round(0.05*amount);
        categoryRequirements.sprichwort -= categoryRequirements.imposter;
    }

    // Am Tisch ersetzen Tischkarten einen Teil der Einzelaufgaben und Trinkkarten
    if (tableMode) {
        categoryRequirements.tableActivity = Math.round(0.1*amount);
        categoryRequirements.singlePlayerActivity = Math.round(0.05*amount);
        categoryRequirements.allDrink = Math.round(0.05*amount);
    }

    // Aufgaben für drei gibt es erst ab 3 Spielern
    if (playerCount === 2) {
        categoryRequirements.doublePlayerActivity = Math.round(0.1*amount);
    } else {
        categoryRequirements.doublePlayerActivity = Math.round(0.05*amount);
        categoryRequirements.tripplePlayerActivity = Math.round(0.05*amount);
    }

    const regularCards = [...bombs];
    const drinkRules = [];
    for (const [category, count] of Object.entries(categoryRequirements)) {
        const candidates = cards.filter(card => card.category === category && !bombIds.includes(card.id));
        const drawn = drawCards(candidates, count, playedIds);
        (category === 'drinkRules' ? drinkRules : regularCards).push(...drawn);
    }

    return addDrinkRules(shuffleWithCategoryConstraint(regularCards), drinkRules);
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

// Kategorien erst ab 3 Spielern und was in kleineren Runden an ihrer Stelle kommt
const TWO_PLAYER_SUBSTITUTES = {
    imposter: 'sprichwort',
    tripplePlayerActivity: 'doublePlayerActivity'
};

// Passt eine laufende Runde an eine neue Spielerzahl an. Karten vor nextIndex sind schon
// gespielt und bleiben, ebenso Länge der Runde und Position der Trinkregeln.
function adaptRound(round, nextIndex, allCards, { playerCount, tableMode = false, playedIds = [] }) {
    const fits = card => playerCount >= Math.max(card.minPlayers || 0, card.playersNeeded || 0);
    const adapted = [...round];
    let changed = false;

    function replaceCard(index, category) {
        const usedIds = adapted.map(card => card.id);
        const candidates = allCards.filter(card =>
            card.category === category && fits(card) && !(tableMode && card.needsSpace) && !usedIds.includes(card.id)
        );
        const [replacement] = drawCards(candidates, 1, playedIds);
        if (!replacement) return;
        adapted[index] = replacement;
        changed = true;
    }

    // Zu wenige Spieler: unpassende Karten austauschen
    for (let i = nextIndex; i < adapted.length; i++) {
        const { category } = adapted[i];
        if (!fits(adapted[i])) replaceCard(i, TWO_PLAYER_SUBSTITUTES[category] || category);
    }

    // Ab 3 Spielern: Imposter und Dreieraufgabe nachholen, falls sie in der Runde fehlen
    if (playerCount >= 3) {
        for (const [category, substitute] of Object.entries(TWO_PLAYER_SUBSTITUTES)) {
            if (adapted.some(card => card.category === category)) continue;
            const index = adapted.findIndex((card, i) => i >= nextIndex && card.category === substitute);
            if (index !== -1) replaceCard(index, category);
        }
    }

    return changed ? reshuffleUpcoming(adapted, nextIndex) : adapted;
}

// Mischt die kommenden Karten neu, falls sonst eine Kategorie zweimal hintereinander käme.
// Trinkregeln bleiben an ihrer Stelle, damit ihre Dauer stimmt.
function reshuffleUpcoming(round, nextIndex) {
    const isDrinkRule = card => card.category === 'drinkRules' || card.category === 'drinkRuleFinished';
    const slots = round.map((_, i) => i).filter(i => i >= nextIndex && !isDrinkRule(round[i]));
    const upcoming = slots.map(i => round[i]);
    const result = [...round];
    for (let attempt = 0; attempt < 500 && hasSameCategoryInARow(result.slice(Math.max(0, nextIndex - 1))); attempt++) {
        const shuffled = shuffle(upcoming);
        slots.forEach((slot, i) => { result[slot] = shuffled[i]; });
    }
    return result;
}

// Setzt die Karten dieser Runde an den Anfang der gespielten, jede ID nur einmal
function mergePlayedIds(round, playedIds) {
    return [...new Set([...round.map(card => card.id), ...playedIds])];
}
