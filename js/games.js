// Einzelne Spiele, die man auf der Startseite statt einer gemischten Runde auswählen kann, und ihr Rundenaufbau.
// Greift nicht auf die Seite zu und ist deshalb testbar.

import { cardsOf, drawCards, drawGames, fitsPlayers, mergePlayedIds, PHONE_CATEGORIES, QUIZ_CATEGORIES } from './deck.js';

const BATCH_SIZE = 20; // So viele Karten werden auf einmal gezogen, danach folgen die nächsten

// Auswahl auf der Startseite. id steht im Link, categories sind die Kategorien der Karten.
// Trinkregeln und Geheimaufträge fehlen, weil sie nur neben anderen Karten funktionieren,
// einfache Trinkkarten (single), weil sie allein kein Spiel sind.
export const GAME_GROUPS = [
    {
        label: 'Handyspiele',
        games: [
            { id: 'handyspiele', label: 'Handyspiele gemischt', categories: PHONE_CATEGORIES },
            { id: 'imposter', label: 'Imposter', categories: ['imposter'], minPlayers: 3 },
            { id: 'bombe', label: 'Bombe', categories: ['bombe'] },
            { id: 'tabu', label: 'Tabu', categories: ['handyVerboten'] },
            { id: 'geheimezahl', label: 'Geheime Zahl', categories: ['handySkala'] },
            { id: 'werbinich', label: 'Wer bin ich?', categories: ['handyWerBinIch'] },
            { id: 'montagsmaler', label: 'Montagsmaler', categories: ['handyMalen'] },
            { id: 'maexchen', label: 'Mäxchen', categories: ['handyMaexchen'], minPlayers: 3 },
            { id: 'boesesechs', label: 'Böse Sechs oder Münzwurf', categories: ['handyBoeseSechs'] },
            { id: 'gluecksrad', label: 'Glücksrad', categories: ['handyGluecksrad'] },
            { id: 'wuerfelblock', label: 'Würfelblock', categories: ['handyWuerfelblock'] },
            { id: 'huetchen', label: 'Hütchenspiel', categories: ['handyHuetchen'] },
            { id: 'wortwuerfel', label: 'Wortwürfel', categories: ['handyWortwuerfel'] },
            { id: 'entenrennen', label: 'Entenrennen', categories: ['handyEntenrennen'] },
            { id: 'bierzapfen', label: 'Bier zapfen', categories: ['handyBier'] },
            { id: 'krokodil', label: 'Krokodil', categories: ['handyKrokodil'] },
            { id: 'viergewinnt', label: 'Vier gewinnt', categories: ['handyVierGewinnt'] },
            { id: 'tictactoe', label: 'Tic Tac Toe', categories: ['handyTicTacToe'] }
        ]
    },
    {
        label: 'Quiz',
        games: [
            { id: 'quiz', label: 'Quiz gemischt', categories: QUIZ_CATEGORIES },
            { id: 'stimmts', label: 'Stimmt’s?', categories: ['quizStimmts'] },
            { id: 'fehler', label: 'Finde den Fehler', categories: ['quizWerLuegt'], minPlayers: 3 },
            { id: 'sortieren', label: 'Sortieren', categories: ['quizSortieren'] },
            { id: 'schaetzen', label: 'Schätzfragen', categories: ['schaetzfrage'] },
            { id: 'jahr', label: 'Wann war das?', categories: ['quizJahr'] },
            { id: 'buchstaben', label: 'Buchstaben zählen', categories: ['quizBuchstaben'] },
            { id: 'zocken', label: 'Zocken', categories: ['quizZocken'] },
            { id: 'promillionaer', label: 'Wer wird Promillionär?', categories: ['quizPromillionaer'] },
            { id: 'blamieren', label: 'Blamieren oder Kassieren', categories: ['quizBlamieren'], minPlayers: 3 }
        ]
    },
    {
        label: 'Reden und Raten',
        games: [
            { id: 'abstimmung', label: 'Abstimmungen', categories: ['vote'] },
            { id: 'alledie', label: 'Alle, die …', categories: ['allDrink'] },
            { id: 'aufdieeins', label: 'Auf die 1', categories: ['aufdieEins'] },
            { id: 'falscheantwort', label: 'Falsche Antwort', categories: ['falscheAntwort'] },
            { id: 'kategorien', label: 'Kategorien', categories: ['categories'] },
            { id: 'koffer', label: 'Koffer packen', categories: ['koffer'] },
            { id: 'saetze', label: 'Sätze bilden', categories: ['singlePlayerSatzbildung'] },
            { id: 'sprichwort', label: 'Sprichwörter', categories: ['sprichwort'] }
        ]
    },
    {
        label: 'Aufgaben',
        games: [
            { id: 'aufgaben1', label: 'Aufgaben für eine Person', categories: ['singlePlayerActivity'] },
            { id: 'aufgaben2', label: 'Aufgaben für zwei', categories: ['doublePlayerActivity'] },
            { id: 'aufgaben3', label: 'Aufgaben für drei', categories: ['tripplePlayerActivity'], minPlayers: 3 },
            { id: 'aufgabenalle', label: 'Aufgaben für alle', categories: ['allPlayerActivity'] },
            { id: 'tischspiele', label: 'Tischspiele', categories: ['tableActivity'] }
        ]
    }
];

