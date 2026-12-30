// Fragt die Namen der Spieler ab und startet das Spiel

import { names as storedNames } from './session.js';

// URL-Parameter lesen
const urlParams = new URLSearchParams(window.location.search);
const playerCount = parseInt(urlParams.get('players'), 10);
const tableMode = urlParams.get('mode') === 'tisch';

// Spieleranzahl validieren
if (isNaN(playerCount) || playerCount < 2 || playerCount > 12) {
    document.body.innerHTML = '<div class="alert alert-danger">Ungültige Spieleranzahl!</div>';
    throw new Error('Ungültige Spieleranzahl');
}

// Spielerfelder erstellen
const playerInputs = document.getElementById('playerInputs');
for (let i = 1; i <= playerCount; i++) {
    const inputGroup = document.createElement('div');
    inputGroup.className = 'mb-3';
    // eslint-disable-next-line no-restricted-syntax -- i ist immer eine Zahl, Namen kommen erst unten über value dazu
    inputGroup.innerHTML = `
        <label for="player${i}" class="form-label">Spieler ${i}:</label>
        <input type="text" class="form-control" id="player${i}" name="player${i}" required>
    `;
    playerInputs.appendChild(inputGroup);
}

// Schon eingetippte Namen wieder einsetzen und jede Eingabe sofort merken, auch halb ausgefüllt.
// Wurde die Spielerzahl kleiner, bleiben die übrigen Namen gemerkt, falls sie wieder größer wird.
const nameInputs = [...playerInputs.querySelectorAll('input')];
const savedNames = storedNames.load();
nameInputs.forEach((input, index) => {
    input.value = savedNames[index] ?? '';
});
playerInputs.addEventListener('input', () => {
    storedNames.save([...nameInputs.map(input => input.value), ...savedNames.slice(playerCount)]);
});

// Formular validieren und abschicken
document.getElementById('playerForm').addEventListener('submit', event => {
    event.preventDefault();

    const names = [];
    let hasEmptyField = false;
    const errorAlert = document.getElementById('errorAlert');

    // Namen sammeln und überprüfen
    for (let i = 1; i <= playerCount; i++) {
        const input = document.getElementById(`player${i}`);
        const name = input.value.trim();

        if (!name) {
            hasEmptyField = true;
        } else {
            names.push(name);
        }
    }

    // Fehler anzeigen, wenn ein Feld leer ist
    if (hasEmptyField) {
        errorAlert.textContent = 'Alle Namen müssen ausgefüllt sein!';
        errorAlert.classList.remove('d-none');
        return;
    }

    // Überprüfung auf doppelte Namen
    const uniqueNames = new Set(names);
    if (uniqueNames.size !== names.length) {
        errorAlert.textContent = 'Keine doppelten Namen erlaubt!';
        errorAlert.classList.remove('d-none');
        return;
    }

    // Weiter zum Spiel
    errorAlert.classList.add('d-none');
    const queryParams = new URLSearchParams();
    names.forEach((name, index) => queryParams.append(`player${index + 1}`, name));
    if (tableMode) queryParams.append('mode', 'tisch');
    // Einzeln gewähltes Spiel weitergeben, geprüft wird es in js/games.js
    if (urlParams.get('game')) queryParams.append('game', urlParams.get('game'));
    window.location.href = `game.html?${queryParams.toString()}`;
});
