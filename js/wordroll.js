// Wortwürfel: Drei Würfel mit Wörtern ergeben eine Aufgabe. Die ausgeloste Person, was sie tut (die Karte) und wie.
// Aufruf und onDone wie in js/minigames.js beschrieben.

import { createElement, turn } from './throwing.js';
import { addButton, addParagraph, showText } from './view.js';

const FIRST_STOP = 900; // Der erste Würfel liegt nach so vielen Millisekunden, die anderen jeweils STOP_DELAY später
const STOP_DELAY = 700;

// Jeder Eintrag muss zu jeder Aufgabe in activities/handyWortwuerfel.json passen
export const WAYS = [
    'wie ein Pirat', 'wie ein Nachrichtensprecher', 'wie ein Fußballkommentator', 'wie ein Roboter', 'wie ein Geheimagent',
    'wie ein Türsteher', 'wie ein Rapper', 'wie im Märchen', 'im Flüsterton', 'in Zeitlupe', 'unter Tränen',
    'mit zugehaltener Nase', 'frisch verliebt', 'total beleidigt'
];

function createWordDie(label, word) {
    const faces = ['?', '?', '?', '?'].map((text, i) => createElement(`word-face word-face-${i}`, text));
    const cube = createElement('word-cube', ...faces);
    return { die: createElement('word-die', createElement('word-label', label), createElement('word-window', cube)), cube, reveal: () => { faces[0].textContent = word; } };
}

export function startWortwuerfel(container, card, { drawn: [player] }, onDone) {
    showText(container, 'Wortwürfel!');
    addParagraph(container, 'Drei Würfel bestimmen, wer was wie macht. Zum Beispiel: Jemand ruft ein Taxi, und zwar wie ein Pirat.', 'mt-3');
    addParagraph(container, 'Wer dran ist, macht das sofort vor, etwa 15 Sekunden lang. Geschafft: 2 Schlücke verteilen. Wer sich weigert, trinkt 3.', 'mb-0');
    addButton(container, 'Würfeln', () => {
        const way = WAYS[Math.floor(Math.random() * WAYS.length)];
        const dice = [['Wer?', player], ['Was?', card.word], ['Wie?', way]].map(([label, word]) => createWordDie(label, word));
        showText(container, 'Wer macht was wie?');
        container.appendChild(createElement('word-dice', ...dice.map(({ die }) => die)));
        dice.forEach(({ cube, reveal }, i) => {
            const duration = FIRST_STOP + STOP_DELAY * i;
            turn(cube, `rotateX(${-1440 - 720 * i}deg)`, 'rotateX(0deg)', { duration, easing: 'cubic-bezier(0.2, 0.7, 0.3, 1)' });
            setTimeout(reveal, duration / 2); // Vorher wäre das Wort beim Drehen schon zu lesen
        });
        setTimeout(() => {
            container.querySelector('h3').textContent = `${player}, du bist dran!`;
            addParagraph(container, 'Geschafft: 2 Schlücke verteilen. Weigerst du dich: 3 trinken.', 'mt-3 mb-0');
            onDone();
        }, FIRST_STOP + STOP_DELAY * (dice.length - 1) + 200);
    });
}
