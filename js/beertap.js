// Bier zapfen für zwei oder drei Personen. Aufruf und onDone wie in js/minigames.js beschrieben.
// deviation(), describeLevel(), describeBeers() und rankBeers() greifen nicht auf die Seite zu und sind testbar.

import { createPath, createSvg } from './svg.js';
import { createElement } from './throwing.js';
import { addButton, addParagraph, showText } from './view.js';

// Füllstände: 1 ist der Rand des Glases
export const LINE_LEVEL = 0.8;
export const OVERFLOW_LEVEL = 1.04;
const WORST_SIPS = 3;
const BEST_SIPS = 2;
const PAUSE = 600; // Damit nach dem Loslassen niemand aus Versehen weitertippt

const TOP = 120; // Oberer und unterer Rand des Glases im Bild
const BOTTOM = 318;
const LINE_WIDTH = 2; // So dick wie der Bereich, der als perfekt zählt: 1 % der Glashöhe
const LINE_COLOR = '#b02a20';
const MEDALS = ['🥇', '🥈', '🥉'];
const GLASS = `M102 ${TOP}H228L220 ${BOTTOM}Q165 326 110 ${BOTTOM}Z`;

// Abstand zum Strich in Prozent. Übergelaufen ist immer das schlechteste Ergebnis
export const deviation = level => (level >= OVERFLOW_LEVEL ? 100 : Math.round(Math.abs(level - LINE_LEVEL) * 100));

export function describeLevel(level) {
    if (level >= OVERFLOW_LEVEL) return 'übergelaufen';
    const off = deviation(level);
    return off === 0 ? 'perfekt' : `${off} % zu ${level > LINE_LEVEL ? 'viel' : 'wenig'}`;
}

// beers enthält { player, level } für jede Person
export function describeBeers(beers) {
    const offs = beers.map(({ level }) => deviation(level));
    const [best, worst] = [Math.min(...offs), Math.max(...offs)];
    if (best === worst) return `Gleichstand! ${beers.length === 2 ? 'Beide' : 'Alle drei'} trinken 1 Schluck.`;
    const withOff = off => beers.filter((_, i) => offs[i] === off).map(({ player }) => player);
    const tell = (names, verb, count) => (names.length === 1
        ? `${names[0]} ${verb}t ${count} Schlücke`
        : `${names.join(' und ')} ${verb}en je ${count} Schlücke`);
    return `${tell(withOff(worst), 'trink', WORST_SIPS)}, ${tell(withOff(best), 'verteil', BEST_SIPS)}.`;
}

// Sortiert nach Platz. Wer gleich weit danebenliegt, teilt sich den Platz
export function rankBeers(beers) {
    const offs = beers.map(({ level }) => deviation(level));
    return beers
        .map((beer, i) => ({ ...beer, place: 1 + offs.filter(off => off < offs[i]).length }))
        .sort((a, b) => a.place - b.place);
}

