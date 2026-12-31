// Ablauf des Spiels: Karten der Reihe nach anzeigen und auf Änderungen der Spieler reagieren

import { getCards } from './cards.js';
import {
    adaptRound, adaptRule, createRound, drawCards, drawPlayersFor, fillBlanks, mergePlayedIds, pickPlayers, rememberGame,
    rememberPlayers, replacePlaceholders
} from './deck.js';
import { adaptGameRound, drawGameCards, readGame } from './games.js';
import { splitTitle } from './emphasis.js';
import { showHandover } from './handover.js';
import { isMinigame, startMinigame } from './minigames.js';
import * as session from './session.js';
import { addCardTimer, resetCardTimer } from './timer.js';
import { addCoin, addParagraph, addThumbs, emphasizeNames, showTask, showText } from './view.js';
import { keepScreenOn } from './wakelock.js';

// URL-Parameter auslesen und Spielernamen speichern
const urlParams = new URLSearchParams(window.location.search);
export const players = []; // In Sitzreihenfolge
urlParams.forEach((value, key) => {
    if (key.startsWith('player')) players.push(value);
});
const tableMode = urlParams.get('mode') === 'tisch';
const game = readGame(urlParams); // Das einzeln gewählte Spiel, null bei einer gemischten Runde
export const minPlayers = game ? game.minPlayers : 2;
let playedIds = session.playedIds.load();

const activityContainer = document.getElementById('activityContainer');
const nextButton = document.getElementById('nextButton');
const previousButton = document.getElementById('previousButton');
const playersButton = document.getElementById('playersButton');
const handoverButton = document.getElementById('handoverButton');

// Falls keine Spieler verfügbar, breche sofort ab
if (players.length === 0) {
    document.body.innerHTML = '<div class="alert alert-danger">Keine Spieler übergeben!</div>';
    throw new Error('Keine Spieler übergeben');
}

// Wie oft jede Person in dieser Runde schon genannt wurde
const mentions = new Map(players.map(player => [player, 0]));

// Was js/deck.js und js/games.js zum Ziehen der Karten brauchen
const roundSettings = () => ({ playerCount: players.length, tableMode, playedIds, recentGames: session.recentGames.load() });

// Zählt ausgeloste Spieler mit, damit alle etwa gleich oft drankommen, und merkt sich über mehrere Runden,
// wer bei welchem Spiel dran war
function countPlayers(card, drawn) {
    drawn.forEach(player => mentions.set(player, mentions.get(player) + 1));
    session.playerHistory.save(rememberPlayers(card, drawn, session.playerHistory.load()));
}

// Lost Spieler für die sichtbare Karte aus
function drawPlayers() {
    if (receivedPlayers) return receivedPlayers; // Schon auf dem anderen Handy ausgelost und mitgezählt
    const upcomingCards = round.slice(visibleIndex());
    const drawn = drawPlayersFor(upcomingCards, players, mentions, session.playerHistory.load());
    countPlayers(upcomingCards[0], drawn);
    return drawn;
}

// Lost jemanden aus, der auf der sichtbaren Karte für eine entfernte Person einspringt
function drawSubstitute() {
    const card = round[visibleIndex()];
    const candidates = players.filter(player => !cardPlayers.includes(player));
    const drawn = pickPlayers(candidates, 1, mentions, session.playerHistory.load()[card.category]);
    countPlayers(card, drawn);
    return drawn[0];
}

// Karten dieser Runde und wo wir gerade stehen
let allCards = [];
let round = [];
let currentIndex = 0;
let currentStep = 0; // 1, solange der zweite Text der sichtbaren Karte noch fehlt
const visibleIndex = () => (currentStep === 1 ? currentIndex : currentIndex - 1);
let cardPlayers = []; // Spieler auf der sichtbaren Karte
let finished = false;
let shownText = null; // Vorlage der sichtbaren Karte, null bei Spielen mit eigenem Ablauf, am Ende einer Trinkregel und am Spielende
let missionPlayer = null; // Wer den Geheimauftrag dieser Runde hat
let rulePlayers = []; // Wer in der Trinkregel dieser Runde steht, wird an ihrem Ende noch einmal genannt
let receivedPlayers = null; // Wer im ersten Spiel steht, wenn die Runde von einem anderen Handy kommt
let minigame = null; // Spiel mit eigenem Ablauf: 'ready' bis zum ersten Tippen, dann 'running', danach null

