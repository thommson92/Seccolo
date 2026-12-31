// Handyspiele, bei denen eine Person etwas sieht, das andere nicht sehen: Tabu, Geheime Zahl,
// Wer bin ich?, Geheimauftrag. Dazu "Falsche Antwort". Aufruf und onDone wie in js/minigames.js beschrieben.

import { startCountdown } from './timer.js';
import {
    addButton, addChoices, addList, addParagraph, passPhoneTo, showText
} from './view.js';

const joinNames = names => names.join(' und ');

// --- Tabu ---

const TABOO_SECONDS = 30;

export function startTaboo(container, card, { drawn }, onDone) {
    const [explainer, ...guessers] = drawn;

    function showWord() {
        showText(container, card.word);
        addParagraph(container, 'Diese Wörter sind tabu:', 'mt-3 mb-0');
        addList(container, card.items);
        addButton(container, `Los, ${TABOO_SECONDS} Sekunden!`, explain);
    }

    function explain() {
        showText(container, card.word);
        const time = addParagraph(container, '', 'countdown mb-0');
        addList(container, card.items);
        const stop = startCountdown(time, TABOO_SECONDS, () => showResult('Die Zeit ist um!', false));
        addChoices(container, [{ label: 'Erraten!', value: true }, { label: 'Tabuwort gesagt', value: false }], guessed => {
            stop();
            showResult(guessed ? 'Erraten!' : 'Tabuwort gesagt!', guessed);
        });
    }

    function showResult(title, guessed) {
        showText(container, title);
        addParagraph(container, `Gesucht war: ${card.word}`, 'fs-5 mt-3 mb-0');
        const everyone = `${drawn.slice(0, -1).join(', ')} und ${drawn.at(-1)}`;
        addParagraph(container, `${everyone} ${guessed ? 'verteilen' : 'trinken'} je 2 Schlücke.`, 'mt-3 mb-0');
        onDone();
    }

    showText(container, 'Tabu!');
    addParagraph(container, `${explainer} erklärt, ${joinNames(guessers)} ${guessers.length > 1 ? 'raten' : 'rät'}.`, 'fs-5 mt-3 mb-0');
    addParagraph(container, `${explainer} muss einen Begriff erklären, ohne den Begriff selbst oder eines der vier Tabuwörter zu sagen.`, 'mt-3 mb-0');
    addParagraph(container, 'Wer rät, schaut weg. Alle anderen schauen mit aufs Handy und passen auf, ' +
        'dass kein Tabuwort fällt.', 'mt-3 mb-0');
    addButton(container, 'Begriff zeigen', showWord);
}

// --- Geheime Zahl ---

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
        addParagraph(container, `Nenne den anderen gleich ein Beispiel, das für dich auf dieser Skala genau bei ${secret} liegt. ` +
            'Daraus müssen sie deine Zahl erraten. Die Zahl selbst verrätst du nicht.', 'mt-3');
        addParagraph(container, `So könnte es klingen: „${card.example.replace(/[„“]/g, '')}“ läge etwa bei ${card.exampleNumber}.`, 'mb-0');
        addButton(container, 'Gemerkt, verdecken', showGuess);
    }

    function showGuess() {
        showText(container, `${player}, nenne jetzt dein Beispiel!`);
        addScale();
        addParagraph(container, `Alle anderen: Wo liegt dieses Beispiel auf der Skala? Einigt euch und tippt auf die Zahl, die ${player} wohl hat.`, 'mt-3 mb-0');
        addChoices(container, scaleNumbers.map(number => ({ label: number, value: number })), showResult);
    }

    function showResult(guess) {
        const distance = Math.abs(guess - secret);
        showText(container, `Die Zahl war ${secret}!`);
        addParagraph(container, `Ihr habt ${guess} getippt.`, 'fs-5 mt-3 mb-0');
        addParagraph(container, distance <= 1
            ? `${distance === 0 ? 'Genau richtig' : 'Nur 1 daneben, das zählt'}: Niemand muss trinken.`
            : `${distance} daneben: Alle trinken 2 Schlücke, auch ${player}.`, 'mt-3 mb-0');
        onDone();
    }

    showText(container, 'Geheime Zahl!');
    addParagraph(container, `${player} sieht gleich heimlich eine Zahl von 1 bis 10 und eine Skala, zum Beispiel von „harmlos“ bis „gefährlich“.`, 'mt-3');
    addParagraph(container, `${player} nennt euch dann ein Beispiel, das auf der Skala genau bei dieser Zahl liegt. ` +
        'Alle anderen erraten daraus gemeinsam die Zahl.');
    addParagraph(container, 'Ihr seid ein Team: Erratet ihr die Zahl, muss niemand trinken. Sonst trinken alle 2 Schlücke. ' +
        'Höchstens 1 daneben zählt als richtig.', 'mb-0');
    addButton(container, 'Los geht\'s', () => passPhoneTo(container, player, 'Zahl zeigen', showSecret));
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
        addParagraph(container, 'Beantwortet fünf Fragen nur mit Ja oder Nein und eine Frage ganz konkret. Danach tippt jemand anderes hier:', 'mt-3 mb-0');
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
        'den Bildschirm sehen.', 'mt-3');
    addParagraph(container, 'Du darfst fünf Fragen stellen, die man mit Ja oder Nein beantworten kann. Dazu kommt eine Frage, ' +
        'auf die du eine konkrete Antwort bekommst, zum Beispiel: „In welcher Serie habe ich mitgespielt?“ ' +
        'Nur nach dem Namen darfst du nicht fragen.', 'mb-0');
    addButton(container, 'Start', countDown);
}

