// Countdown und Stoppuhr. Am Ende eines Countdowns kommen Ton und Vibration, wo der Browser es unterstützt.

import { createAudio, playTick, playTimeUp, TIME_UP_SECONDS } from './sound.js';
import { addParagraph } from './view.js';

const TICKING_SECONDS = 3; // So viele Sekunden vor dem Ende tickt es

let stopHorn = null; // Bricht die Hupe ab, die nach dem Ende eines Countdowns noch läuft

// Zeigt die restlichen Sekunden in element an und ruft onEnd auf, sobald sie abgelaufen sind.
// Muss beim Klick auf einen Knopf starten, sonst bleibt der Ton stumm. Gibt eine Funktion zum Abbrechen zurück.
// Nach dem Ende bewirkt sie nichts mehr, sonst würde ein Spiel beim Aufräumen die Hupe abschneiden.
export function startCountdown(element, seconds, onEnd) {
    const audio = createAudio();
    const end = Date.now() + seconds * 1000;
    let shown = seconds;

    const close = () => { if (audio && audio.state !== 'closed') audio.close(); };
    const update = () => {
        const left = Math.max(0, Math.ceil((end - Date.now()) / 1000));
        if (left === shown) return;
        shown = left;
        element.textContent = left;
        if (left > 0) {
            if (left <= TICKING_SECONDS) playTick(audio);
            return;
        }
        clearInterval(timer);
        playTimeUp(audio);
        stopHorn = close;
        if (navigator.vibrate) navigator.vibrate([300, 100, 300, 100, 600]);
        setTimeout(close, (TIME_UP_SECONDS + 0.5) * 1000);
        onEnd();
    };
    const timer = setInterval(update, 100);
    element.textContent = seconds;

    return () => {
        if (shown === 0) return;
        clearInterval(timer);
        close();
    };
}

// Zählt die Sekunden hoch, ohne Ton. Gibt eine Funktion zum Anhalten zurück.
function startStopwatch(element) {
    const start = Date.now();
    const timer = setInterval(() => { element.textContent = Math.floor((Date.now() - start) / 1000); }, 100);
    element.textContent = 0;
    return () => clearInterval(timer);
}

// --- Countdown und Stoppuhr unter einer Textkarte ---

let resetRunning = null; // Setzt die laufende Zeit zurück. Es läuft immer höchstens eine

// Beim Verlassen einer Karte aufrufen, sonst ertönt das Signal mitten in der nächsten
export function resetCardTimer() {
    resetRunning?.();
    stopHorn?.();
    stopHorn = null;
}

// Zeit mit einem Knopf zum Starten und Anhalten, beliebig oft. Mit seconds ein Countdown, sonst eine Stoppuhr
export function addCardTimer(container, seconds) {
    const name = seconds ? 'Countdown' : 'Stoppuhr';
    const time = addParagraph(container, '', 'countdown mt-3 mb-0');
    time.setAttribute('role', 'timer');
    const hint = seconds
        ? addParagraph(container, '🔊 Stummmodus aus und Ton laut, dann hören alle das Ende.', 'mb-0')
        : null;
    const action = document.createElement('div');
    action.className = 'card-action';
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'btn btn-primary w-100';
    action.appendChild(button);
    container.appendChild(action);

    let stop = null;

    function showReady() {
        time.textContent = seconds || 0;
        button.textContent = `${name} starten`;
        hint?.classList.remove('invisible');
        time.classList.remove('countdown-over');
    }

    function halt() {
        stop();
        stop = null;
        resetRunning = null;
        button.textContent = 'Nochmal starten';
    }

    button.addEventListener('click', () => {
        if (stop) {
            halt();
            return;
        }
        resetCardTimer();
        time.classList.remove('countdown-over');
        hint?.classList.add('invisible'); // Behält den Platz, damit nichts springt
        button.textContent = 'Stopp';
        resetRunning = () => {
            halt();
            showReady();
        };
        stop = seconds
            ? startCountdown(time, seconds, () => {
                // Nicht halt(), das würde den Ton abschneiden
                stop = null;
                resetRunning = null;
                time.textContent = 'Zeit ist um!';
                time.classList.add('countdown-over');
                button.textContent = 'Nochmal starten';
            })
            : startStopwatch(time);
    });
    showReady();
}