// Zurückblättern: schon gezeigte Karten in ihrem letzten Zustand
const pastCards = [];
const MAX_PAST_CARDS = 40; // Einzelne Spiele haben kein Ende, und Zeichnungen brauchen viel Speicher
let pastIndex = null; // Welche davon gerade zu sehen ist, null bei der aktuellen Karte
let currentCard = null; // Die aktuelle Karte, solange eine alte zu sehen ist

// Textkarte mit den ausgelosten Spielern anzeigen
function showCardText(text) {
    shownText = text;
    const { title, task } = splitTitle(adaptRule(text, players.length));
    showTask(activityContainer, title, replacePlaceholders(task, cardPlayers));
}

// Was unter dem Text einer Karte steht: Münze, Countdown oder Stoppuhr
function addTools(card) {
    if (card.coin) addCoin(activityContainer);
    if (card.seconds || card.stopwatch) addCardTimer(activityContainer, card.seconds);
}

// Textkarte noch einmal anzeigen, nachdem sich die Spieler geändert haben
function refreshCardText(card) {
    resetCardTimer();
    showCardText(shownText);
    if (card.thumbs && shownText !== card.text[1]) addThumbs(activityContainer, card.thumbs);
    addTools(card);
}

// Lücken im Text füllen und merken, was schon dran war, auch über mehrere Runden
function fillCardText(card) {
    // Was in dieser Runde als eigene Karte vorkommt, soll nicht zusätzlich in einer Lücke stehen
    const roundIds = round.map(other => other.id);
    const otherCards = allCards.filter(other => !roundIds.includes(other.id));
    const { text, used } = fillBlanks(card, otherCards, session.usedOptions.load());
    session.usedOptions.save(used);
    return text;
}

// Knöpfe an die sichtbare Karte anpassen. "Weiter" und "Zurück" behalten ihren Platz auch
// unsichtbar, damit nichts springt und niemand daneben tippt.
function updateControls() {
    const lookingBack = pastIndex !== null;
    nextButton.classList.toggle('invisible', !lookingBack && minigame !== null);
    nextButton.textContent = finished && !lookingBack ? 'Neues Spiel starten' : 'Weiter';
    previousButton.classList.toggle('invisible', !lookingBack && minigame === 'running');
    previousButton.disabled = lookingBack ? pastIndex === 0 : pastCards.length === 0;
    playersButton.classList.toggle('d-none', lookingBack || minigame !== null);
    handoverButton.classList.toggle('d-none', lookingBack || minigame === 'running');
}

function setMinigame(state) {
    minigame = state;
    updateControls();
}

// Die Elemente selbst aufheben statt einer Kopie: So bleiben Zeichnungen erhalten,
// und die Knöpfe eines noch nicht begonnenen Spiels funktionieren weiter.
const captureCard = () => ({
    elements: [...activityContainer.childNodes],
    exploded: activityContainer.classList.contains('bomb-exploded')
});

function restoreCard({ elements, exploded }) {
    activityContainer.replaceChildren(...elements);
    activityContainer.classList.toggle('bomb-exploded', exploded);
}

function goBack() {
    resetCardTimer();
    if (pastIndex === null) {
        currentCard = captureCard();
        pastIndex = pastCards.length;
    }
    pastIndex--;
    restoreCard(pastCards[pastIndex]);
    updateControls();
    window.scrollTo(0, 0);
}

function goForward() {
    resetCardTimer();
    if (pastIndex !== null) {
        pastIndex++;
        const isCurrent = pastIndex === pastCards.length;
        restoreCard(isCurrent ? currentCard : pastCards[pastIndex]);
        if (isCurrent) pastIndex = null;
        updateControls();
    } else if (finished) {
        startNextRound();
        return;
    } else {
        // Frühere Karten sind nur zum Ansehen: Der Wurf bleibt stehen, der Knopf zum Werfen verschwindet
        activityContainer.querySelector('.coin-action')?.remove();
        pastCards.push(captureCard());
        if (pastCards.length > MAX_PAST_CARDS) pastCards.shift();
        showNextCard();
    }
    window.scrollTo(0, 0);
}

// Link zu einem Spiel mit den aktuellen Spielern
function gameUrl() {
    const params = new URLSearchParams();
    players.forEach((player, index) => params.append(`player${index + 1}`, player));
    if (tableMode) params.append('mode', 'tisch');
    if (game) params.append('game', game.id);
    return `game.html?${params}`;
}

