// Ablauf des Spiels: Karten der Reihe nach anzeigen und auf Änderungen der Spieler reagieren

import { getCards } from './cards.js';
import { adaptRound, createRound, fillBlanks, mergePlayedIds, replacePlaceholders, shuffle } from './deck.js';
import { startBomb, startImposter } from './minigames.js';
import * as session from './session.js';
import { showText } from './view.js';

// URL-Parameter auslesen und Spielernamen speichern
const urlParams = new URLSearchParams(window.location.search);
export const players = []; // In Sitzreihenfolge
urlParams.forEach((value, key) => {
    if (key.startsWith('player')) players.push(value);
});
const tableMode = urlParams.get('mode') === 'tisch';
const playedIds = session.playedIds.load();

const activityContainer = document.getElementById('activityContainer');
const nextButton = document.getElementById('nextButton');
const playersButton = document.getElementById('playersButton');

// Falls keine Spieler verfügbar, breche sofort ab
if (players.length === 0) {
    document.body.innerHTML = '<div class="alert alert-danger">Keine Spieler übergeben!</div>';
    throw new Error('Keine Spieler übergeben');
}

// Funktion, um Spieler zufällig auszuwählen
function getRandomPlayers(count) {
    return shuffle(players).slice(0, count);
}

// Karten dieser Runde und wo wir gerade stehen
let allCards = [];
let round = [];
let currentIndex = 0;
let currentStep = 0; // 1, solange der zweite Text der sichtbaren Karte noch fehlt
let cardPlayers = []; // Spieler auf der sichtbaren Karte
let finished = false;
let shownText = null; // Vorlage der sichtbaren Karte, null bei Bombe, Imposter und Spielende

// Textkarte mit den ausgelosten Spielern anzeigen
function showCardText(text) {
    shownText = text;
    showText(activityContainer, replacePlaceholders(text, cardPlayers));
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

function setButtonsVisible(visible) {
    nextButton.classList.toggle('d-none', !visible);
    playersButton.classList.toggle('d-none', !visible);
}

// Link zu einem Spiel mit den aktuellen Spielern
function gameUrl() {
    const params = new URLSearchParams();
    players.forEach((player, index) => params.append(`player${index + 1}`, player));
    if (tableMode) params.append('mode', 'tisch');
    return `game.html?${params}`;
}

// Nach jeder Änderung an players: kommende Karten anpassen und den Link aktualisieren,
// damit die Änderung auch ein Neuladen der Seite übersteht
function applyPlayerChange() {
    // Bei currentStep 1 ist die sichtbare Karte noch nicht zu Ende
    round = adaptRound(round, currentIndex + currentStep, allCards, {
        playerCount: players.length,
        tableMode,
        playedIds
    });
    history.replaceState(null, '', gameUrl());
}

export function addPlayer(name) {
    players.push(name);
    applyPlayerChange();
}

export function removePlayer(name) {
    players.splice(players.indexOf(name), 1);
    applyPlayerChange();

    // Steht die Person auf der sichtbaren Karte, springt jemand anderes ein
    const position = cardPlayers.indexOf(name);
    if (shownText === null || position === -1) return;
    const [substitute] = shuffle(players.filter(player => !cardPlayers.includes(player)));
    if (substitute !== undefined) {
        cardPlayers[position] = substitute;
        showCardText(shownText);
        return;
    }

    // Zu wenige Spieler für diese Karte, also weiter zur nächsten
    currentIndex += currentStep;
    currentStep = 0;
    showNextCard();
}

function showEnd() {
    finished = true;
    shownText = null;
    showText(activityContainer, 'Das Spiel ist vorbei! Prost!');
    nextButton.textContent = 'Neues Spiel starten';
}

// Bombe und Imposter haben einen eigenen Ablauf. "Weiter" und "Spieler ändern" erscheinen erst danach
function showMinigame(card) {
    shownText = null;
    setButtonsVisible(false);
    const onDone = () => setButtonsVisible(true);
    if (card.category === 'bombe') {
        startBomb(activityContainer, card, getRandomPlayers(1)[0], onDone);
    } else {
        startImposter(activityContainer, card, players, onDone);
    }
}

// Nächste Karte anzeigen oder den zweiten Text der aktuellen
function showNextCard() {
    activityContainer.classList.remove('bomb-exploded');
    if (currentIndex >= round.length) {
        showEnd();
        return;
    }

    const card = round[currentIndex];
    if (currentStep === 1) {
        currentStep = 0;
        currentIndex++;
        showCardText(card.text[1]);
        return;
    }

    if (card.multiStep) {
        currentStep = 1;
    } else {
        currentIndex++;
    }

    if (card.category === 'bombe' || card.category === 'imposter') {
        showMinigame(card);
    } else {
        cardPlayers = getRandomPlayers(card.playersNeeded);
        showCardText(fillCardText(card));
    }
}

function startNextRound() {
    session.playedIds.save(mergePlayedIds(round, playedIds));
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

    round = createRound(allCards, { playerCount: players.length, tableMode, playedIds });
    nextButton.addEventListener('click', () => (finished ? startNextRound() : showNextCard()));
    playersButton.disabled = false;
    showNextCard();
}

startGame();

// Bestätigung für "Zurück zum Start"
document.getElementById('backButton').addEventListener('click', event => {
    event.preventDefault();
    if (confirm('Möchtest du wirklich zum Start zurückkehren? Das Spiel wird beendet.')) {
        window.location.href = '../index.html';
    }
});
