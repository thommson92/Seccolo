// Hütchenspiel: Der Ball liegt unter einem von drei Bechern, die vertauscht werden. Drei Runden, jede schwerer.
// Aufruf und onDone wie in js/minigames.js beschrieben. createSwaps() und swapTimes() greifen nicht auf die Seite zu
// und sind testbar.

import { createSvg } from './svg.js';
import { createElement } from './throwing.js';
import { addButton, addParagraph, showText } from './view.js';

const CUPS = 3;
const PAIRS = [[0, 1], [1, 2], [0, 2]];
const LIFT_TIME = 350;
const LOOK_TIME = 900;

// Wie schwer jede Runde ist: Anzahl der Tausche und wie viele Millisekunden der erste und der letzte dauern.
// Stehen für eine Runde mehrere Stufen da, entscheidet der Zufall. Ziel von Thomson: nüchtern schaffen es 80 bis 90 %,
// betrunken etwa 50 %. Die Werte sind geschätzt.
export const ROUNDS = [
    [{ swaps: 6, slowest: 520, fastest: 380 }],
    [{ swaps: 8, slowest: 450, fastest: 300 }],
    [{ swaps: 9, slowest: 400, fastest: 240 }, { swaps: 11, slowest: 340, fastest: 190 }]
];
const MISS_SIPS = 3;

const randomOf = options => options[Math.floor(Math.random() * options.length)];

// Welche zwei Plätze nacheinander getauscht werden. Nie zweimal dieselben, das wäre ein Schritt zurück.
// Der Ball ist bei zwei Dritteln dabei, damit es jedes Mal etwa gleich schwer ist.
export function createSwaps(count, start) {
    for (;;) {
        const swaps = [];
        let ball = start;
        let moves = 0;
        for (let i = 0; i < count; i++) {
            const pair = randomOf(PAIRS.filter(other => other !== swaps.at(-1)));
            swaps.push(pair);
            if (!pair.includes(ball)) continue;
            ball = pair[0] === ball ? pair[1] : pair[0];
            moves++;
        }
        if (moves === Math.round(count * 2 / 3)) return swaps;
    }
}

export const swapTimes = ({ swaps, slowest, fastest }) => Array.from({ length: swaps }, (_, i) =>
    Math.round(slowest + (fastest - slowest) * i / Math.max(1, swaps - 1)));

const createCup = () => createSvg('svg', { viewBox: '0 0 100 110', class: 'cup-shell', 'aria-hidden': 'true' },
    createSvg('path', { d: 'M24 6H76L94 100Q50 112 6 100Z', fill: '#557a55', stroke: '#343a40', 'stroke-width': 4, 'stroke-linejoin': 'round' }),
    createSvg('path', { d: 'M20 28H80L82 40H18Z', fill: '#8FBC8F' }));

// Zeigt den Ball, mischt und lässt raten. Danach folgt onPick(richtig)
export function playShells(container, difficulty, onPick, title = 'Merk dir den Becher!') {
    const ballCup = Math.floor(Math.random() * CUPS);
    const cups = Array.from({ length: CUPS }, (_, i) => {
        const cup = document.createElement('button');
        cup.type = 'button';
        cup.className = 'cup';
        cup.disabled = true;
        cup.setAttribute('aria-label', 'Becher');
        if (i === ballCup) cup.appendChild(createElement('cup-ball'));
        cup.appendChild(createCup());
        cup.style.transform = `translateX(${i * 100}%)`;
        return cup;
    });
    const slots = [0, 1, 2]; // Welcher Becher auf welchem Platz steht
    const stage = createElement('cups', ...cups);
    const lift = (cup, isUp) => cup.classList.toggle('cup-up', isUp);

    // Beide Becher laufen im Bogen aneinander vorbei, einer vorn und einer hinten
    function swap([left, right], duration) {
        for (const [from, to, side] of [[left, right, 1], [right, left, -1]]) {
            const cup = cups[slots[from]];
            const middle = `translateX(${(from + to) * 50}%) translateY(${side * 14}%) scale(${1 + side * 0.08})`;
            cup.style.zIndex = side === 1 ? 2 : 0;
            cup.style.transform = `translateX(${to * 100}%)`;
            cup.animate({ transform: [`translateX(${from * 100}%)`, middle, `translateX(${to * 100}%)`] }, { duration, easing: 'ease-in-out' });
        }
        [slots[left], slots[right]] = [slots[right], slots[left]];
    }

    function shuffleCups() {
        const times = swapTimes(difficulty);
        let start = 0;
        createSwaps(difficulty.swaps, ballCup).forEach((pair, i) => {
            setTimeout(() => swap(pair, times[i]), start);
            start += times[i] + 20;
        });
        setTimeout(askForCup, start);
    }

    function askForCup() {
        showText(container, 'Wo ist der Ball?');
        container.appendChild(stage);
        cups.forEach((cup, i) => {
            cup.disabled = false;
            cup.addEventListener('click', () => {
                cups.forEach(other => { other.disabled = true; });
                lift(cup, true);
                setTimeout(() => {
                    lift(cups[ballCup], true);
                    onPick(i === ballCup, stage);
                }, LIFT_TIME + 250);
            });
        });
    }

    showText(container, title);
    container.appendChild(stage);
    setTimeout(() => lift(cups[ballCup], true), 300);
    setTimeout(() => lift(cups[ballCup], false), 300 + LIFT_TIME + LOOK_TIME);
    setTimeout(shuffleCups, 300 + 2 * LIFT_TIME + LOOK_TIME + 150);
}

const sips = count => (count === 1 ? '1 Schluck' : `${count} Schlücke`);

export function startHuetchenspiel(container, card, { drawn: [player] }, onDone) {
    function playRound(index) {
        const round = index + 1;
        playShells(container, randomOf(ROUNDS[index]), (isHit, stage) => {
            const isLast = round === ROUNDS.length;
            const praise = isLast ? 'Alle drei gefunden!' : 'Gefunden!';
            showText(container, isHit ? `${praise} ${player} verteilt ${sips(round)}.` : `Daneben! ${player} trinkt ${sips(MISS_SIPS)}.`);
            container.appendChild(stage);
            if (isHit && !isLast) {
                addButton(container, `Weiter mit Runde ${round + 1}, jetzt schneller`, () => playRound(index + 1));
            } else {
                onDone();
            }
        }, `Runde ${round}: Merk dir den Becher!`);
    }

    showText(container, `Hütchenspiel! ${player} ist dran`);
    addParagraph(container, 'Unter einem der drei Becher liegt ein Ball. Du siehst kurz, unter welchem, dann werden sie vertauscht. ' +
        'Tippe danach auf den Becher mit dem Ball.', 'mt-3');
    addParagraph(container, 'Es gibt drei Runden, und jede ist schneller. Findest du den Ball, verteilst du in Runde 1 einen Schluck, ' +
        `in Runde 2 zwei und in Runde 3 drei. Liegst du einmal daneben, trinkst du ${MISS_SIPS} und das Spiel ist vorbei. ` +
        'Die anderen schauen mit, helfen aber nicht.', 'mb-0');
    addButton(container, 'Runde 1 starten', () => playRound(0));
}
