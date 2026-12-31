// Krokodil: Zwei oder drei Sitznachbarn drücken reihum einen Zahn, bei einem schnappt das Maul zu.
// Ein Tippen wählt den Zahn nur aus, erst der große Knopf drückt ihn. Wer verrutscht, verliert also nicht.
// Aufruf und onDone wie in js/minigames.js beschrieben. seatNeighbours() greift nicht auf die Seite zu und ist testbar.

import { createPath, createSvg } from './svg.js';
import { createElement } from './throwing.js';
import { addButton, addParagraph, showText } from './view.js';

const TEETH = 7;
const MAX_PLAYERS = 3;
const SNAP_DELAY = 420; // Kurze Spannung zwischen Drücken und Zuschnappen
const SNAP_TIME = 1200;
const WIDTH = 330; // Größe des Bildes, danach richten sich auch die Knöpfe auf den Zähnen
const HEIGHT = 356;

const SKIN = '#6f9a6f';
const DARK_SKIN = '#557a55';
const LINE = '#2f3a2f';
const TOOTH = '#fffdf5';

// Die ausgeloste Person und wer danach neben ihr sitzt, damit das Handy nicht weit wandern muss
export function seatNeighbours(starter, players, count = MAX_PLAYERS) {
    const first = players.indexOf(starter);
    return Array.from({ length: Math.min(count, players.length) }, (_, i) => players[(first + i) % players.length]);
}

// Lage der unteren Zähne auf einem Bogen, x und y sind die Mitte am Zahnfleisch
const toothPosition = index => {
    const side = (index - (TEETH - 1) / 2) / ((TEETH - 1) / 2);
    return { x: 165 + side * 108, y: 284 - side * side * 42, angle: side * -9 };
};

function createCrocodile() {
    const line = width => ({ stroke: LINE, 'stroke-width': width, 'stroke-linejoin': 'round' });
    const pupils = [];
    const createEye = x => {
        const pupil = createSvg('ellipse', { cx: x, cy: 85, rx: 4.5, ry: 12.4, fill: LINE, class: 'croc-pupil' });
        pupils.push(pupil);
        return [createSvg('circle', { cx: x, cy: 82, r: 29, fill: SKIN, ...line(4) }),
            createSvg('circle', { cx: x, cy: 82, r: 20, fill: '#fdf7dc', ...line(3) }), pupil,
            createPath(`M${x - 23} 77Q${x} 52 ${x + 23} 77`, SKIN, line(3))];
    };
    const teeth = Array.from({ length: TEETH }, (_, i) => {
        const { x, y, angle } = toothPosition(i);
        const tooth = createPath('M-15 0L-12-34Q0-47 12-34L15 0Z', TOOTH, { ...line(2.5), class: 'croc-tooth' });
        return { tooth, group: createSvg('g', { transform: `translate(${x} ${y}) rotate(${angle})` }, tooth) };
    });
    const upperTeeth = [60, 95, 130, 165, 200, 235, 270].map((x, i) =>
        createPath(`M${x - 10} ${192 - (9 - (i - 3) ** 2) * 1.7}h20l-10 22z`, TOOTH, { ...line(2.5), class: 'croc-upper-tooth' }));

    const lower = createSvg('g', {},
        createPath('M28 200Q28 345 165 348Q302 345 302 200Z', DARK_SKIN, line(5)),
        createPath('M46 190Q50 292 165 296Q280 292 284 190Z', '#6b3b38'),
        createPath('M92 262Q110 212 165 218Q220 212 238 262Q200 292 165 292Q130 292 92 262Z', '#b5736d'),
        createPath('M165 226V280', 'none', { stroke: '#99584f', 'stroke-width': 3 }),
        ...teeth.map(({ group }) => group));
    const jaw = createSvg('g', { class: 'croc-jaw' },
        ...upperTeeth,
        createPath('M26 206Q16 112 78 92Q165 62 252 92Q314 112 304 206Q240 176 165 176Q90 176 26 206Z', SKIN, line(5)),
        ...createEye(98), ...createEye(232),
        createSvg('ellipse', { cx: 143, cy: 140, rx: 8, ry: 6, fill: LINE }), createSvg('ellipse', { cx: 187, cy: 140, rx: 8, ry: 6, fill: LINE }),
        createPath('M62 126q10-9 20 0M248 126q10-9 20 0', 'none', { stroke: DARK_SKIN, 'stroke-width': 5 }));
    const water = { stroke: '#dfecea', 'stroke-width': 3 };
    const scene = createSvg('svg', { viewBox: `0 0 ${WIDTH} ${HEIGHT}`, class: 'scene', 'aria-hidden': 'true' },
        createSvg('rect', { width: WIDTH, height: HEIGHT, fill: '#cfe0d2' }),
        createPath(`M0 300Q80 280 165 296T330 290V${HEIGHT}H0Z`, '#8fb5b3'),
        createPath('M4 326q10-7 20 0t20 0M286 336q10-7 20 0t20 0', 'none', water),
        createSvg('clipPath', { id: 'crocLowerJaw' }, createSvg('rect', { y: 264, width: WIDTH, height: 120 })),
        lower, jaw);

    const press = index => teeth[index].tooth.classList.add('croc-pressed');
    const choose = index => {
        teeth.forEach(({ tooth }, i) => tooth.classList.toggle('croc-chosen', i === index));
        const look = index === null ? 0 : (toothPosition(index).x / WIDTH - 0.5) * 14;
        pupils.forEach(pupil => { pupil.style.transform = `translateX(${look}px)`; });
    };
    // Beim Zuschnappen verdeckt der Oberkiefer den hinteren Teil des Mauls
    const snap = () => {
        scene.classList.add('croc-shut');
        setTimeout(() => lower.setAttribute('clip-path', 'url(#crocLowerJaw)'), 110);
    };
    return { scene, choose, press, snap };
}

