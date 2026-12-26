// Handyspiele, bei denen eine Person etwas sieht, das andere nicht sehen: Verbotene Wörter, Skala, Wer bin ich?,
// Geheimauftrag. Dazu "Falsche Antwort". Aufruf und onDone wie in js/minigames.js beschrieben.

import { startCountdown } from './timer.js';
import {
    addButton, addChoices, addList, addParagraph, passPhoneTo, READER_HINT, showText
} from './view.js';

const joinNames = names => names.join(' und ');

// --- Verbotene Wörter ---

const TABOO_SECONDS = 30;

export function startTaboo(container, card, { drawn }, onDone) {
    const [explainer, ...guessers] = drawn;

    function showWord() {
        showText(container, card.word);
        addParagraph(container, 'Verboten sind:', 'mt-3 mb-0');
        addList(container, card.items);
        addButton(container, `Los, ${TABOO_SECONDS} Sekunden!`, explain);
    }

    function explain() {
        showText(container, card.word);
        const time = addParagraph(container, '', 'countdown mb-0');
        addList(container, card.items);
        const stop = startCountdown(time, TABOO_SECONDS, () => showResult('Die Zeit ist um!', false));
        addChoices(container, [{ label: 'Erraten!', value: true }, { label: 'Verbotenes Wort', value: false }], guessed => {
            stop();
            showResult(guessed ? 'Erraten!' : 'Verbotenes Wort gesagt!', guessed);
        });
    }

    function showResult(title, guessed) {
        showText(container, title);
        addParagraph(container, `Gesucht war: ${card.word}`, 'fs-5 mt-3 mb-0');
        const everyone = `${drawn.slice(0, -1).join(', ')} und ${drawn.at(-1)}`;
        addParagraph(container, `${everyone} ${guessed ? 'verteilen' : 'trinken'} je 2 Schlücke.`, 'mt-3 mb-0');
        onDone();
    }

    showText(container, 'Verbotene Wörter!');
    addParagraph(container, `${explainer} erklärt, ${joinNames(guessers)} ${guessers.length > 1 ? 'raten' : 'rät'}.`, 'fs-5 mt-3 mb-0');
    addParagraph(container, 'Wer rät, schaut weg. Alle anderen schauen mit aufs Handy und passen auf, ' +
        'dass kein verbotenes Wort fällt.', 'mt-3 mb-0');
    addButton(container, 'Begriff zeigen', showWord);
}

// --- Skala ---

const SCALE_MAX = 10;
const scaleNumbers = Array.from({ length: SCALE_MAX }, (_, i) => i + 1);

export function startScale(container, card, { drawn: [player] }, onDone) {
    // Nicht die Zahl aus dem Beispiel, sonst wäre die Antwort schon verraten
    const options = scaleNumbers.filter(number => number !== card.exampleNumber);
    const secret = options[Math.floor(Math.random() * options.length)];

    function addScale() {
        if (card.topic) addParagraph(container, card.topic, 'fs-5 mt-3 mb-0');
        addList(container, [`1: ${card.low}`, `${SCALE_MAX}: ${card.high}`]);
    }

    function showSecret() {
        showText(container, `Deine geheime Zahl: ${secret}`);
        addScale();
        addParagraph(container, 'Denk dir ein Beispiel aus, das genau zu deiner Zahl passt. ' +
            `So könnte es klingen: „${card.example.replace(/[„“]/g, '')}“ wäre etwa eine ${card.exampleNumber}.`, 'mt-3 mb-0');
        addButton(container, 'Gemerkt, verdecken', showGuess);
    }

    function showGuess() {
        showText(container, `${player} nennt ein Beispiel`);
        addScale();
        addParagraph(container, 'Alle anderen einigen sich: Welche Zahl ist gemeint?', 'mt-3 mb-0');
        addChoices(container, scaleNumbers.map(number => ({ label: number, value: number })), showResult);
    }

    function showResult(guess) {
        const distance = Math.abs(guess - secret);
        showText(container, `Die Zahl war ${secret}!`);
        addParagraph(container, `Ihr habt ${guess} getippt.`, 'fs-5 mt-3 mb-0');
        addParagraph(container, distance <= 1
            ? `${distance === 0 ? 'Genau richtig' : 'Nur 1 daneben'}: ${player} verteilt 3 Schlücke.`
            : `${distance} daneben: Alle trinken 1 Schluck.`, 'mt-3 mb-0');
        onDone();
    }

    passPhoneTo(container, player, 'Skala zeigen', showSecret);
}

