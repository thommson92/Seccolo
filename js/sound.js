// Töne ohne Audiodateien. Ton darf der Browser erst nach einem Tippen abspielen,
// createAudio() muss deshalb beim Klick auf einen Knopf aufgerufen werden.

export function createAudio() {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    return AudioContextClass ? new AudioContextClass() : null;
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

export const playTimeUp = audio => playTone(audio, 440, 0.8);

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
