import { loadCards, storeCards } from './cards.js';
import { GAME_GROUPS } from './games.js';
import { settings } from './session.js';

const startForm = document.getElementById('startForm');
const playerRange = document.getElementById('playerRange');

function updatePlayerCount() {
    document.getElementById('playerCount').textContent = `${playerRange.value} Spieler`;
}

playerRange.addEventListener('input', updatePlayerCount);

// Auswahl der einzelnen Spiele
const gameSelect = document.getElementById('gameSelect');
for (const { label, games } of GAME_GROUPS) {
    const group = document.createElement('optgroup');
    group.label = label;
    for (const game of games) {
        const option = new Option(game.minPlayers ? `${game.label} (ab ${game.minPlayers})` : game.label, game.id);
        option.dataset.minPlayers = game.minPlayers || 2;
        group.append(option);
    }
    gameSelect.append(group);
}

// Der Regler beginnt bei der Spielerzahl, die das gewählte Spiel mindestens braucht. Steht er darunter, rückt er nach
function updateGame() {
    playerRange.min = gameSelect.selectedOptions[0].dataset.minPlayers || 2;
    updatePlayerCount();
    document.getElementById('countSection').classList.toggle('d-none', gameSelect.value === '');
}

gameSelect.addEventListener('change', updateGame);

// Einstellungen beim Tippen auf „Weiter“ merken und bei der Rückkehr zur Startseite wieder einsetzen
startForm.addEventListener('submit', () => {
    settings.save(Object.fromEntries(new FormData(startForm)));
});

const savedSettings = settings.load();
if (savedSettings) {
    playerRange.value = savedSettings.players;
    startForm.elements.mode.value = savedSettings.mode;
    gameSelect.value = savedSettings.game || '';
    startForm.elements.count.value = savedSettings.count;
}
updateGame();

// Karten schon hier laden, damit das Spiel später sofort starten kann.
// Klappt das nicht rechtzeitig, holt game.js es nach.
loadCards('./activities/').then(storeCards);

// Immer das aktuelle Jahr zeigen, das Jahr im HTML gilt nur ohne JavaScript
document.getElementById('copyrightYear').textContent = new Date().getFullYear();