// --- Wer bin ich? ---

export function startWhoAmI(container, card, { drawn: [player] }, onDone) {
    function countDown() {
        showText(container, 'Handy an die Stirn!');
        startCountdown(addParagraph(container, '', 'countdown mb-0'), 3, showName, { silent: true });
    }

    function showName() {
        showText(container, card.word);
        container.firstElementChild.classList.add('forehead');
        addParagraph(container, 'Beantwortet fünf Fragen nur mit Ja oder Nein. Danach tippt jemand anderes hier:', 'mt-3 mb-0');
        addButton(container, 'Name verdecken', askForGuess);
    }

    function askForGuess() {
        showText(container, `${player}, wer bist du?`);
        addParagraph(container, 'Du hast genau einen Tipp.', 'mt-3 mb-0');
        addButton(container, 'Auflösen', () => {
            showText(container, card.word);
            addParagraph(container, 'Richtig: 4 Schlücke verteilen. Falsch: 2 Schlücke trinken.', 'mt-3 mb-0');
            onDone();
        });
    }

    showText(container, `Wer bin ich? ${player} ist dran`);
    addParagraph(container, `Bereich: ${card.topic} (${card.status})`, 'fs-5 mt-3 mb-0');
    addParagraph(container, 'Du bist jemand Berühmtes. Tippe auf Start und halte dir das Handy so an die Stirn, dass alle anderen ' +
        'den Bildschirm sehen. Stelle fünf Fragen, die man mit Ja oder Nein beantworten kann.', 'mt-3 mb-0');
    addButton(container, 'Start', countDown);
}

// --- Geheimauftrag ---

export function startMission(container, card, { drawn: [player] }, onDone) {
    function showMission() {
        showText(container, card.mission);
        addParagraph(container, 'Das ist dein Geheimauftrag. Du hast fünf Karten lang Zeit, lass dir nichts anmerken.', 'mt-3 mb-0');
        addButton(container, 'Gemerkt, verdecken', () => {
            showText(container, 'Der Geheimauftrag läuft!');
            addParagraph(container, 'Gib das Handy zurück. Das Spiel geht normal weiter, in fünf Karten wird aufgelöst.', 'mt-3 mb-0');
            onDone();
        });
    }

    passPhoneTo(container, player, 'Auftrag zeigen', showMission);
}

export function startMissionEnd(container, card, { drawn: [player] }, onDone) {
    showText(container, `Der Geheimauftrag von ${player} war:`);
    addParagraph(container, card.mission, 'fs-5 mt-3 mb-0');
    addParagraph(container, 'Geschafft und nicht aufgefallen: 4 Schlücke verteilen. Sonst: 2 Schlücke trinken. ' +
        'Im Zweifel entscheidet die Runde.', 'mt-3 mb-0');
    onDone();
}

// --- Falsche Antwort ---

export function startFalscheAntwort(container, card, { drawn: [player] }, onDone) {
    showText(container, `Falsche Antwort! ${player} ist dran`);
    addParagraph(container, `${READER_HINT} Sie stellt schnell fünf Fragen. Jede Antwort muss sofort kommen und falsch sein.`, 'mt-3 mb-0');
    addButton(container, 'Fragen zeigen', () => {
        showText(container, `Fragen an ${player}`);
        addList(container, card.items, true);
        addParagraph(container, 'Richtig geantwortet oder länger als 2 Sekunden gezögert: 2 Schlücke trinken. ' +
            'Alle fünf geschafft: 3 Schlücke verteilen.', 'mt-3 mb-0');
        onDone();
    });
}
