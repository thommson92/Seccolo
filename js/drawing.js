// Montagsmaler: Zeichenfläche über den ganzen Bildschirm. Bilder werden nicht gespeichert und nicht verschickt.
// Aufruf und onDone wie in js/minigames.js beschrieben.

import { startCountdown } from './timer.js';
import { addButton, addParagraph, passPhoneTo, showText } from './view.js';

const DRAW_SECONDS = 45;
const COLORS = {
    Schwarz: '#212529', Rot: '#d63031', Blau: '#2d6cdf', Grün: '#2e8b57', Gelb: '#f4c430', Braun: '#8b5a2b'
};
const WIDTHS = { Dünn: 4, Mittel: 9, Dick: 20 };
const ERASER_WIDTH = 32;
const PAPER = '#ffffff';

export function startDrawing(container, card, { drawn: [painter, ...guessers] }, onDone) {
    function showWord() {
        showText(container, card.word);
        addParagraph(container, `Male das in ${DRAW_SECONDS} Sekunden. Buchstaben und Zahlen sind verboten. ` +
            'Leg das Handy gleich auf den Tisch. Die Zeit läuft erst, wenn du dort den Countdown startest.', 'mt-3 mb-0');
        addButton(container, 'Verdecken und zur Zeichenfläche', () => openCanvas(showResult));
    }

    function showResult(picture) {
        showText(container, card.word);
        const frame = document.createElement('div');
        frame.className = 'drawing-result mt-3';
        frame.appendChild(picture);
        container.appendChild(frame);
        addParagraph(container, guessers.length > 1
            ? `Wer es zuerst erraten hat, verteilt 3 Schlücke. Hat es niemand erraten, trinkt ${painter} 2.`
            : `Erraten? Dann verteilt ${guessers[0]} 3 Schlücke. Sonst trinkt ${painter} 2.`, 'mt-3 mb-0');
        onDone();
    }

    showText(container, `Montagsmaler! ${painter} malt`);
    addParagraph(container, guessers.length > 1 ? `${guessers.join(' gegen ')}: Ihr ratet.` : `${guessers[0]} rät.`, 'mt-3 mb-0');
    addParagraph(container, 'Nur wer ausgelost ist, darf raten.', 'mt-3 mb-0');
    addButton(container, 'Los geht\'s', () => passPhoneTo(container, painter, 'Begriff zeigen', showWord));
}

function createButton(label, className, onClick) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = className;
    button.setAttribute('aria-label', label);
    button.addEventListener('click', onClick);
    return button;
}