// Mit diesen Spielern und Einstellungen sind Startseite und Namenseingabe nach "Beenden" vorausgefüllt
function rememberGroup() {
    session.names.save(players);
    session.settings.save({ players: String(players.length), mode: tableMode ? 'tisch' : 'platz', game: game ? game.id : '' });
}

// Nach jeder Änderung an players: kommende Karten anpassen und den Link aktualisieren,
// damit die Änderung auch ein Neuladen der Seite übersteht
function applyPlayerChange() {
    // Bei currentStep 1 ist die sichtbare Karte noch nicht zu Ende
    const nextIndex = currentIndex + currentStep;
    const settings = roundSettings();
    round = game
        ? adaptGameRound(round, nextIndex, allCards, game, settings)
        : adaptRound(round, nextIndex, allCards, settings);
    history.replaceState(null, '', gameUrl());
    rememberGroup();
}

// Eine Abstimmung hat zu zweit eine andere Regel
function refreshRule() {
    const card = round[visibleIndex()];
    if (card.category === 'vote') refreshCardText(card);
}

export function addPlayer(name) {
    // Wer später kommt, startet mit der niedrigsten Anzahl, sonst käme die Person ständig dran
    mentions.set(name, Math.min(...mentions.values()));
    players.push(name);
    applyPlayerChange();
    if (shownText !== null) refreshRule();
}

export function removePlayer(name) {
    players.splice(players.indexOf(name), 1);
    mentions.delete(name);
    applyPlayerChange();

    if (shownText === null) return;
    const visibleCard = round[visibleIndex()];
    if (players.length < (visibleCard.minPlayers || 0)) {
        skipVisibleCard();
        return;
    }

    refreshRule();

    // Steht die Person auf der sichtbaren Karte, springt jemand anderes ein
    const position = cardPlayers.indexOf(name);
    if (position === -1) return;
    const substitute = drawSubstitute();
    if (substitute !== undefined) {
        cardPlayers[position] = substitute;
        refreshCardText(visibleCard);
        return;
    }

    skipVisibleCard();
}

// Weiter zur nächsten Karte, weil für die sichtbare zu wenige Spieler übrig sind
function skipVisibleCard() {
    currentIndex += currentStep;
    currentStep = 0;
    showNextCard();
}

function showEnd() {
    finished = true;
    shownText = null;
    showText(activityContainer, 'Das Spiel ist vorbei! Prost!');
    addParagraph(activityContainer, 'Anderes Handy dran? Tippt oben auf das QR-Symbol.', 'mt-3 mb-0');
    updateControls();
}

// Karten, die bei jedem Mal andere Einträge aus ihrer Liste zeigen, zum Beispiel "Falsche Antwort"
function drawItems(card) {
    const drawn = drawCards(card.items.map(id => ({ id })), card.itemsShown, session.usedOptions.load());
    session.usedOptions.save(mergePlayedIds(drawn, session.usedOptions.load()));
    return drawn.map(item => item.id);
}

// Spiele mit eigenem Ablauf. "Weiter" und "Spieler ändern" erscheinen erst danach
function showMinigame(card) {
    shownText = null;
    setMinigame('ready');
    const isMissionEnd = card.category === 'geheimauftragEnde';
    const drawn = isMissionEnd ? [missionPlayer] : drawPlayers();
    if (card.category === 'geheimauftrag') [missionPlayer] = drawn;
    cardPlayers = drawn;

    const shownCard = card.itemsShown ? { ...card, items: drawItems(card) } : card;
    startMinigame(activityContainer, shownCard, { drawn, players }, () => setMinigame(null));
}

