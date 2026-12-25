import fs from 'node:fs';
import path from 'node:path';
import { loadCards } from '../js/cards.js';

export const CARD_DIR = path.join(import.meta.dirname, '..', 'activities');

export const readCardFile = file => JSON.parse(fs.readFileSync(path.join(CARD_DIR, file), 'utf8'));

// Lädt die Karten mit dem echten js/cards.js, nur kommen die Dateien von der Festplatte
export async function loadAllCards() {
    globalThis.fetch = async file => ({ ok: true, json: async () => JSON.parse(fs.readFileSync(file, 'utf8')) });
    const { cards, complete } = await loadCards(CARD_DIR + path.sep);
    if (!complete) throw new Error('Mindestens eine Kartendatei ließ sich nicht laden, siehe Meldung oben');
    return cards;
}
