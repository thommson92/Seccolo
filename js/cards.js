// Lädt die Karten und merkt sie sich für diese Browser-Sitzung.
// Wird von der Startseite und vom Spiel verwendet. Das Kartenformat steht in docs/karten.md.

export const CARD_FILES = [
    'activitiesAll.json', 'activitiesDouble.json', 'activitiesTripple.json',
    'activitySingle.json', 'allDrink.json', 'aufDieEins.json', 'categories.json', 'drinkRules.json',
    'falscheAntwort.json', 'geheimauftrag.json', 'handyBier.json', 'handyBoeseSechs.json', 'handyEntenrennen.json', 'handyGluecksrad.json', 'handyHuetchen.json', 'handyKrokodil.json', 'handyMaexchen.json', 'handyMalen.json',
    'handySkala.json', 'handyTicTacToe.json', 'handyVerboten.json', 'handyVierGewinnt.json', 'handyWerBinIch.json', 'handyWortwuerfel.json', 'handyWuerfelblock.json', 'imposter.json', 'koffer.json', 'quizBlamieren.json', 'quizBuchstaben.json', 'quizJahr.json', 'quizPromillionaer.json', 'quizSortieren.json',
    'quizStimmts.json', 'quizWerLuegt.json', 'quizZocken.json', 'satzbildung.json', 'schaetzfragen.json', 'single.json', 'sprichwort.json',
    'tischkarten.json', 'vote.json'
];

// Bei einem geänderten Kartenformat oder einer neuen Datei hochzählen, sonst nutzt ein offener Tab nach dem Update alte Karten
const CARD_STORAGE_KEY = 'cards9';

// Lädt alle Kartendateien gleichzeitig. Fehlt eine, bleiben die übrigen spielbar.
export async function loadCards(folder) {
    let complete = true;
    const cardLists = await Promise.all(CARD_FILES.map(async file => {
        try {
            const response = await fetch(folder + file);
            if (!response.ok) throw new Error(`Status ${response.status}`);
            return await response.json();
        } catch (err) {
            complete = false;
            console.error(`Fehler beim Laden der Datei ${file}:`, err.message);
            return [];
        }
    }));
    return { cards: cardLists.flat(), complete };
}

// Speichert nur vollständige Karten, sonst würden fehlende bis zum Sitzungsende fehlen
export function storeCards({ cards, complete }) {
    if (complete) sessionStorage.setItem(CARD_STORAGE_KEY, JSON.stringify(cards));
}

// Holt die gemerkten Karten oder lädt sie, falls noch keine da sind. complete ist false, wenn eine Datei fehlt
export async function getCardsWithStatus(folder) {
    const stored = sessionStorage.getItem(CARD_STORAGE_KEY);
    if (stored) return { cards: JSON.parse(stored), complete: true };
    const result = await loadCards(folder);
    storeCards(result);
    return result;
}

export const getCards = async folder => (await getCardsWithStatus(folder)).cards;
