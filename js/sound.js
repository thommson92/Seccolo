// Töne ohne Audiodateien. Ton darf der Browser erst nach einem Tippen abspielen,
// createAudio() muss deshalb beim Klick auf einen Knopf aufgerufen werden.

export function createAudio() {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return null;
    const audio = new AudioContextClass();
    // Schon beim Tippen einschalten: Bis zum ersten Ton vergehen oft viele Sekunden, dann erlaubt ihn Safari nicht mehr sicher
    audio.resume().catch(() => {});
    return audio;
}

function playTone(audio, frequency, seconds) {
    if (!audio) return;
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();
    oscillator.frequency.value = frequency;
    gain.gain.setValueAtTime(0.3, audio.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + seconds);
    oscillator.connect(gain).connect(audio.destination);
    oscillator.start();
    oscillator.stop(audio.currentTime + seconds);
}

export const playTick = audio => playTone(audio, 900, 0.05);

export const TIME_UP_SECONDS = 1.6;

// Hupe wie im Stadion: zwei kurze Stöße und ein langer. Die hohen Töne hört man auch über einen kleinen Handylautsprecher
export function playTimeUp(audio) {
    if (!audio) return;
    const volume = audio.createGain();
    volume.gain.value = 0;
    volume.connect(audio.destination);
    for (const [start, seconds] of [[0, 0.18], [0.28, 0.18], [0.56, TIME_UP_SECONDS - 0.56]]) {
        const from = audio.currentTime + start;
        volume.gain.setValueAtTime(0, from);
        volume.gain.linearRampToValueAtTime(0.3, from + 0.02);
        volume.gain.setValueAtTime(0.3, from + seconds - 0.08);
        volume.gain.linearRampToValueAtTime(0, from + seconds);
    }
    for (const frequency of [466, 587, 740]) {
        const oscillator = audio.createOscillator();
        oscillator.type = 'sawtooth';
        oscillator.frequency.value = frequency;
        oscillator.connect(volume);
        oscillator.start();
        oscillator.stop(audio.currentTime + TIME_UP_SECONDS);
    }
}

export function playExplosion(audio) {
    if (!audio) return;
    const seconds = 1.2;
    const buffer = audio.createBuffer(1, audio.sampleRate * seconds, audio.sampleRate);
    const samples = buffer.getChannelData(0);
    for (let i = 0; i < samples.length; i++) {
        samples[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / samples.length, 3);
    }
    const source = audio.createBufferSource();
    source.buffer = buffer;
    source.connect(audio.destination);
    source.start();
}
