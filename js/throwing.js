// Würfel und Münze zum Ansehen: Aufbau und Animation. Das Ergebnis steht immer schon vorher fest.
// Die Drehungen laufen über element.animate() statt über CSS-Klassen, sonst würden sie beim Zurückblättern
// zu einer früheren Karte von vorn beginnen.

const ROLL_TIME = 1100;
const FLIP_TIME = 1200;

// Drehung des Würfels in Grad, mit der die jeweilige Zahl vorn liegt. Passt zu .die-face-1 bis -6 in css/style.css
const DIE_TURNS = { 1: [0, 0], 2: [-90, 0], 3: [0, -90], 4: [0, 90], 5: [90, 0], 6: [0, 180] };
// Felder eines Rasters aus 3 mal 3, auf denen ein Auge sitzt
const PIPS = { 1: [5], 2: [1, 9], 3: [1, 5, 9], 4: [1, 3, 7, 9], 5: [1, 3, 5, 7, 9], 6: [1, 3, 4, 6, 7, 9] };

export function createElement(className, ...children) {
    const element = document.createElement('div');
    element.className = className;
    element.append(...children);
    return element;
}

// Dreht das Element von einer Stellung in die andere. Wer am Gerät weniger Bewegung eingestellt hat, sieht nur ein Einblenden
export function turn(element, from, to, options) {
    element.style.transform = to;
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    element.animate(calm ? { opacity: [0, 0, 1] } : { transform: [from, to] }, options);
}

function createDie(value) {
    const faces = Object.entries(PIPS).map(([number, cells]) => createElement(`die-face die-face-${number}`, ...cells.map(cell => {
        const pip = createElement('die-pip');
        pip.style.gridArea = `${Math.ceil(cell / 3)} / ${(cell - 1) % 3 + 1}`;
        return pip;
    })));
    const cube = createElement('die-cube', ...faces);
    const [x, y] = DIE_TURNS[value];
    // Leicht gekippt, damit man auch im Liegen den Würfel erkennt
    const position = (moreX, moreY) => `rotateX(-12deg) rotateY(14deg) rotateX(${x + moreX}deg) rotateY(${y + moreY}deg)`;
    return { die: createElement('die', cube), roll: direction => turn(cube, position(-720, 540 * direction), position(0, 0),
        { duration: ROLL_TIME, easing: 'cubic-bezier(0.2, 0.7, 0.3, 1)' }) };
}

// Zeigt die Würfel und lässt sie rollen. Alles andere auf der Karte bleibt bis zum Ende verborgen und
// nicht antippbar, behält aber seinen Platz, damit nichts springt. Danach folgt onDone.
export function addRollingDice(container, dice, onDone = () => {}) {
    const created = dice.map(createDie);
    const row = createElement('dice', ...created.map(({ die }) => die));
    row.setAttribute('role', 'img');
    row.setAttribute('aria-label', `Gewürfelt: ${dice.join(' und ')}`);
    container.appendChild(row);
    container.classList.add('dice-rolling');
    created.forEach(({ roll }, index) => roll(index % 2 ? -1 : 1));
    setTimeout(() => {
        container.classList.remove('dice-rolling');
        onDone();
    }, ROLL_TIME);
}

// Münze mit Kopf vorn und Zahl hinten. flip(isHeads, onDone) wirft sie
export function createCoin() {
    const heads = createElement('coin-face coin-heads', '😉');
    const tails = createElement('coin-face coin-tails', '1');
    const disc = createElement('coin-disc', heads, tails);
    const coin = createElement('coin', disc);
    coin.setAttribute('aria-hidden', 'true'); // Das Ergebnis steht als Text darunter
    let angle = 0;

    function flip(isHeads, onDone) {
        const target = isHeads ? 0 : 180;
        turn(disc, `rotateX(${angle - 1800}deg)`, `rotateX(${target}deg)`, { duration: FLIP_TIME, easing: 'cubic-bezier(0.3, 0.5, 0.6, 1)' });
        if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
            coin.animate([
                { transform: 'none', easing: 'cubic-bezier(0.2, 0.6, 0.4, 1)' },
                { transform: 'translateY(-6rem) scale(1.25)', easing: 'cubic-bezier(0.6, 0, 0.8, 0.4)' },
                { transform: 'none' }
            ], FLIP_TIME);
        }
        angle = target;
        setTimeout(onDone, FLIP_TIME);
    }

    return { coin, flip };
}
