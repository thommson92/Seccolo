// Entenrennen: Alle setzen Schlücke auf eine von vier Enten. Aufruf und onDone wie in js/minigames.js beschrieben.
// DUCKS, INCIDENTS, createRace() und describeBet() greifen nicht auf die Seite zu und sind testbar.

import { shuffle } from './deck.js';
import { createPath, createSvg } from './svg.js';
import { createElement } from './throwing.js';
import { addButton, addChoices, addParagraph, setText, showText } from './view.js';

const LINE = '#343a40';
const START_X = 12;
const GOAL_X = 250;
const LANE_HEIGHT = 82;
const START_DELAY = 1000;
const FINISH_PAUSE = 2000; // So lange ist der Sieger zu sehen, bevor die Schlücke erscheinen
export const READING_TIME = 3.5; // So viele Sekunden bleibt jeder Zwischenfall mindestens stehen
const MAX_FRAME = 0.1; // Sekunden. Nach einer Unterbrechung geht das Rennen dort weiter, wo es war

// own steht vor Endungen: „ihr“ wird zu „ihrem“ oder „ihre“
export const DUCKS = [
    { name: 'Erna', own: 'ihr', color: '#e9c95f', drawExtra: () => [createPath('M37 12L46-8L53 11Z', '#557a55'), createSvg('circle', { cx: 46, cy: -8, r: 3.5, fill: '#d6bf80' })] },
    { name: 'Horst', own: 'sein', color: '#f8f9fa', drawExtra: () => [createPath('M42 17H58V21Q54 26 50 20Q46 27 42 21Z', '#212529')] },
    { name: 'Uschi', own: 'ihr', color: '#c98f88', drawExtra: () => [createPath('M40 10L30 3V16ZM40 10L50 3V16Z', '#a85f58'), createSvg('circle', { cx: 40, cy: 10, r: 3, fill: '#7c3f3a' })] },
    { name: 'Günther', own: 'sein', color: '#9aa7b0', drawExtra: () => [createPath('M35 13Q45 0 56 12L66 13Q64 17 56 16H35Z', '#557a55')] }
];

// Was unterwegs passieren kann. motion ist die Bewegung aus css/style.css, seconds die Dauer,
// speed der Weg pro Sekunde (1 ist die ganze Strecke) und sign das Zeichen über der Ente.
export const INCIDENTS = [
    { motion: 'trip', seconds: 1.8, speed: 0, sign: '💫', tell: ({ name }) => `${name} stolpert über die eigenen Füße!` },
    { motion: 'sleep', seconds: 2.9, speed: 0, sign: '💤', tell: ({ name }) => `${name} macht ein Nickerchen …` },
    { motion: 'sip', seconds: 2.4, speed: 0, sign: '🍺', tell: ({ name, own }) => `${name} nippt kurz an ${own}em Getränk.` },
    { motion: 'back', seconds: 2.1, speed: -0.028, sign: '⁉️', tell: ({ name }) => `${name} läuft in die falsche Richtung!` },
    { motion: 'hop', seconds: 2.6, speed: 0.017, sign: '🫧', tell: ({ name }) => `${name} hat Schluckauf!` },
    { motion: 'dance', seconds: 2.6, speed: 0, sign: '🎵', tell: ({ name, own }) => `${name} hört ${own} Lieblingslied und muss tanzen!` },
    { motion: 'stand', seconds: 2.1, speed: 0, sign: '🤳', tell: ({ name }) => `${name} bleibt für ein Selfie stehen.` },
    { motion: 'stand', seconds: 2.4, speed: 0, sign: '📱', tell: ({ name }) => `${name} schreibt der alten Liebe eine Nachricht …` },
    { motion: 'sip', seconds: 2.2, speed: 0, sign: '🍟', tell: ({ name }) => `${name} findet eine Pommes und macht Pause.` },
    { motion: 'dance', seconds: 2.6, speed: 0, sign: '🎤', tell: ({ name }) => `${name} singt plötzlich Karaoke!` },
    { motion: 'stand', seconds: 2.2, speed: 0, sign: '❓', tell: ({ name }) => `${name} hat vergessen, wo das Ziel ist.` },
    { motion: 'hop', seconds: 2.1, speed: 0, sign: '👋', tell: ({ name, own }) => `${name} winkt ${own}en Fans zu.` },
    { motion: 'zigzag', seconds: 2.9, speed: 0.017, sign: '🌀', tell: ({ name }) => `${name} läuft Schlangenlinien.` },
    { motion: 'rush', seconds: 1.8, speed: 0.094, sign: '💨', tell: ({ name }) => `${name} riecht Freibier und gibt Gas!` },
    { motion: 'rush', seconds: 1.9, speed: 0.083, sign: '🚽', tell: ({ name }) => `${name} muss dringend aufs Klo und rennt!` },
    { motion: 'stand', seconds: 1.8, speed: 0.088, sign: '🚕', tell: ({ name }) => `${name} nimmt heimlich ein Stück das Taxi!` },
    { motion: 'dive', seconds: 2.4, speed: 0.072, sign: '', tell: ({ name }) => `${name} taucht ab und kommt weiter vorn wieder hoch!` },
    { motion: 'zigzag', seconds: 1.9, speed: 0.083, sign: '🌊', tell: ({ name }) => `${name} wird von einer Welle nach vorn geschoben!` }
];

