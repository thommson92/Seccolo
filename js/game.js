// Ablauf des Spiels: Karten der Reihe nach anzeigen und auf Änderungen der Spieler reagieren

import { getCards } from './cards.js';
import {
    adaptRound, createRound, drawCards, fillBlanks, mergePlayedIds, pickPlayers, playersOnCard, replacePlaceholders
} from './deck.js';
import { isMinigame, startMinigame } from './minigames.js';
import * as session from './session.js';
import { addThumbs, showText } from './view.js';
import { keepScreenOn } from './wakelock.js';

// URL-Parameter auslesen und Spielernamen speichern
const urlParams = new URLSearchParams(window.location.search);
export const players = []; // In Sitzreihenfolge
urlParams.forEach((value, key) => {
    if (key.startsWith('player')) players.push(value);
});
const tableMode = urlParams.get('mode') === 'tisch';
let playedIds = session.playedIds.load();

const activityContainer = document.getElementById('activityContainer');
const nextButton = document.getElementById('nextButton');
const playersButton = document.getElementById('playersButton');

// Falls keine Spieler verfügbar, breche sofort ab
if (players.length === 0) {
    document.body.innerHTML = '<div class="alert alert-danger">Keine Spieler übergeben!</div>';
    throw new Error('Keine Spieler übergeben');
}

// Wie oft jede Person in dieser Runde schon genannt wurde
const mentions = new Map(players.map(player => [player, 0]));

// Lost Spieler für eine Karte aus und zählt sie mit, damit alle etwa gleich oft drankommen
function drawPlayers(count, candidates = players) {
    const drawn = pickPlayers(candidates, count, mentions);
    drawn.forEach(player => mentions.set(player, mentions.get(player) + 1));
    return drawn;
}

// Karten dieser Runde und wo wir gerade stehen
let allCards = [];
let round = [];
let currentIndex = 0;
let currentStep = 0; // 1, solange der zweite Text der sichtbaren Karte noch fehlt
let cardPlayers = []; // Spieler auf der sichtbaren Karte
let finished = false;
let shownText = null; // Vorlage der sichtbaren Karte, null bei Spielen mit eigenem Ablauf, am Ende einer Trinkregel und am Spielende
let missionPlayer = null; // Wer den Geheimauftrag dieser Runde hat
let rulePlayers = []; // Wer in der Trinkregel dieser Runde steht, wird an ihrem Ende noch einmal genannt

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
    // Wer später kommt, startet mit der niedrigsten Anzahl, sonst käme die Person ständig dran
    mentions.set(name, Math.min(...mentions.values()));
    players.push(name);
    applyPlayerChange();
}

export function removePlayer(name) {
    players.splice(players.indexOf(name), 1);
    mentions.delete(name);
    applyPlayerChange();

    if (shownText === null) return;
    const visibleCard = round[currentStep === 1 ? currentIndex : currentIndex - 1];
    if (players.length < (visibleCard.minPlayers || 0)) {
        skipVisibleCard();
        return;
    }

    // Steht die Person auf der sichtbaren Karte, springt jemand anderes ein
    const position = cardPlayers.indexOf(name);
    if (position === -1) return;
    const [substitute] = drawPlayers(1, players.filter(player => !cardPlayers.includes(player)));
    if (substitute !== undefined) {
        cardPlayers[position] = substitute;
        showCardText(shownText);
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
    nextButton.textContent = 'Neues Spiel starten';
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
    setButtonsVisible(false);
    const isMissionEnd = card.category === 'geheimauftragEnde';
    const drawn = isMissionEnd ? [missionPlayer] : drawPlayers(playersOnCard(card, players.length));
    if (card.category === 'geheimauftrag') [missionPlayer] = drawn;

    const shownCard = card.itemsShown ? { ...card, items: drawItems(card) } : card;
    startMinigame(activityContainer, shownCard, { drawn, players }, () => setButtonsVisible(true));
}

// Nächste Karte anzeigen oder den zweiten Text der aktuellen
function showNextCard() {
    activityContainer.classList.remove('bomb-exploded');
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
        return;
    }

    // Sofort merken, damit die Karte auch nach einem Abbruch der Runde als gespielt gilt
    playedIds = mergePlayedIds([card], playedIds);
    session.playedIds.save(playedIds);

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
        cardPlayers = drawPlayers(card.playersNeeded);
        if (card.category === 'drinkRules') rulePlayers = cardPlayers;
        showCardText(fillCardText(card));
        if (card.thumbs) addThumbs(activityContainer, card.thumbs);
    }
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

    round = createRound(allCards, { playerCount: players.length, tableMode, playedIds });
    nextButton.addEventListener('click', () => (finished ? startNextRound() : showNextCard()));
    playersButton.disabled = false;
    showNextCard();
}

keepScreenOn();
startGame();

// Bestätigung für "Zurück zum Start"
document.getElementById('backButton').addEventListener('click', event => {
    event.preventDefault();
    if (confirm('Möchtest du wirklich zum Start zurückkehren? Das Spiel wird beendet.')) {
        window.location.href = '../index.html';
    }
});
