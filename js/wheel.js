// Glücksrad. Aufruf und onDone wie in js/minigames.js beschrieben.
// FIELDS, neighboursOf() und describeField() greifen nicht auf die Seite zu und sind testbar.

import { createAudio, playTick } from './sound.js';
import { createSvg } from './svg.js';
import { createElement, turn } from './throwing.js';
import { addButton, addParagraph, showText } from './view.js';

const SPIN_TIME = 4500;
const SPIN_TURNS = 6;

// Reihenfolge wie auf dem Rad, im Uhrzeigersinn. Gute und schlechte Felder wechseln sich ab
export const FIELDS = [
    { id: 'jackpot', label: 'Jackpot 5', color: '#d6bf80', ink: '#343a40' },
    { id: 'trink', label: 'Trink 2', color: '#557a55', ink: '#fff' },
    { id: 'alle', label: 'Alle 1', color: '#e3e7ea', ink: '#343a40' },
    { id: 'partner', label: 'Partner 2', color: '#8FBC8F', ink: '#212529' },
    { id: 'doppelt', label: 'Doppelt!', color: '#d6bf80', ink: '#343a40' },
    { id: 'pech', label: 'Pech 4', color: '#a85f58', ink: '#fff' },
    { id: 'verteile', label: 'Verteile 3', color: '#e3e7ea', ink: '#343a40' },
    { id: 'nachbarn', label: 'Nachbarn 2', color: '#8FBC8F', ink: '#212529' }
];
// Steht beim zweiten Drehen dort, wo vorher „Doppelt!“ stand, sonst könnte es immer weiter gehen
export const BLANK = { id: 'niete', label: 'Niete', color: '#343a40', ink: '#fff' };

const sips = count => (count === 1 ? '1 Schluck' : `${count} Schlücke`);

// Wer links und rechts sitzt. Zu zweit ist das dieselbe Person
export function neighboursOf(player, players) {
    const index = players.indexOf(player);
    return [...new Set([players.at(index - 1), players[(index + 1) % players.length]])];
}

// Was bei einem Feld passiert. factor ist 2, wenn vorher „Doppelt!“ kam
export function describeField(id, player, players, factor = 1) {
    const neighbours = neighboursOf(player, players);
    return {
        jackpot: () => `Jackpot! ${player} verteilt ${sips(5 * factor)}.`,
        trink: () => `${player} trinkt ${sips(2 * factor)}.`,
        alle: () => `Alle trinken ${sips(factor)}.`,
        partner: () => `${player} sucht sich jemanden aus. Ihr trinkt beide ${sips(2 * factor)}.`,
        doppelt: () => `${player} dreht noch einmal, und dann zählt alles doppelt.`,
        pech: () => `Pech! ${player} trinkt ${sips(4 * factor)}.`,
        verteile: () => `${player} verteilt ${sips(3 * factor)}.`,
        nachbarn: () => (neighbours.length === 1
            ? `${neighbours[0]} trinkt ${sips(2 * factor)}.`
            : `${neighbours.join(' und ')} sitzen daneben und trinken je ${sips(2 * factor)}.`),
        niete: () => 'Niete! Niemand trinkt.'
    }[id]();
}

function createWheel(fields) {
    const size = 360 / fields.length;
    const point = degrees => `${140 * Math.sin(degrees * Math.PI / 180)} ${-140 * Math.cos(degrees * Math.PI / 180)}`;
    const wheel = createSvg('svg', { viewBox: '-150 -150 300 300', class: 'wheel-disc', 'aria-hidden': 'true' },
        createSvg('circle', { r: 147, fill: '#343a40' }),
        ...fields.map(({ label, color, ink }, i) => createSvg('g', { transform: `rotate(${i * size})` },
            createSvg('path', { d: `M0 0L${point(-size / 2)}A140 140 0 0 1 ${point(size / 2)}Z`, fill: color, stroke: '#343a40', 'stroke-width': 2 }),
            createSvg('text', { transform: 'translate(0 -82) rotate(-90)', fill: ink, class: 'wheel-label' }, label))),
        createSvg('circle', { r: 24, fill: '#343a40' }),
        createSvg('circle', { cx: -8, cy: -4, r: 3.5, fill: '#f8f9fa' }),
        createSvg('path', { d: 'M4-3q5-6 10 0M-9 7q9 9 18 0', fill: 'none', stroke: '#f8f9fa', 'stroke-width': 3, 'stroke-linecap': 'round' }));
    return { wheel, stage: createElement('wheel', wheel, createElement('wheel-pointer')) };
}

// Tickt bei jedem Feld, das am Zeiger vorbeikommt, und wird mit dem Rad langsamer
function tickAlong(wheel, audio, size) {
    const [animation] = wheel.getAnimations();
    let lastField = 0;
    function check() {
        const progress = animation?.effect.getComputedTiming().progress;
        if (progress === null || progress === undefined) return;
        const field = Math.floor(progress * SPIN_TURNS * 360 / size);
        if (field !== lastField) playTick(audio);
        lastField = field;
        requestAnimationFrame(check);
    }
    if (audio) check();
}

export function startGluecksrad(container, card, { drawn: [player], players }, onDone) {
    let audio = null;

    function showWheel(fields, factor) {
        const { wheel, stage } = createWheel(fields);
        showText(container, factor === 1 ? `${player}, dreh am Rad!` : 'Jetzt zählt alles doppelt!');
        container.appendChild(stage);
        addButton(container, 'Drehen', () => {
            audio ??= createAudio();
            container.querySelector('.card-action').remove();
            const index = Math.floor(Math.random() * fields.length);
            const size = 360 / fields.length;
            // Nie genau auf einer Grenze, sonst gäbe es Streit
            const angle = SPIN_TURNS * 360 - index * size + (Math.random() - 0.5) * size * 0.8;
            turn(wheel, 'rotate(0deg)', `rotate(${angle}deg)`, { duration: SPIN_TIME, easing: 'cubic-bezier(0.12, 0.7, 0.15, 1)' });
            tickAlong(wheel, audio, size);
            setTimeout(() => showResult(fields[index], factor, stage), SPIN_TIME + 300);
        });
    }

    function showResult({ id }, factor, stage) {
        showText(container, id === 'doppelt' ? 'Doppelt!' : describeField(id, player, players, factor));
        container.appendChild(stage);
        if (id === 'doppelt') {
            addParagraph(container, describeField(id, player, players), 'mt-3 mb-0');
            addButton(container, 'Weiter zum zweiten Rad', () =>
                showWheel(FIELDS.map(field => (field.id === 'doppelt' ? BLANK : field)), 2));
            return;
        }
        if (audio) audio.close();
        onDone();
    }

    showText(container, `Glücksrad! ${player} ist dran`);
    addParagraph(container, 'Du drehst einmal, und das Feld am Zeiger gilt. Mal trinkst du, mal verteilst du, ' +
        'mal trifft es deine Nachbarn oder alle.', 'mt-3');
    addParagraph(container, 'Bei „Partner“ suchst du dir jemanden aus, der mit dir trinkt. ' +
        'Bei „Doppelt!“ drehst du noch einmal, und dann zählt jede Zahl doppelt.', 'mb-0');
    addButton(container, 'Zum Rad', () => showWheel(FIELDS, 1));
}
