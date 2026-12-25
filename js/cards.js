// Lädt die Karten und merkt sie sich für diese Browser-Sitzung.
// Wird von der Startseite und vom Spiel verwendet.

const CARD_FILES = [
  'activitiesAll.json', 'activitiesDouble.json', 'activitiesTripple.json',
  'activitySingle.json', 'allDrink.json', 'aufDieEins.json', 'categories.json', 'drinkRules.json',
  'imposter.json', 'koffer.json', 'satzbildung.json', 'single.json', 'sprichwort.json',
  'tischkarten.json', 'vote.json'
];

const CARD_STORAGE_KEY = 'activities';

// Ergänzt Angaben, die in Dateien mit Kurzform fehlen
function prepareArray(tempAkt, dateiname) {
  if (dateiname.includes("categorie")) {
    tempAkt.forEach(activity => {
      activity.playersNeeded = 1;
      activity.multiStep = false;
      activity.category = "categories";
      activity.endAfterRows = 0;
    });
  } else if (dateiname.includes("vote")) {
    tempAkt.forEach(activity => {
      activity.playersNeeded = 0;
      activity.category = "vote";
      activity.endAfterRows = 0;
    });
  } else if (dateiname.includes("allDrink")) {
    tempAkt.forEach(activity => {
      activity.playersNeeded = 0;
      activity.category = "allDrink";
      activity.endAfterRows = 0;
      activity.multiStep = false;
    });
  }
  else if (dateiname.includes("activitySingle")) {
    tempAkt.forEach(activity => {
      activity.playersNeeded = 1;
      activity.category = "singlePlayerActivity";
      activity.endAfterRows = 0;
      activity.multiStep = false;
    });
  }
  else if (dateiname.includes("imposter")) {
    tempAkt.forEach(activity => {
      activity.playersNeeded = 0;
      activity.minPlayers = 3;
      activity.category = "imposter";
      activity.endAfterRows = 0;
      activity.multiStep = false;
    });
  }
  return tempAkt
}

// Lädt alle Kartendateien gleichzeitig. Fehlt eine, bleiben die übrigen spielbar.
async function loadCards(folder) {
  let complete = true;
  const cardLists = await Promise.all(CARD_FILES.map(async file => {
    try {
      const response = await fetch(folder + file);
      if (!response.ok) throw new Error(`Status ${response.status}`);
      return prepareArray(await response.json(), file);
    } catch (err) {
      complete = false;
      console.error(`Fehler beim Laden der Datei ${file}:`, err.message);
      return [];
    }
  }));
  return { cards: cardLists.flat(), complete };
}

// Speichert nur vollständige Karten, sonst würden fehlende bis zum Sitzungsende fehlen
function storeCards({ cards, complete }) {
  if (complete) sessionStorage.setItem(CARD_STORAGE_KEY, JSON.stringify(cards));
}

// Gibt die gemerkten Karten zurück und lädt sie, falls noch keine da sind
async function getCards(folder) {
  const stored = sessionStorage.getItem(CARD_STORAGE_KEY);
  if (stored) return JSON.parse(stored);
  const result = await loadCards(folder);
  storeCards(result);
  return result.cards;
}
