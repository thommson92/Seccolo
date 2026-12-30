import { loadCards, storeCards } from './cards.js';
import { receiveHandover } from './handover.js';
import { forgetProgress, playedIds, settings } from './session.js';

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
const loading = loadCards('./activities/');
loading.then(storeCards);

// Link von einem anderen Handy. hashchange, falls die Startseite in diesem Tab schon offen ist
const receive = () => receiveHandover(loading, document.getElementById('handoverMessage'));
receive();
window.addEventListener('hashchange', receive);

// "Gespielte Karten vergessen" gibt es nur, wenn sich das Handy welche gemerkt hat
const forgetButton = document.getElementById('forgetButton');
const updateForgetButton = () => forgetButton.classList.toggle('d-none', playedIds.load().length === 0);
window.addEventListener('pageshow', updateForgetButton); // Auch beim Zurückgehen aus dem Spiel
forgetButton.addEventListener('click', () => {
    if (!confirm('Sollen alle Karten wieder als neu gelten? Seccolo vergisst dann auch, wer welches Spiel schon hatte.')) return;
    forgetProgress();
    updateForgetButton();
});

// Immer das aktuelle Jahr zeigen, das Jahr im HTML gilt nur ohne JavaScript
document.getElementById('copyrightYear').textContent = new Date().getFullYear();
