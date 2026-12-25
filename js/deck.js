// Stellt eine Runde zusammen. Greift nicht auf die Seite zu und ist deshalb testbar.

const DRINK_RULE_DURATION = 5; // So viele Positionen später wird eine Trinkregel aufgehoben

// Mischt fair (Fisher-Yates) und lässt die übergebene Liste unverändert
export function shuffle(items) {
    const shuffled = [...items];
    for (let i = shuffled.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    return shuffled;
}

export function hasSameCategoryInARow(cards) {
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

// Wie viele Karten jeder Kategorie eine Runde enthält. Zusammen sind es immer 20,
// dazu kommt die Karte, die die Trinkregel wieder aufhebt.
function categoryCounts({ playerCount, tableMode }) {
    const counts = {
        allDrink: 2,
        single: 2,
        koffer: 1,
        vote: 2,
        singlePlayerActivity: 2,
        aufdieEins: 1,
        sprichwort: 2,
        singlePlayerSatzbildung: 1,
        categories: 1,
        bombe: 1,
        allPlayerActivity: 2,
        doublePlayerActivity: 2,
        drinkRules: 1
    };

    // Am Tisch ersetzen Tischkarten einen Teil der Einzelaufgaben und Trinkkarten
    if (tableMode) {
        counts.tableActivity = 2;
        counts.singlePlayerActivity = 1;
        counts.allDrink = 1;
    }

    // Ab 3 Spielern ersetzt Imposter ein Sprichwort, und zwei Aufgaben für drei ersetzen
    // zwei einfache Trinkkarten. Am Tisch gibt es nur drei davon, dort bleibt zufällig
    // eine der beiden Arten übrig.
    if (playerCount >= 3) {
        counts.imposter = 1;
        counts.sprichwort = 1;
        counts.tripplePlayerActivity = 2;
        counts.allDrink = 1;
        counts.single = 1;
        if (tableMode) counts[Math.random() < 0.5 ? 'allDrink' : 'single'] = 0;
    }

    return counts;
}

// Wählt aus jeder Kategorie eine feste Anzahl Karten und bringt sie in eine Reihenfolge
export function createRound(allCards, { playerCount, tableMode = false, playedIds = [] }) {
    const cards = allCards.filter(card =>
        playerCount >= (card.minPlayers || 0) && !(tableMode && card.needsSpace)
    );
    const { bombe, drinkRules, ...regularCounts } = categoryCounts({ playerCount, tableMode });

    // Bomben sind Kategorie-Karten. Sie kommen zuerst dran, damit keine Karte doppelt vorkommt.
    const bombs = pickBombs(cards, bombe, playedIds);
    const bombIds = bombs.map(bomb => bomb.id);
    const draw = (category, count) => drawCards(
        cards.filter(card => card.category === category && !bombIds.includes(card.id)), count, playedIds
    );

    const regularCards = Object.entries(regularCounts).flatMap(([category, count]) => draw(category, count));
    return addDrinkRules(shuffleWithCategoryConstraint([...bombs, ...regularCards]), draw('drinkRules', drinkRules));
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
    imposter: ['sprichwort'],
    tripplePlayerActivity: ['allDrink', 'single']
};

// Passt eine laufende Runde an eine neue Spielerzahl an. Karten vor nextIndex sind schon
// gespielt und bleiben, ebenso Länge der Runde und Position der Trinkregeln.
export function adaptRound(round, nextIndex, allCards, { playerCount, tableMode = false, playedIds = [] }) {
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
    const replacedCount = {};
    for (let i = nextIndex; i < adapted.length; i++) {
        const { category } = adapted[i];
        if (fits(adapted[i])) continue;
        const substitutes = TWO_PLAYER_SUBSTITUTES[category] || [category];
        const position = replacedCount[category] || 0;
        replacedCount[category] = position + 1;
        replaceCard(i, substitutes[position % substitutes.length]);
    }

    // Ab 3 Spielern: Imposter und Dreieraufgaben nachholen, soweit sie in der Runde fehlen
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
export function mergePlayedIds(round, playedIds) {
    return [...new Set([...round.map(card => card.id), ...playedIds])];
}

// Ersetzt jedes große X im Text der Reihe nach durch einen Spielernamen
export function replacePlaceholders(text, selectedPlayers) {
    let index = 0;
    return text.replace(/X/g, placeholder =>
        index < selectedPlayers.length ? selectedPlayers[index++] : placeholder
    );
}
