// URL-Parameter auslesen und Spielernamen speichern
const urlParams = new URLSearchParams(window.location.search);
const players = [];
urlParams.forEach((value, key) => {
    if (key.startsWith('player')) players.push(value);
});
const tableMode = urlParams.get('mode') === 'tisch';
const playedActivityIdsParam = urlParams.get('activityIds');
const playedActivityIds = playedActivityIdsParam ? playedActivityIdsParam.split(',') : [];

// Falls keine Spieler verfügbar, breche sofort ab
if (players.length === 0) {
    document.body.innerHTML = '<div class="alert alert-danger">Keine Spieler übergeben!</div>';
    throw new Error('Keine Spieler übergeben');
}

// Funktion, um Spieler zufällig auszuwählen
function getRandomPlayers(count) {
    return shuffle(players).slice(0, count);
}

// Karten dieser Runde und wo wir gerade stehen
let shuffledActivities = [];
let currentActivityIndex = 0;
let currentStep = 0;
let multiStepPlayers = [];

// Platzhalter "X" durch Spielernamen ersetzen
function replacePlaceholders(text, selectedPlayers) {
    let index = 0;
    return text.replace(/X/g, placeholder =>
        index < selectedPlayers.length ? selectedPlayers[index++] : placeholder
    );
}

// Text als reinen Text anzeigen. Kein innerHTML: Spielernamen kommen aus der URL
// und könnten sonst fremdes HTML oder JavaScript einschleusen.
function showText(container, text) {
    const heading = document.createElement('h3');
    heading.textContent = text;
    container.replaceChildren(heading);
}

// Nächste Aktivität anzeigen
function showNextActivity() {
    const activityContainer = document.getElementById('activityContainer');
    const nextButton = document.getElementById('nextButton');

    if (currentActivityIndex >= shuffledActivities.length) { // || currentActivityIndex == 20)
        showText(activityContainer, 'Das Spiel ist vorbei! Prost!');
        nextButton.textContent = "Neues Spiel starten";
        nextButton.addEventListener('click', () => {
            const playerParams = players.map((player, index) => `player${index}=${encodeURIComponent(player)}`).join('&');
            // Kommas bleiben unkodiert, sonst würde der Link nach vielen Runden zu lang
            const playedIds = mergePlayedIds(shuffledActivities, playedActivityIds);
            const activityParam = `activityIds=${playedIds.map(encodeURIComponent).join(',')}`;
            const modeParam = tableMode ? '&mode=tisch' : '';
            window.location.href = `game.html?${playerParams}&${activityParam}${modeParam}`;
        });
        return;
    }

    const activity = shuffledActivities[currentActivityIndex];
    activityContainer.classList.remove('bomb-exploded');

    // Bombe und Imposter haben einen eigenen Ablauf, "Weiter" erscheint erst danach
    if (activity.category === 'bombe' || activity.category === 'imposter') {
        currentActivityIndex++;
        nextButton.classList.add('d-none');
        const onDone = () => nextButton.classList.remove('d-none');
        if (activity.category === 'bombe') {
            startBomb(activityContainer, activity, getRandomPlayers(1)[0], onDone);
        } else {
            startImposter(activityContainer, activity, players, onDone);
        }
        return;
    }

    if (currentStep === 0) {
        multiStepPlayers = getRandomPlayers(activity.playersNeeded);
        const activityText = replacePlaceholders(activity.text[0], multiStepPlayers);
        showText(activityContainer, activityText);

        if (activity.multiStep) {
            currentStep = 1;
        } else {
            currentActivityIndex++;
        }
    } else {
        const activityText = replacePlaceholders(activity.text[1], multiStepPlayers);
        showText(activityContainer, activityText);
        currentActivityIndex++;
        currentStep = 0;
    }
}

// Karten holen, Runde zusammenstellen und erste Karte anzeigen
async function startGame() {
    const activityContainer = document.getElementById('activityContainer');
    const nextButton = document.getElementById('nextButton');

    nextButton.disabled = true;
    showText(activityContainer, 'Karten werden geladen …');
    const cards = await getCards('../activities/');
    nextButton.disabled = false;

    if (cards.length === 0) {
        showText(activityContainer, 'Die Karten konnten nicht geladen werden. Prüfe deine Internetverbindung.');
        nextButton.textContent = 'Nochmal versuchen';
        nextButton.addEventListener('click', () => window.location.reload());
        return;
    }

    shuffledActivities = ensureCategoryDistribution(cards, {
        playerCount: players.length,
        tableMode,
        playedIds: playedActivityIds
    });
    nextButton.addEventListener('click', showNextActivity);
    showNextActivity();
}

startGame();

// Bestätigung für "Zurück zum Start"
document.getElementById('backButton').addEventListener('click', function(event) {
    event.preventDefault();
    const confirmBack = confirm("Möchtest du wirklich zum Start zurückkehren? Das Spiel wird beendet.");
    if (confirmBack) {
        window.location.href = "../index.html";
    }
});