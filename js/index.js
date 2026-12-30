import { loadCards, storeCards } from './cards.js';
import { GAME_GROUPS } from './games.js';
import { receiveHandover } from './handover.js';
import { countProgress } from './progress.js';
import { playedIds, settings, usedOptions } from './session.js';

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
}

gameSelect.addEventListener('change', updateGame);

// Einstellungen beim Verlassen der Startseite merken und bei der Rückkehr wieder einsetzen
const saveSettings = () => settings.save(Object.fromEntries(new FormData(startForm)));
startForm.addEventListener('submit', saveSettings);
document.getElementById('progressLink').addEventListener('click', saveSettings);

const savedSettings = settings.load();
if (savedSettings) {
    playerRange.value = savedSettings.players;
    startForm.elements.mode.value = savedSettings.mode;
    gameSelect.value = savedSettings.game || '';
}
updateGame();

// Karten schon hier laden, damit das Spiel später sofort starten kann.
// Klappt das nicht rechtzeitig, holt game.js es nach.
const loading = loadCards('./activities/');
loading.then(storeCards);

// Link von einem anderen Handy. hashchange, falls die Startseite in diesem Tab schon offen ist
const receive = () => receiveHandover(loading, document.getElementById('handoverMessage'));
receive();
window.addEventListener('hashchange', receive);

// Kreis oben rechts: Der Bogen zeigt, welcher Anteil der Karten schon gespielt ist
async function updateProgress() {
    const { cards, complete } = await loading;
    const { played, count } = countProgress(cards, { playedIds: playedIds.load(), usedOptions: usedOptions.load() });
    const arc = document.getElementById('progressArc');
    arc.classList.toggle('d-none', !complete || played === 0); // Mit fehlenden Karten wäre der Anteil falsch
    arc.setAttribute('stroke-dasharray', `${100 * played / count} 100`);
}
window.addEventListener('pageshow', updateProgress); // Auch beim Zurückgehen aus dem Spiel

// Immer das aktuelle Jahr zeigen, das Jahr im HTML gilt nur ohne JavaScript
document.getElementById('copyrightYear').textContent = new Date().getFullYear();
