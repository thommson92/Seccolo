// Sichtbarer Countdown. Am Ende kommen Ton und Vibration, wo der Browser es unterstützt.

import { createAudio, playTimeUp } from './sound.js';

// Zeigt die restlichen Sekunden in element an und ruft onEnd auf, sobald sie abgelaufen sind.
// Muss beim Klick auf einen Knopf starten, sonst bleibt der Ton stumm. Gibt eine Funktion zum Abbrechen zurück.
export function startCountdown(element, seconds, onEnd, { silent = false } = {}) {
    const audio = silent ? null : createAudio();
    const end = Date.now() + seconds * 1000;

    const close = () => { if (audio && audio.state !== 'closed') audio.close(); };
    const update = () => {
        const left = Math.max(0, Math.ceil((end - Date.now()) / 1000));
        element.textContent = left;
        if (left > 0) return;
        clearInterval(timer);
        playTimeUp(audio);
        if (!silent && navigator.vibrate) navigator.vibrate(400);
        setTimeout(close, 1000);
        onEnd();
    };
    const timer = setInterval(update, 200);
    element.textContent = seconds;

    return () => {
        clearInterval(timer);
        close();
    };
}