// --- Geheimauftrag ---

export function startMission(container, card, { drawn: [player] }, onDone) {
    function showMission() {
        showText(container, card.mission);
        addParagraph(container, 'Das ist dein Geheimauftrag. Du hast fünf Karten lang Zeit, lass dir nichts anmerken. ' +
            'Errät jemand deinen Auftrag, gib es ehrlich zu.', 'mt-3 mb-0');
        addButton(container, 'Gemerkt, verdecken', () => {
            showText(container, 'Der Geheimauftrag läuft!');
            addParagraph(container, 'Gib das Handy zurück. Das Spiel geht normal weiter, in fünf Karten wird aufgelöst.', 'mt-3');
            addParagraph(container, `Alle anderen, bleibt wachsam: Was hat ${player} vor?`, 'mb-0');
            onDone();
        });
    }

    showText(container, 'Geheimauftrag!');
    addParagraph(container, `${player} bekommt gleich heimlich eine Aufgabe und hat fünf Karten lang Zeit, sie unauffällig zu erledigen.`, 'mt-3');
    addParagraph(container, 'Alle anderen passen auf! Wer glaubt, den Auftrag erkannt zu haben, sagt ihn jederzeit laut.');
    addParagraph(container, `Richtig erraten: ${player} hat verloren und trinkt 2 Schlücke. ` +
        'Falsch geraten: Wer geraten hat, trinkt 2 Schlücke.', 'mb-0');
    addButton(container, 'Los geht\'s', () => passPhoneTo(container, player, 'Auftrag zeigen', showMission));
}

export function startMissionEnd(container, card, { drawn: [player] }, onDone) {
    showText(container, `Der Geheimauftrag von ${player} war:`);
    addParagraph(container, card.mission, 'fs-5 mt-3 mb-0');
    addParagraph(container, `Geschafft, ohne entlarvt zu werden: ${player} verteilt 4 Schlücke. Nicht geschafft: ${player} trinkt 2. ` +
        'Im Zweifel entscheidet die Runde.', 'mt-3');
    addParagraph(container, 'Wurde der Auftrag schon erraten, ist die Strafe bereits getrunken.', 'mb-0');
    onDone();
}

// --- Falsche Antwort ---

export function startFalscheAntwort(container, card, { drawn: [player] }, onDone) {
    showText(container, `Falsche Antwort! ${player} ist dran`);
    addParagraph(container, `${player} bekommt gleich schnell fünf Fragen gestellt. Jede Antwort muss sofort kommen und falsch sein.`, 'mt-3 mb-0');
    addButton(container, 'Fragen zeigen', () => {
        showText(container, `Fragen an ${player}`);
        addList(container, card.items, true);
        addParagraph(container, 'Richtig geantwortet oder länger als 2 Sekunden gezögert: 2 Schlücke trinken. ' +
            'Alle fünf geschafft: 3 Schlücke verteilen.', 'mt-3 mb-0');
        onDone();
    });
}