// Ein Rennen ohne Anzeige. step(seconds) bewegt alle Enten und meldet einen neuen Zwischenfall als { duck, incident }
export function createRace() {
    const ducks = DUCKS.map(() => ({ progress: 0, speed: 0.028 + Math.random() * 0.006, incident: null, rest: 0 }));
    let waiting = 2;
    let upcoming = [];

    // Wäre eine Ente im Ziel, bevor der Satz gelesen ist? Dann bleibt der Endspurt ohne Zwischenfall
    function endsTooSoon(chosen, { speed, seconds }) {
        return ducks.some(duck => {
            const way = duck === chosen ? speed * seconds + duck.speed * (READING_TIME - seconds) : duck.speed * READING_TIME;
            return duck.progress + way >= 0.99; // Etwas Luft, weil step() in Sprüngen rechnet
        });
    }

    function startIncident() {
        const free = ducks.filter(duck => !duck.incident);
        waiting = READING_TIME + Math.random();
        if (free.length === 0) return null;
        // Derselbe Zwischenfall kommt erst wieder, wenn alle anderen dran waren
        if (upcoming.length === 0) upcoming = shuffle(INCIDENTS);
        const duck = free[Math.floor(Math.random() * free.length)];
        if (endsTooSoon(duck, upcoming.at(-1))) return null;
        duck.incident = upcoming.pop();
        duck.rest = duck.incident.seconds;
        return { duck: ducks.indexOf(duck), incident: duck.incident };
    }

    function step(seconds) {
        for (const duck of ducks) {
            duck.progress = Math.max(0, duck.progress + (duck.incident?.speed ?? duck.speed) * seconds);
            duck.rest -= seconds;
            if (duck.rest <= 0) duck.incident = null;
        }
        waiting -= seconds;
        return waiting <= 0 ? startIncident() : null;
    }

    // Kommen zwei im selben Moment an, gewinnt die, die weiter ist
    function winner() {
        const first = Math.max(...ducks.map(({ progress }) => progress));
        return first >= 1 ? ducks.findIndex(({ progress }) => progress === first) : -1;
    }

    return { ducks, step, winner };
}

const sips = count => (count === 1 ? '1 Schluck' : `${count} Schlücke`);

export const describeBet = ({ player, duck, stake }, winner) =>
    `${player} (${DUCKS[duck].name}) ${duck === winner ? 'verteilt' : 'trinkt'} ${sips(stake)}`;

function drawDuck({ color, drawExtra }) {
    const line = { stroke: LINE, 'stroke-width': 2 };
    return createSvg('g', { class: 'duck-body' },
        createPath('M24 56V64H31M36 55V63H43', 'none', { stroke: '#d98b3f', 'stroke-width': 3.5, 'stroke-linecap': 'round' }),
        createPath('M5 30Q0 22-3 18Q6 20 14 24Q26 22 34 27Q30 10 44 8Q58 8 57 22Q57 30 53 34Q56 54 32 56Q8 56 5 30Z', color, { ...line, 'stroke-width': 2.5 }),
        createPath('M14 34Q26 28 34 38Q26 50 16 43Z', '#000', { opacity: 0.13 }),
        createPath('M56 18L71 22Q70 28 56 27Z', '#d98b3f', line),
        createSvg('circle', { cx: 49, cy: 18, r: 4.5, fill: '#fff', stroke: LINE, 'stroke-width': 1.5 }),
        createSvg('circle', { cx: 50, cy: 19.5, r: 2, fill: '#212529' }),
        createPath('M44 17Q49 12 54 16', color, line),
        ...drawExtra());
}

function drawTrack() {
    const reeds = [30, 95, 165, 235, 300].flatMap((x, i) => {
        const y = 5 + i % 2 * 6;
        return [createPath(`M${x} 32V${y + 5}M${x + 6} 32V${y + 7}`, 'none', { stroke: '#557a55', 'stroke-width': 3 }),
            createSvg('rect', { x: x - 3, y, width: 6, height: 12, rx: 3, fill: '#6d5436' })];
    });
    const foam = { stroke: '#dfecea', 'stroke-width': 2.5 };
    const lanes = DUCKS.flatMap((_, i) => [
        createPath(`M0 ${124 + i * LANE_HEIGHT}H330`, 'none', { ...foam, 'stroke-dasharray': '14 10', opacity: 0.75 }),
        createPath(`M${60 + i * 37} ${72 + i * LANE_HEIGHT}q8-6 16 0t16 0`, 'none', { ...foam, opacity: 0.6 })
    ]);
    const goal = Array.from({ length: 42 }, (_, i) => createSvg('rect', {
        x: 308 + i % 2 * 9, y: 40 + Math.floor(i / 2) * 16, width: 9, height: 16, fill: (i % 2 + Math.floor(i / 2)) % 2 ? '#212529' : '#f8f9fa'
    }));
    return [createSvg('rect', { width: 330, height: 372, fill: '#8fb5b3' }),
        createPath('M0 0H330V34Q300 44 270 34T210 34T150 34T90 34T30 34T0 34Z', '#7da37d'), ...reeds, ...lanes, ...goal];
}