// Nächste Karte anzeigen oder den zweiten Text der aktuellen
function showNextCard() {
    resetCardTimer();
    activityContainer.classList.remove('bomb-exploded');
    if (game && currentIndex >= round.length) {
        // Einzelne Spiele gehen weiter, bis jemand auf "Beenden" tippt
        const settings = roundSettings();
        round.push(...drawGameCards(allCards, game, settings, round.at(-1)?.category));
    }
    if (currentIndex >= round.length) {
        showEnd();
        return;
    }

    const card = round[currentIndex];
    if (card.category === 'geheimauftragEnde' && !players.includes(missionPlayer)) {
        currentIndex++; // Die Person mit dem Auftrag spielt nicht mehr mit
        showNextCard();
        return;
    }
    if (card.category === 'drinkRuleFinished' && rulePlayers.length > 0 && !rulePlayers.some(player => players.includes(player))) {
        currentIndex++; // Die Person mit der Trinkregel spielt nicht mehr mit
        showNextCard();
        return;
    }
    if (currentStep === 1) {
        currentStep = 0;
        currentIndex++;
        showCardText(card.text[1]);
        updateControls();
        return;
    }

    // Sofort merken, damit die Karte auch nach einem Abbruch der Runde als gespielt gilt
    playedIds = mergePlayedIds([card], playedIds);
    session.playedIds.save(playedIds);
    session.recentGames.save(rememberGame(card, session.recentGames.load()));

    if (card.multiStep) {
        currentStep = 1;
    } else {
        currentIndex++;
    }

    if (isMinigame(card)) {
        showMinigame(card);
    } else if (card.category === 'drinkRuleFinished') {
        cardPlayers = rulePlayers;
        showCardText(card.text[0]);
        shownText = null; // Für die genannte Person soll hier niemand einspringen
    } else {
        cardPlayers = drawPlayers();
        if (card.category === 'drinkRules') rulePlayers = cardPlayers;
        showCardText(fillCardText(card));
        if (card.thumbs) addThumbs(activityContainer, card.thumbs);
        addTools(card);
    }
    updateControls();
}

// Dialog mit dem QR-Code. Ein Spiel, das noch niemand begonnen hat, geht mit auf das andere Handy,
// jede andere sichtbare Karte spielt die Gruppe hier zu Ende.
function openHandover() {
    const isReady = minigame === 'ready';
    const cards = round.slice(isReady ? currentIndex - 1 : currentIndex + currentStep);
    let hint = 'Spielt diese Karte noch hier zu Ende. Das andere Handy macht mit der nächsten weiter.';
    if (isReady) hint = 'Das andere Handy macht mit genau diesem Spiel weiter.';
    if (cards.length === 0 && !game) hint = 'Das andere Handy startet eine neue Runde mit euch und lässt weg, was schon dran war.';

    showHandover(document.getElementById('handoverContent'), {
        players,
        cards: allCards,
        hint,
        round: cards.length === 0 ? null : {
            cards,
            mentions: players.map(player => mentions.get(player)),
            rulePlayers,
            missionPlayers: missionPlayer === null ? null : [missionPlayer],
            nextPlayers: isReady ? cardPlayers : null
        }
    });
}

// Setzt eine Runde fort, die auf einem anderen Handy begonnen hat
function continueRound(received) {
    round = received.cards;
    players.forEach((player, i) => mentions.set(player, received.mentions[i]));
    rulePlayers = received.rulePlayers || [];
    missionPlayer = received.missionPlayers?.[0] ?? null;
    receivedPlayers = received.nextPlayers;
}

function startNextRound() {
    window.location.href = gameUrl();
}

// Karten holen, Runde zusammenstellen und erste Karte anzeigen
async function startGame() {
    nextButton.disabled = true;
    showText(activityContainer, 'Karten werden geladen …');
    allCards = await getCards('../activities/');
    nextButton.disabled = false;

    if (allCards.length === 0) {
        showText(activityContainer, 'Die Karten konnten nicht geladen werden. Prüfe deine Internetverbindung.');
        nextButton.textContent = 'Nochmal versuchen';
        nextButton.addEventListener('click', () => window.location.reload());
        return;
    }

    const settings = roundSettings();
    const started = session.startedRound.load();
    session.startedRound.clear();
    if (started?.link === String(new URLSearchParams(window.location.search))) {
        continueRound(started.round);
    } else {
        round = game ? drawGameCards(allCards, game, settings) : createRound(allCards, settings);
    }
    nextButton.addEventListener('click', goForward);
    previousButton.addEventListener('click', goBack);
    playersButton.disabled = false;
    handoverButton.disabled = false;
    showNextCard();
    receivedPlayers = null;
}

// Ab dem ersten Tippen in einem Spiel laufen Zeiten und Geheimnisse, dann gibt es kein Zurückblättern mehr.
// In der Capture-Phase, damit ein Spiel sich danach noch selbst beenden kann.
activityContainer.addEventListener('click', event => {
    if (minigame === 'ready' && event.target.closest('button')) setMinigame('running');
}, true);

document.getElementById('handoverModal').addEventListener('show.bs.modal', openHandover);
emphasizeNames(players);
keepScreenOn();
rememberGroup();
startGame();

// Bestätigung für "Beenden"
document.getElementById('quitButton').addEventListener('click', event => {
    event.preventDefault();
    if (confirm('Möchtest du wirklich zum Start zurückkehren? Das Spiel wird beendet.')) {
        window.location.href = '../index.html';
    }
});