// Liest das Spiel aus dem Link. null bedeutet: gemischte Runde
export function readGame(urlParams) {
    const game = GAME_GROUPS.flatMap(group => group.games).find(({ id }) => id === urlParams.get('game'));
    return game ? { minPlayers: 2, ...game } : null;
}

const fittingCards = (allCards, { playerCount, tableMode }) =>
    allCards.filter(card => fitsPlayers(card, playerCount) && !(tableMode && card.needsSpace));

// Zieht die nächsten Karten. Ein einzelnes Spiel hat kein Ende, js/game.js holt deshalb immer wieder neue.
// Bei mehreren Kategorien wechseln sie sich reihum ab, lastCategory ist die der letzten Karte davor.
// Gibt es zu wenige verschiedene Karten, zum Beispiel nur eine für Mäxchen, kommen sie mehrmals vor.
export function drawGameCards(allCards, game, { playerCount, tableMode = false, playedIds = [] }, lastCategory = null) {
    const cards = fittingCards(allCards, { playerCount, tableMode });
    const drawn = {};
    const order = drawGames(game.categories, cards, BATCH_SIZE);
    if (order[0] === lastCategory) order.push(order.shift());
    let recentIds = playedIds; // Zählt die gezogenen mit, damit sich auch nur zwei Karten immer abwechseln
    return order.map(category => {
        if (!drawn[category]?.length) drawn[category] = drawCards(cardsOf(category, cards), BATCH_SIZE, recentIds);
        const card = drawn[category].shift();
        recentIds = mergePlayedIds([card], recentIds);
        return card;
    });
}

// Tauscht kommende Karten, für die nicht mehr genug Spieler da sind, gegen andere desselben Spiels
export function adaptGameRound(round, nextIndex, allCards, game, { playerCount, tableMode = false, playedIds = [] }) {
    const adapted = [...round];
    const cards = fittingCards(allCards, { playerCount, tableMode });
    for (let i = nextIndex; i < adapted.length; i++) {
        if (fitsPlayers(adapted[i], playerCount)) continue;
        const neighbours = [adapted[i - 1], adapted[i + 1]].map(card => card?.category);
        const usedIds = adapted.map(card => card.id);
        const candidates = game.categories.flatMap(category => cardsOf(category, cards));
        const unused = candidates.filter(card => !usedIds.includes(card.id));
        const varied = unused.filter(card => !neighbours.includes(card.category));
        const pool = [varied, unused, candidates].find(list => list.length > 0);
        if (pool) [adapted[i]] = drawCards(pool, 1, playedIds);
    }
    return adapted;
}