function showRace(container, onWinner) {
    const race = createRace();
    const lanes = DUCKS.map(duck => {
        const sign = createSvg('text', { x: 72, y: 6, 'text-anchor': 'middle', class: 'duck-sign' });
        return { sign, element: createSvg('g', { class: 'duck' }, drawDuck(duck), sign) };
    });
    const stage = createSvg('svg', { viewBox: '0 0 330 372', class: 'scene', 'aria-hidden': 'true' }, ...drawTrack(), ...lanes.map(({ element }) => element));

    const shown = DUCKS.map(() => null); // Zwischenfall, der gerade zu sehen ist
    function draw() {
        race.ducks.forEach(({ progress, incident }, i) => {
            const { sign, element } = lanes[i];
            element.setAttribute('transform', `translate(${START_X + Math.min(progress, 1.02) * (GOAL_X - START_X)} ${54 + i * LANE_HEIGHT})`);
            if (incident === shown[i]) return;
            shown[i] = incident;
            element.setAttribute('class', incident ? `duck duck-${incident.motion}` : 'duck');
            sign.textContent = incident?.sign ?? '';
        });
    }

    showText(container, 'Das Entenrennen');
    container.appendChild(stage);
    const report = addParagraph(container, 'Auf die Plätze …', 'race-report mt-3 mb-0');
    report.setAttribute('role', 'status');
    draw();

    let last = null;
    function run(now) {
        const news = race.step(last === null ? 0 : Math.min(MAX_FRAME, (now - last) / 1000));
        last = now;
        if (news) report.textContent = news.incident.tell(DUCKS[news.duck]);
        draw();
        const winner = race.winner();
        if (winner === -1) {
            requestAnimationFrame(run);
            return;
        }
        lanes.forEach(({ element, sign }, i) => {
            element.setAttribute('class', i === winner ? 'duck duck-hop' : 'duck duck-sleep duck-lost');
            sign.textContent = i === winner ? '🏆' : '';
        });
        report.textContent = `${DUCKS[winner].name} gewinnt!`;
        setTimeout(() => onWinner(winner, stage), FINISH_PAUSE);
    }
    setTimeout(() => {
        report.textContent = 'Los!';
        requestAnimationFrame(run);
    }, START_DELAY);
}

export function startEntenrennen(container, card, { drawn: [starter], players }, onDone) {
    const first = players.indexOf(starter);
    const order = [...players.slice(first), ...players.slice(0, first)];
    const bets = [];

    // Erst die Ente antippen, dann den Einsatz
    function askForBet() {
        const player = order[bets.length];
        let chosen = null;
        showText(container, `${player}, auf wen setzt du?`);
        const ducks = DUCKS.map((duck, i) => {
            const button = document.createElement('button');
            button.type = 'button';
            button.className = 'duck-choice';
            button.setAttribute('aria-pressed', 'false');
            button.append(createSvg('svg', { viewBox: '-8 -14 86 84', 'aria-hidden': 'true' }, drawDuck(duck)), duck.name);
            button.addEventListener('click', () => {
                chosen = i;
                ducks.forEach(other => other.setAttribute('aria-pressed', String(other === button)));
                stakes().forEach(stake => { stake.disabled = false; });
            });
            return button;
        });
        const stakes = () => container.querySelectorAll('.stakes button');
        container.appendChild(createElement('duck-choices', ...ducks));
        addChoices(container, [1, 2, 3].map(value => ({ label: sips(value), value })), stake => {
            bets.push({ player, duck: chosen, stake });
            if (bets.length < order.length) askForBet();
            else showRace(container, showResult);
        }, 'stakes');
        stakes().forEach(stake => { stake.disabled = true; });
    }

    function showResult(winner, stage) {
        showText(container, `${DUCKS[winner].name} gewinnt!`);
        const list = createElement('results mt-3', ...bets.map(bet => {
            const line = createElement(bet.duck === winner ? 'result-good' : '');
            setText(line, describeBet(bet, winner));
            return line;
        }));
        container.append(list, stage); // Die Schlücke zuerst, damit alle sie ohne Scrollen sehen
        onDone();
    }

    showText(container, 'Entenrennen!');
    addParagraph(container, 'Vier betrunkene Enten schwanken ins Ziel. Vorher setzt jeder 1 bis 3 Schlücke auf eine Ente, ' +
        `${starter} beginnt und dann geht es reihum. Sagt an, der Spielleiter tippt.`, 'mt-3');
    addParagraph(container, 'Gewinnt deine Ente, verteilst du deinen Einsatz. Sonst trinkst du ihn selbst.', 'mb-0');
    addButton(container, 'Wetten abgeben', askForBet);
}
