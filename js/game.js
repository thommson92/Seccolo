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
let allCards = [];
let shuffledActivities = [];
let currentActivityIndex = 0;
let currentStep = 0;
let multiStepPlayers = [];
let shownText = null; // Vorlage der sichtbaren Karte, null bei Bombe, Imposter und Spielende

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

// Textkarte mit den ausgelosten Spielern anzeigen
function showCardText(text) {
    shownText = text;
    showText(document.getElementById('activityContainer'), replacePlaceholders(text, multiStepPlayers));
}

// Lücken im Text füllen und merken, was schon dran war, auch über mehrere Runden
function fillCardText(activity) {
    const usedOptions = JSON.parse(sessionStorage.getItem('usedOptions') || '[]');
    // Was in dieser Runde als eigene Karte vorkommt, soll nicht zusätzlich in einer Lücke stehen
    const roundIds = shuffledActivities.map(card => card.id);
    const otherCards = allCards.filter(card => !roundIds.includes(card.id));
    const { text, used } = fillBlanks(activity, otherCards, usedOptions);
    sessionStorage.setItem('usedOptions', JSON.stringify(used));
    return text;
}

function setButtonsVisible(visible) {
    document.getElementById('nextButton').classList.toggle('d-none', !visible);
    document.getElementById('playersButton').classList.toggle('d-none', !visible);
}

// Link zu einem Spiel mit den aktuellen Spielern
function gameUrl(playedIds) {
    const playerParams = players.map((player, index) => `player${index}=${encodeURIComponent(player)}`).join('&');
    // Kommas bleiben unkodiert, sonst würde der Link nach vielen Runden zu lang
    const activityParam = playedIds.length > 0 ? `&activityIds=${playedIds.map(encodeURIComponent).join(',')}` : '';
    const modeParam = tableMode ? '&mode=tisch' : '';
    return `game.html?${playerParams}${activityParam}${modeParam}`;
}

// Nach jeder Änderung an players: kommende Karten anpassen und den Link aktualisieren,
// damit die Änderung auch ein Neuladen der Seite übersteht
function applyPlayerChange() {
    // Bei currentStep 1 ist die sichtbare Karte noch nicht zu Ende
    shuffledActivities = adaptRound(shuffledActivities, currentActivityIndex + currentStep, allCards, {
        playerCount: players.length,
        tableMode,
        playedIds: playedActivityIds
    });
    history.replaceState(null, '', gameUrl(playedActivityIds));
}

function addPlayer(name) {
    players.push(name);
    applyPlayerChange();
}

function removePlayer(name) {
    players.splice(players.indexOf(name), 1);
    applyPlayerChange();

    // Steht die Person auf der sichtbaren Karte, springt jemand anderes ein
    const position = multiStepPlayers.indexOf(name);
    if (shownText === null || position === -1) return;
    const [substitute] = shuffle(players.filter(player => !multiStepPlayers.includes(player)));
    if (substitute !== undefined) {
        multiStepPlayers[position] = substitute;
        showCardText(shownText);
        return;
    }

    // Zu wenige Spieler für diese Karte, also weiter zur nächsten
    currentActivityIndex += currentStep;
    currentStep = 0;
    showNextActivity();
}

// Nächste Aktivität anzeigen
function showNextActivity() {
    const activityContainer = document.getElementById('activityContainer');
    const nextButton = document.getElementById('nextButton');

    if (currentActivityIndex >= shuffledActivities.length) { // || currentActivityIndex == 20)
        shownText = null;
        showText(activityContainer, 'Das Spiel ist vorbei! Prost!');
        nextButton.textContent = "Neues Spiel starten";
        nextButton.addEventListener('click', () => {
            window.location.href = gameUrl(mergePlayedIds(shuffledActivities, playedActivityIds));
        });
        return;
    }

    const activity = shuffledActivities[currentActivityIndex];
    activityContainer.classList.remove('bomb-exploded');

    // Bombe und Imposter haben einen eigenen Ablauf. "Weiter" und "Spieler ändern" erscheinen erst danach
    if (activity.category === 'bombe' || activity.category === 'imposter') {
        currentActivityIndex++;
        shownText = null;
        setButtonsVisible(false);
        const onDone = () => setButtonsVisible(true);
        if (activity.category === 'bombe') {
            startBomb(activityContainer, activity, getRandomPlayers(1)[0], onDone);
        } else {
            startImposter(activityContainer, activity, players, onDone);
        }
        return;
    }

    if (currentStep === 0) {
        multiStepPlayers = getRandomPlayers(activity.playersNeeded);
        showCardText(fillCardText(activity));

        if (activity.multiStep) {
            currentStep = 1;
        } else {
            currentActivityIndex++;
        }
    } else {
        showCardText(activity.text[1]);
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
    allCards = await getCards('../activities/');
    nextButton.disabled = false;

    if (allCards.length === 0) {
        showText(activityContainer, 'Die Karten konnten nicht geladen werden. Prüfe deine Internetverbindung.');
        nextButton.textContent = 'Nochmal versuchen';
        nextButton.addEventListener('click', () => window.location.reload());
        return;
    }

    shuffledActivities = ensureCategoryDistribution(allCards, {
        playerCount: players.length,
        tableMode,
        playedIds: playedActivityIds
    });
    nextButton.addEventListener('click', showNextActivity);
    document.getElementById('playersButton').disabled = false;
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