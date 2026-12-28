import { loadCards, storeCards } from './cards.js';
import { settings } from './session.js';

const startForm = document.getElementById('startForm');
const playerRange = document.getElementById('playerRange');

function updatePlayerCount() {
    document.getElementById('playerCount').textContent = `${playerRange.value} Spieler`;
}

playerRange.addEventListener('input', updatePlayerCount);

// Einstellungen beim Tippen auf „Weiter“ merken und bei der Rückkehr zur Startseite wieder einsetzen
startForm.addEventListener('submit', () => {
    settings.save(Object.fromEntries(new FormData(startForm)));
});

const savedSettings = settings.load();
if (savedSettings) {
    playerRange.value = savedSettings.players;
    startForm.elements.mode.value = savedSettings.mode;
}
updatePlayerCount();

// Karten schon hier laden, damit das Spiel später sofort starten kann.
// Klappt das nicht rechtzeitig, holt game.js es nach.
loadCards('./activities/').then(storeCards);

// Immer das aktuelle Jahr zeigen, das Jahr im HTML gilt nur ohne JavaScript
document.getElementById('copyrightYear').textContent = new Date().getFullYear();
