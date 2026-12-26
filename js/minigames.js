// Bombe und Imposter, dazu die Liste aller Spielarten mit eigenem Ablauf statt nur einem Kartentext.
// Jedes Spiel bekommt den Container, die Karte und { drawn, players }: die ausgelosten Personen und alle in
// Sitzreihenfolge. Es ruft onDone auf, sobald es normal weitergehen darf.

import { QUIZ_CATEGORIES } from './deck.js';
import { startBoeseSechs, startMaexchen } from './dice.js';
import { startDrawing } from './drawing.js';
import { startFalscheAntwort, startMission, startMissionEnd, startScale, startTaboo, startWhoAmI } from './phonegames.js';
import { startQuiz } from './quiz.js';
import { createAudio, playExplosion, playTick } from './sound.js';
import { addButton, addParagraph, passPhoneTo, showText } from './view.js';

// --- Bombe ---

const BOMB_MIN_SECONDS = 15;
const BOMB_MAX_SECONDS = 45;

function startBomb(container, activity, { drawn: [starter] }, onDone) {
    showText(container, `Bombe! Kategorie: ${activity.bombText}`);
    addParagraph(container, `${starter} beginnt. Nenne etwas Passendes und gib das Handy schnell weiter. ` +
        'Nichts darf doppelt genannt werden. Wer das Handy hält, wenn es knallt, trinkt 3 Schlücke.', 'mt-3 mb-0');
    addButton(container, 'Bombe zünden', () => {
        const audio = createAudio();

        showText(container, activity.bombText);
        addParagraph(container, '💣', 'bomb mb-0');
        container.classList.add('bomb-ticking');

        // Gleichmäßiges Ticken, damit niemand den Knall vorhersehen kann
        playTick(audio);
        const ticking = setInterval(() => playTick(audio), 600);
        const seconds = BOMB_MIN_SECONDS + Math.random() * (BOMB_MAX_SECONDS - BOMB_MIN_SECONDS);

        setTimeout(() => {
            clearInterval(ticking);
            playExplosion(audio);
            if (navigator.vibrate) navigator.vibrate(800);
            container.classList.remove('bomb-ticking');
            container.classList.add('bomb-exploded');
            showText(container, 'BUMM!');
            addParagraph(container, 'Wer das Handy gerade hält, trinkt 3 Schlücke.', 'mt-3 mb-0');

            // Kurz warten, damit beim Weitergeben niemand aus Versehen weitertippt
            setTimeout(() => {
                if (audio) audio.close();
                onDone();
            }, 1500);
        }, seconds * 1000);
    });
}

// --- Imposter ---

function startImposter(container, activity, { players: playersInOrder }, onDone) {
    const imposter = playersInOrder[Math.floor(Math.random() * playersInOrder.length)];
    const starter = playersInOrder[Math.floor(Math.random() * playersInOrder.length)];

    function askForPlayer(index) {
        if (index === playersInOrder.length) {
            showDiscussion();
            return;
        }
        const player = playersInOrder[index];
        passPhoneTo(container, player, 'zeigen', () => showSecret(index));
    }

    function showSecret(index) {
        if (playersInOrder[index] === imposter) {
            showText(container, 'Du bist der Imposter!');
            addParagraph(container, `Thema: ${activity.topic}. Das Wort kennst du nicht. Lass dir nichts anmerken.`, 'mt-3 mb-0');
        } else {
            showText(container, activity.word);
            addParagraph(container, `Thema: ${activity.topic}. Merk dir das Wort und verrate es nicht.`, 'mt-3 mb-0');
        }
        addButton(container, 'Gemerkt, verdecken', () => askForPlayer(index + 1));
    }

    function showDiscussion() {
        showText(container, 'Findet den Imposter!');
        addParagraph(container, `Das Handy geht zurück an den Spielleiter. ${starter} beginnt. Reihum sagt jeder ein Wort, ` +
            'das zum geheimen Wort passt. Danach zeigen alle auf 3 auf die Person, die sie verdächtigen.', 'mt-3 mb-0');
        addButton(container, 'Auflösen', showSolution);
    }

    function showSolution() {
        showText(container, `${imposter} war der Imposter!`);
        addParagraph(container, `Das Wort war: ${activity.word}`, 'mt-3 fw-bold');
        addParagraph(container, 'Habt ihr mehrheitlich richtig getippt, trinkt der Imposter 3 Schlücke. ' +
            'Sonst trinken alle anderen 2 Schlücke.', 'mb-0');
        onDone();
    }

    showText(container, 'Imposter!');
    addParagraph(container, 'Alle sehen gleich heimlich dasselbe Wort, nur eine Person nicht. ' +
        'Das Handy geht einmal reihum.', 'mt-3 mb-0');
    addButton(container, 'Los geht\'s', () => askForPlayer(0));
}

// --- Alle Spielarten nach Kategorie ---

const MINIGAMES = {
    bombe: startBomb,
    imposter: startImposter,
    handyBoeseSechs: startBoeseSechs,
    handyMaexchen: startMaexchen,
    handyMalen: startDrawing,
    handySkala: startScale,
    handyVerboten: startTaboo,
    handyWerBinIch: startWhoAmI,
    geheimauftrag: startMission,
    geheimauftragEnde: startMissionEnd,
    falscheAntwort: startFalscheAntwort,
    ...Object.fromEntries(QUIZ_CATEGORIES.map(category => [category, startQuiz]))
};

export const isMinigame = card => card.category in MINIGAMES;

export const startMinigame = (container, card, people, onDone) =>
    MINIGAMES[card.category](container, card, people, onDone);