function createBar() {
    const lineY = BOTTOM - (BOTTOM - TOP) * LINE_LEVEL;
    const rect = (x, y, width, height, fill, rx = 0) => createSvg('rect', { x, y, width, height, fill, rx });
    const lever = createSvg('g', { class: 'tap-lever' }, rect(196, 44, 34, 9, '#aeb5ba', 4), rect(224, 4, 17, 52, '#a85f58', 8));
    const stream = rect(160, 90, 10, 0, '#e0b24e');
    const beer = rect(95, BOTTOM, 140, 240, '#d9a441');
    const bubbles = Array.from({ length: 6 }, (_, i) => createSvg('circle', { cx: 118 + i * 18, r: 0, fill: '#f3d692' }));
    const foam = createPath('', '#fbf6e9');
    const spill = createPath('M98 122Q88 150 94 190Q100 200 104 186L106 122ZM232 122Q244 160 236 215Q228 224 226 208L224 122Z', '#fbf6e9', { opacity: 0 });
    const scene = createSvg('svg', { viewBox: '0 0 330 352', class: 'scene beer-scene', 'aria-hidden': 'true' },
        rect(0, 0, 330, 352, '#4a5a4a'),
        createPath('M55 0V338M110 0V338M165 0V338M220 0V338M275 0V338', 'none', { stroke: '#435243', 'stroke-width': 3 }),
        rect(0, 336, 330, 16, '#7a5f3e'), rect(0, 336, 330, 7, '#93754e'), rect(85, 328, 160, 10, '#343a40', 4),
        rect(140, 0, 50, 46, '#c9ced2'), rect(130, 40, 70, 20, '#e3e7ea', 8), createPath('M155 58H175V84L170 92H160L155 84Z', '#aeb5ba'),
        lever, stream,
        createSvg('clipPath', { id: 'beerGlass' }, createPath(GLASS)),
        createPath('M226 150H254Q270 150 268 172L262 246Q260 266 240 266H222', 'none', { stroke: '#dfe6ea', 'stroke-width': 14, opacity: 0.75 }),
        createSvg('g', { 'clip-path': 'url(#beerGlass)' },
            createSvg('rect', { x: 95, y: TOP, width: 140, height: 210, fill: '#eef3f5', opacity: 0.22 }), beer, ...bubbles, foam),
        createPath(GLASS, 'none', { stroke: '#f8f9fa', 'stroke-width': 6, 'stroke-linejoin': 'round' }),
        createPath('M116 140L122 290', 'none', { stroke: '#fff', 'stroke-width': 6, 'stroke-linecap': 'round', opacity: 0.45 }),
        createPath(`M92 ${lineY}H238`, 'none', { stroke: LINE_COLOR, 'stroke-width': LINE_WIDTH }),
        createPath(`M90 ${lineY}l-16-10v20z`, LINE_COLOR),
        spill);

    function draw({ level, foamHeight, time, isOpen }) {
        const y = BOTTOM - (BOTTOM - TOP) * Math.min(level, OVERFLOW_LEVEL);
        beer.setAttribute('y', y);
        // Der Schaum endet genau auf dem Bier, sonst sieht es niedriger aus, als es gewertet wird
        let surface = `M90 ${y}`;
        for (let x = 95; x <= 235; x += 20) {
            surface += `Q${x + 10} ${y - foamHeight - 6 - Math.sin(time * 6 + x) * 2} ${x + 20} ${y - foamHeight + 2}`;
        }
        foam.setAttribute('d', level > 0 ? `${surface}V${y}Z` : '');
        stream.setAttribute('height', isOpen ? Math.max(0, y - 90) : 0);
        lever.setAttribute('transform', isOpen ? 'rotate(24 200 50)' : '');
        bubbles.forEach((bubble, i) => {
            bubble.setAttribute('r', level > 0.05 ? 2.5 : 0);
            bubble.setAttribute('cy', BOTTOM - (BOTTOM - y) * ((time * 0.5 + i * 0.37) % 1));
        });
        spill.setAttribute('opacity', level >= OVERFLOW_LEVEL ? 1 : 0);
    }

    return { scene, draw };
}

