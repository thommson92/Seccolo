// Spielarten mit eigenem Ablauf statt nur einem Kartentext.
// Jede Funktion bekommt den Container und ruft onDone auf, sobald es normal weitergehen darf.

function addParagraph(container, text, className = '') {
    const paragraph = document.createElement('p');
    paragraph.textContent = text;
    paragraph.className = className;
    container.appendChild(paragraph);
}

function addButton(container, label, onClick) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = label;
    button.className = 'btn btn-primary w-100 mt-3';
    button.addEventListener('click', onClick, { once: true });
    container.appendChild(button);
}

// --- Bombe ---

const BOMB_MIN_SECONDS = 15;
const BOMB_MAX_SECONDS = 45;

function playTick(audio) {
    if (!audio) return;
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();
    oscillator.frequency.value = 900;
    gain.gain.setValueAtTime(0.3, audio.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + 0.05);
    oscillator.connect(gain).connect(audio.destination);
    oscillator.start();
    oscillator.stop(audio.currentTime + 0.05);
}

function playExplosion(audio) {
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

function startBomb(container, activity, starter, onDone) {
    showText(container, `Bombe! Kategorie: ${activity.bombText}`);
    addParagraph(container, `${starter} beginnt. Nenne etwas Passendes und gib das Handy schnell weiter. ` +
        'Nichts darf doppelt genannt werden. Wer das Handy hält, wenn es knallt, trinkt 3 Schlücke.', 'mt-3 mb-0');
    addButton(container, 'Bombe zünden', () => {
        // Ton darf der Browser erst nach einem Tippen abspielen
        const AudioContextClass = window.AudioContext || window.webkitAudioContext;
        const audio = AudioContextClass ? new AudioContextClass() : null;

        // Bildschirm anlassen, sonst sperrt sich das Handy beim Herumgeben
        let wakeLock = null;
        let exploded = false;
        if (navigator.wakeLock) {
            navigator.wakeLock.request('screen').then(lock => {
                wakeLock = lock;
                if (exploded) lock.release();
            }).catch(() => {});
        }

        showText(container, activity.bombText);
        addParagraph(container, '💣', 'bomb mb-0');
        container.classList.add('bomb-ticking');

        // Gleichmäßiges Ticken, damit niemand den Knall vorhersehen kann
        playTick(audio);
        const ticking = setInterval(() => playTick(audio), 600);
        const seconds = BOMB_MIN_SECONDS + Math.random() * (BOMB_MAX_SECONDS - BOMB_MIN_SECONDS);

        setTimeout(() => {
            exploded = true;
            clearInterval(ticking);
            playExplosion(audio);
            if (navigator.vibrate) navigator.vibrate(800);
            if (wakeLock) wakeLock.release();
            container.classList.remove('bomb-ticking');
            container.classList.add('bomb-exploded');
            showText(container, 'BUMM!');
            addParagraph(container, 'Wer das Handy gerade hält, trinkt 3 Schlücke.', 'mt-3 mb-0');

            // Kurz warten, damit beim Weitergeben niemand aus Versehen weitertippt
            setTimeout(() => {
                if (audio) audio.close();
                onDone();
            }, 1500);
        }, seconds * 1000);
    });
}

// --- Imposter ---

function startImposter(container, activity, playersInOrder, onDone) {
    const imposter = playersInOrder[Math.floor(Math.random() * playersInOrder.length)];
    const starter = playersInOrder[Math.floor(Math.random() * playersInOrder.length)];

    function askForPlayer(index) {
        if (index === playersInOrder.length) {
            showDiscussion();
            return;
        }
        const player = playersInOrder[index];
        showText(container, `Gib das Handy an ${player}`);
        addParagraph(container, 'Alle anderen schauen weg.', 'mt-3 mb-0');
        addButton(container, `Ich bin ${player}, zeigen`, () => showSecret(index));
    }

    function showSecret(index) {
        if (playersInOrder[index] === imposter) {
            showText(container, 'Du bist der Imposter!');
            addParagraph(container, `Thema: ${activity.topic}. Das Wort kennst du nicht. Lass dir nichts anmerken.`, 'mt-3 mb-0');
        } else {
            showText(container, activity.word);
            addParagraph(container, `Thema: ${activity.topic}. Merk dir das Wort und verrate es nicht.`, 'mt-3 mb-0');
        }
        addButton(container, 'Gemerkt, verdecken', () => askForPlayer(index + 1));
    }

    function showDiscussion() {
        showText(container, 'Findet den Imposter!');
        addParagraph(container, `Das Handy geht zurück an den Spielleiter. ${starter} beginnt. Reihum sagt jeder ein Wort, ` +
            'das zum geheimen Wort passt. Danach zeigen alle auf 3 auf die Person, die sie verdächtigen.', 'mt-3 mb-0');
        addButton(container, 'Auflösen', showSolution);
    }

    function showSolution() {
        showText(container, `${imposter} war der Imposter!`);
        addParagraph(container, `Das Wort war: ${activity.word}`, 'mt-3 fw-bold');
        addParagraph(container, 'Habt ihr mehrheitlich richtig getippt, trinkt der Imposter 3 Schlücke. ' +
            'Sonst trinken alle anderen 2 Schlücke.', 'mb-0');
        onDone();
    }

    showText(container, 'Imposter!');
    addParagraph(container, 'Alle sehen gleich heimlich dasselbe Wort, nur eine Person nicht. ' +
        'Das Handy geht einmal reihum.', 'mt-3 mb-0');
    addButton(container, 'Los geht\'s', () => askForPlayer(0));
}
