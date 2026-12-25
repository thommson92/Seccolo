function updatePlayerCount(value) {
    // Spieleranzahl aktualisieren
    document.getElementById('playerCount').textContent = value + (value === '1' ? ' Spieler' : ' Spieler');
    document.getElementById('hiddenPlayerInput').value = value;
}

// Karten schon hier laden, damit das Spiel später sofort starten kann.
// Klappt das nicht rechtzeitig, holt game.js es nach.
loadCards('./activities/').then(storeCards);

// Immer das aktuelle Jahr zeigen, das Jahr im HTML gilt nur ohne JavaScript
document.getElementById('copyrightYear').textContent = new Date().getFullYear();
