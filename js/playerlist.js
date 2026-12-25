// Dialog "Spieler ändern" während des Spiels. Die Änderung selbst machen
// addPlayer() und removePlayer() in js/game.js.

import { addPlayer, players, removePlayer } from './game.js';

const MIN_PLAYERS = 2;
const MAX_PLAYERS = 12;

function showPlayersMessage(text) {
    const message = document.getElementById('playersMessage');
    message.textContent = text;
    message.classList.toggle('d-none', !text);
}

function renderPlayers() {
    const rows = players.map(player => {
        const row = document.createElement('li');
        row.className = 'list-group-item d-flex justify-content-between align-items-center gap-2';

        const name = document.createElement('span');
        name.className = 'text-break';
        name.textContent = player;

        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'btn btn-outline-danger btn-sm flex-shrink-0';
        button.textContent = 'Entfernen';
        button.setAttribute('aria-label', `${player} entfernen`);
        button.disabled = players.length <= MIN_PLAYERS;
        button.addEventListener('click', () => {
            removePlayer(player);
            showPlayersMessage('');
            renderPlayers();
        });

        row.append(name, button);
        return row;
    });
    document.getElementById('playersList').replaceChildren(...rows);

    const full = players.length >= MAX_PLAYERS;
    document.getElementById('newPlayerName').disabled = full;
    document.getElementById('addPlayerButton').disabled = full;

    let hint = '';
    if (full) hint = `Mehr als ${MAX_PLAYERS} Spieler gehen nicht.`;
    if (players.length <= MIN_PLAYERS) hint = `Es müssen mindestens ${MIN_PLAYERS} Spieler bleiben.`;
    document.getElementById('playersHint').textContent = hint;
}

document.getElementById('addPlayerForm').addEventListener('submit', event => {
    event.preventDefault();
    const input = document.getElementById('newPlayerName');
    const name = input.value.trim();

    if (!name) {
        showPlayersMessage('Bitte einen Namen eingeben!');
        return;
    }
    if (players.includes(name)) {
        showPlayersMessage('Keine doppelten Namen erlaubt!');
        return;
    }

    addPlayer(name);
    input.value = '';
    showPlayersMessage('');
    renderPlayers();
});

document.getElementById('playersModal').addEventListener('show.bs.modal', () => {
    showPlayersMessage('');
    renderPlayers();
});