export function startKrokodil(container, card, { drawn: [starter], players }, onDone) {
    const team = seatNeighbours(starter, players);

    function play() {
        const { scene, choose, press, snap } = createCrocodile();
        const badTooth = Math.floor(Math.random() * TEETH);
        let turn = 0;
        let chosen = null;
        const buttons = Array.from({ length: TEETH }, (_, i) => {
            const { x, y } = toothPosition(i);
            const button = document.createElement('button');
            button.type = 'button';
            button.className = 'croc-button';
            button.setAttribute('aria-label', `Zahn ${i + 1}`);
            button.setAttribute('aria-pressed', 'false');
            button.style.left = `${x / WIDTH * 100}%`;
            button.style.top = `${(y - 18) / HEIGHT * 100}%`;
            button.addEventListener('click', () => chooseTooth(i));
            return button;
        });
        const stage = createElement('croc', scene, ...buttons);
        const heading = () => container.querySelector('h3');

        const confirm = document.createElement('button');
        confirm.type = 'button';
        confirm.className = 'btn btn-primary croc-confirm';

        // Ohne Auswahl ist der große Knopf gesperrt
        function chooseTooth(index) {
            chosen = index;
            choose(index);
            buttons.forEach((button, i) => button.setAttribute('aria-pressed', String(i === index)));
            confirm.disabled = index === null;
            confirm.textContent = index === null ? 'Wähle unten einen Zahn' : 'Diesen Zahn drücken';
        }

        function pressTooth() {
            const player = team[turn % team.length];
            const index = chosen;
            press(index);
            chooseTooth(null);
            buttons[index].disabled = true;
            if (index === badTooth) {
                buttons.forEach(button => { button.disabled = true; });
                confirm.parentElement.remove();
                setTimeout(() => {
                    snap();
                    if (navigator.vibrate) navigator.vibrate(400);
                    heading().textContent = `Schnapp! ${player} trinkt 3 Schlücke.`;
                }, SNAP_DELAY);
                setTimeout(onDone, SNAP_DELAY + SNAP_TIME);
                return;
            }
            turn++;
            heading().textContent = `Puh! Jetzt ${team[turn % team.length]}`;
        }

        showText(container, `${starter}, drück einen Zahn!`);
        container.appendChild(stage);
        confirm.addEventListener('click', pressTooth);
        container.appendChild(createElement('card-action', confirm));
        chooseTooth(null);
    }

    showText(container, `Krokodil! ${team.slice(0, -1).join(', ')} und ${team.at(-1)} spielen`);
    addParagraph(container, `${starter} beginnt. Tippe auf einen Zahn im Unterkiefer, bis der richtige leuchtet. Erst der große Knopf darunter drückt ihn. Danach gibst du das Handy weiter.`, 'mt-3');
    addParagraph(container, 'Ein Zahn ist empfindlich, aber niemand weiß, welcher. Wer ihn drückt, wird gebissen und trinkt 3 Schlücke.', 'mb-0');
    addButton(container, 'Maul auf', play);
}