// Eine Person zapft. Danach folgt onDone(Füllstand)
function pour(container, player, onPoured) {
    const { scene, draw } = createBar();
    const beer = { level: 0, foamHeight: 0, time: 0, isOpen: false };
    let isFinished = false;
    let last = null;

    showText(container, `${player}, zapf bis zum Strich!`);
    container.appendChild(scene);
    const hint = addParagraph(container, 'Das Bier zählt, nicht der Schaum. Loslassen ist endgültig.', 'mt-2 mb-0');
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'btn btn-primary tap-button';
    button.textContent = 'Gedrückt halten';
    const action = createElement('card-action tap-area', button);
    container.appendChild(action);

    function open() {
        if (isFinished) return;
        beer.isOpen = true;
        button.classList.add('tap-open');
        button.textContent = 'Am Strich loslassen!';
    }

    function close() {
        if (!beer.isOpen) return;
        beer.isOpen = false;
        isFinished = true;
        button.disabled = true;
        button.classList.remove('tap-open');
        button.textContent = 'Gezapft!';
        const result = describeLevel(beer.level);
        container.querySelector('h3').textContent = `${player}: ${result}${result.startsWith('perfekt') ? '!' : ''}`;
        hint.textContent = '';
        setTimeout(() => {
            action.remove();
            onPoured(beer.level);
        }, PAUSE);
    }

    function run(now) {
        if (!scene.isConnected) return;
        const seconds = last === null ? 0 : Math.min(0.05, (now - last) / 1000);
        last = now;
        beer.time += seconds;
        if (beer.isOpen) {
            // Je voller das Glas, desto schneller steigt das Bier
            beer.level += seconds * (0.36 + beer.level * 0.22);
            beer.foamHeight = Math.min(16, beer.foamHeight + seconds * 12);
            if (beer.level >= OVERFLOW_LEVEL) close();
        } else {
            beer.foamHeight = Math.max(beer.level > 0 ? 7 : 0, beer.foamHeight - seconds * 3);
        }
        draw(beer);
        // Ist der Schaum zusammengefallen, steht das Bild still
        if (!isFinished || beer.foamHeight > 7) requestAnimationFrame(run);
    }

    button.addEventListener('pointerdown', event => {
        button.setPointerCapture(event.pointerId); // Sonst endet das Zapfen nicht, wenn der Finger vom Knopf rutscht
        open();
    });
    for (const type of ['pointerup', 'pointercancel', 'blur']) button.addEventListener(type, close);
    button.addEventListener('keydown', event => { if ([' ', 'Enter'].includes(event.key) && !event.repeat) open(); });
    button.addEventListener('keyup', close);
    button.addEventListener('contextmenu', event => event.preventDefault()); // Langes Drücken öffnet sonst ein Menü
    requestAnimationFrame(run);
}

// Reagiert schon auf das Loslassen des Fingers: Nach dem langen Drücken beim Zapfen kam auf dem iPhone
// der erste Klick nicht an. Der Klick bleibt für die Tastatur, zählt aber nicht doppelt.
// Zählt nur, was auf diesem Knopf beginnt: Läuft das Glas über, liegt der Finger noch vom Zapfen darauf.
function addTapButton(container, label, onTap) {
    let isDone = false;
    const tap = () => {
        if (isDone) return;
        isDone = true;
        onTap();
    };
    addButton(container, label, tap);
    const button = container.lastElementChild.firstElementChild;
    let pressedBy = null;
    button.addEventListener('pointerdown', event => { if (event.button === 0) pressedBy = event.pointerId; });
    button.addEventListener('pointerup', event => { if (event.button === 0 && event.pointerId === pressedBy) tap(); });
}

function createPodium(beers) {
    return createElement('podium', ...rankBeers(beers).map(({ player, level, place }) => {
        const [medal, name, result] = [MEDALS[place - 1], player, describeLevel(level)].map((text, i) => {
            const line = createElement(['podium-medal', 'podium-name', 'podium-result'][i]);
            line.textContent = text;
            return line;
        });
        const step = createElement('podium-step');
        step.textContent = `${place}.`;
        return createElement(`podium-place podium-place-${place}`, medal, name, result, step);
    }));
}

export function startBier(container, card, { drawn }, onDone) {
    const beers = [];

    function next() {
        const player = drawn[beers.length];
        pour(container, player, level => {
            beers.push({ player, level });
            const isLast = beers.length === drawn.length;
            addTapButton(container, isLast ? 'Zur Auswertung' : `Weiter, jetzt zapft ${drawn[beers.length]}`, isLast ? showResult : next);
        });
    }

    function showResult() {
        showText(container, describeBeers(beers));
        container.appendChild(createPodium(beers));
        onDone();
    }

    showText(container, `Bier zapfen! ${drawn.slice(0, -1).join(', ')} und ${drawn.at(-1)} treten an`);
    addParagraph(container, `${drawn[0]} beginnt. Halte den großen Knopf gedrückt, dann läuft das Bier. Lass los, sobald das Bier selbst am roten Strich steht. Der Schaum darüber zählt nicht.`, 'mt-3');
    addParagraph(container, 'Du hast nur einen Versuch: Nach dem Loslassen darfst du nicht noch einmal zapfen.');
    addParagraph(container, `Wer am weitesten danebenliegt, trinkt ${WORST_SIPS} Schlücke. Wer am nächsten dran ist, verteilt ${BEST_SIPS}. ` +
        'Läuft das Glas über, ist das der schlechteste Versuch.', 'mb-0');
    addButton(container, 'Los geht\'s', next);
}
