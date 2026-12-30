// Seite „Spielfortschritt“: zeigt, wie viele Karten schon gespielt sind, und setzt sie auf Wunsch zurück

import { getCardsWithStatus } from './cards.js';
import { countProgress, forgetCategories } from './progress.js';
import * as session from './session.js';

const element = id => document.getElementById(id);
const modal = element('resetModal');
const formatNumber = number => number.toLocaleString('de-DE');

function create(tag, className, text = '') {
    const node = document.createElement(tag);
    node.className = className;
    node.textContent = text;
    return node;
}

const loadProgress = () => ({
    playedIds: session.playedIds.load(),
    usedOptions: session.usedOptions.load(),
    playerHistory: session.playerHistory.load()
});

function createBar({ played, count }) {
    const bar = create('div', 'progress-line');
    const fill = create('div', '');
    fill.style.width = `${100 * played / count}%`;
    bar.append(fill);
    return bar;
}

// Bezeichnung links, Zahl rechts, Balken darunter
function createRow(tag, className, part, text) {
    const row = create(tag, className);
    row.append(create('span', 'progress-label', part.label), create('span', 'progress-number', text), createBar(part));
    return row;
}

function createGroup(group, isOpen) {
    const details = create('details', 'progress-group');
    details.name = 'group'; // Immer nur eine Gruppe ist offen
    details.dataset.label = group.label;
    details.open = isOpen;
    details.append(createRow('summary', 'progress-row', group, `${group.played} von ${group.count}`));
    for (const game of group.games) {
        const text = game.played === game.count ? `alle ${game.count} gespielt` : `${game.played} von ${game.count}`;
        details.append(createRow('div', 'progress-row progress-game', game, text));
    }
    if (group.played > 0) {
        const button = create('button', 'btn btn-link w-100', 'Nur diese Gruppe zurücksetzen');
        button.type = 'button';
        button.addEventListener('click', () => askReset(group.label, group.played, () => {
            const { playedIds, usedOptions, playerHistory } = forgetCategories(group.categories, cards, loadProgress());
            session.playedIds.save(playedIds);
            session.usedOptions.save(usedOptions);
            session.playerHistory.save(playerHistory);
        }));
        details.append(button);
    }
    return details;
}

let cards = [];
let confirmReset = null; // Was beim Bestätigen der Nachfrage zurückgesetzt wird

function showProgress() {
    const progress = countProgress(cards, loadProgress());
    const openGroup = document.querySelector('.progress-group[open]')?.dataset.label;
    element('progressPlayed').textContent = formatNumber(progress.played);
    element('progressCount').textContent = `von ${formatNumber(progress.count)} Karten gespielt`;
    element('progressBar').replaceChildren(createBar(progress));
    element('progressGroups').replaceChildren(...progress.groups.map(group => createGroup(group, group.label === openGroup)));

    // Nach dem gemerkten Stand statt nach der Zahl: Spiele wie Mäxchen zählen nicht mit, lassen sich aber zurücksetzen
    const hasPlayed = Object.values(loadProgress()).some(stored => Object.keys(stored).length > 0);
    element('resetArea').classList.toggle('d-none', !hasPlayed);
    element('nothingPlayed').classList.toggle('d-none', hasPlayed);
    element('progress').classList.remove('d-none');
}

function describePlayed(played) {
    if (played === 0) return 'Alle Karten gelten'; // Nur Spiele gespielt, die nicht mitzählen, zum Beispiel Mäxchen
    return played === 1 ? 'Die gespielte Karte gilt' : `Die ${formatNumber(played)} gespielten Karten gelten`;
}

function askReset(label, played, reset) {
    confirmReset = reset;
    element('resetModalTitle').textContent = `${label} zurücksetzen?`;
    element('resetModalText').textContent = `${describePlayed(played)} dann wieder als neu. Das lässt sich nicht rückgängig machen.`;
    bootstrap.Modal.getOrCreateInstance(modal).show();
}

element('resetAllButton').addEventListener('click', () => {
    askReset('Alles', countProgress(cards, loadProgress()).played, session.forgetProgress);
});

element('confirmResetButton').addEventListener('click', () => {
    confirmReset();
    showProgress();
    bootstrap.Modal.getOrCreateInstance(modal).hide();
});

const loaded = await getCardsWithStatus('../activities/');
cards = loaded.cards;
if (loaded.complete) { // Sonst wären die Zahlen falsch, und eine Gruppe ließe sich nur teilweise zurücksetzen
    showProgress();
    window.addEventListener('pageshow', showProgress); // Auch beim Zurückgehen aus dem Spiel
} else {
    element('loadError').classList.remove('d-none');
}