// Öffnet die Zeichenfläche und übergibt das fertige Bild an onFinish
function openCanvas(onFinish) {
    const board = document.createElement('div');
    board.className = 'drawing-board';
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');

    // Striche merken, damit sich der letzte zurücknehmen und das Bild nach dem Drehen neu zeichnen lässt.
    // Die Punkte beziehen sich auf die Breite der Fläche.
    let strokes = [];
    let color = COLORS.Schwarz;
    let width = WIDTHS.Mittel;
    let erasing = false;
    let activePointer = null;
    let stopCountdown = null; // Gemalt wird erst, wenn der Countdown läuft

    function drawStroke({ points, color: strokeColor, width: strokeWidth }) {
        const size = canvas.width;
        context.strokeStyle = strokeColor;
        context.lineWidth = strokeWidth * size;
        context.lineCap = 'round';
        context.lineJoin = 'round';
        context.beginPath();
        context.moveTo(points[0].x * size, points[0].y * size);
        for (const { x, y } of points.slice(1)) context.lineTo(x * size, y * size);
        // Eine Linie ohne Länge zeichnet der Browser nicht, ein einzelner Punkt braucht deshalb ein winziges Stück
        if (points.length === 1) context.lineTo(points[0].x * size + 0.1, points[0].y * size);
        context.stroke();
    }

    function redraw() {
        context.fillStyle = PAPER;
        context.fillRect(0, 0, canvas.width, canvas.height);
        strokes.forEach(drawStroke);
    }

    function resize() {
        const ratio = window.devicePixelRatio || 1;
        canvas.width = canvas.clientWidth * ratio;
        canvas.height = canvas.clientHeight * ratio;
        redraw();
    }

    function toPoint(event) {
        const { left, top, width: size } = canvas.getBoundingClientRect();
        return { x: (event.clientX - left) / size, y: (event.clientY - top) / size };
    }

    // Nur ein Finger malt, der Handballen stört sonst
    canvas.addEventListener('pointerdown', event => {
        if (stopCountdown === null || activePointer !== null) return;
        activePointer = event.pointerId;
        canvas.setPointerCapture(event.pointerId);
        strokes.push({
            points: [toPoint(event)],
            color: erasing ? PAPER : color,
            width: (erasing ? ERASER_WIDTH : width) / canvas.clientWidth
        });
        drawStroke(strokes.at(-1));
    });
    canvas.addEventListener('pointermove', event => {
        if (event.pointerId !== activePointer || strokes.length === 0) return;
        const stroke = strokes.at(-1);
        stroke.points.push(toPoint(event));
        drawStroke({ ...stroke, points: stroke.points.slice(-2) });
    });
    for (const type of ['pointerup', 'pointercancel']) {
        canvas.addEventListener(type, event => {
            if (event.pointerId === activePointer) activePointer = null;
        });
    }

    // Kopfzeile mit Zeit und "Erraten"
    const header = document.createElement('div');
    header.className = 'drawing-bar';
    const time = document.createElement('span');
    time.className = 'fs-3 fw-bold';
    time.textContent = DRAW_SECONDS;
    const guessedButton = createButton('Erraten', 'btn btn-primary', () => finish());
    guessedButton.textContent = 'Erraten!';
    header.append(time, guessedButton);

    // Werkzeuge
    const tools = document.createElement('div');
    tools.className = 'drawing-bar flex-wrap';
    const markActive = () => {
        for (const [button, isActive] of toolStates) button.classList.toggle('active', isActive());
    };
    const toolStates = [];
    function addTool(label, className, onClick, isActive) {
        const button = createButton(label, `drawing-tool ${className}`, () => {
            onClick();
            markActive();
        });
        toolStates.push([button, isActive]);
        tools.appendChild(button);
        return button;
    }

    for (const [name, value] of Object.entries(COLORS)) {
        addTool(name, 'drawing-color', () => { color = value; erasing = false; }, () => !erasing && color === value)
            .style.backgroundColor = value;
    }
    for (const [name, value] of Object.entries(WIDTHS)) {
        const dot = document.createElement('span');
        dot.className = 'drawing-dot';
        dot.style.width = dot.style.height = `${value}px`;
        addTool(name, '', () => { width = value; erasing = false; }, () => !erasing && width === value).appendChild(dot);
    }
    addTool('Radierer', 'px-2', () => { erasing = true; }, () => erasing).textContent = 'Radierer';
    addTool('Letzten Strich zurücknehmen', 'px-2', () => {
        strokes.pop();
        redraw();
    }, () => false).textContent = 'Zurück';

    // Erst das zweite Tippen löscht alles
    let confirming = false;
    const clearButton = addTool('Alles löschen', 'px-2', () => {
        if (confirming) {
            strokes = [];
            redraw();
        }
        confirming = !confirming;
        clearButton.textContent = confirming ? 'Wirklich?' : 'Alles löschen';
        setTimeout(() => {
            confirming = false;
            clearButton.textContent = 'Alles löschen';
        }, 2500);
    }, () => false);
    clearButton.textContent = 'Alles löschen';

    const startButton = createButton('Countdown starten', 'btn btn-primary btn-lg drawing-start', () => {
        startButton.remove();
        header.inert = tools.inert = false;
        stopCountdown = startCountdown(time, DRAW_SECONDS, () => finish());
    });
    startButton.textContent = 'Countdown starten';
    header.inert = tools.inert = true;

    board.append(header, canvas, tools, startButton);
    document.body.appendChild(board);
    document.body.classList.add('drawing-open');
    markActive();
    resize();
    window.addEventListener('resize', resize);

    function finish() {
        stopCountdown();
        window.removeEventListener('resize', resize);
        board.remove();
        document.body.classList.remove('drawing-open');
        onFinish(canvas);
    }
}
