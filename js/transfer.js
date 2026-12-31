// Packt Spieler und Spielstand in einen kurzen Code für einen Link und liest ihn wieder aus.
// Greift nicht auf die Seite zu und ist deshalb testbar.
//
// Der Code besteht aus Bits, je fünf davon werden ein Zeichen aus ALPHABET. Diese Zeichen brauchen
// in einem QR-Code besonders wenig Platz. Karten stehen nicht mit ihrer ID im Code, sondern mit ihrer Stelle
// in der Kartenliste. Ein Fingerabdruck der Liste stellt sicher, dass beide Handys dieselbe haben.

import { formOf, optionsOf, PHONE_CATEGORIES, QUIZ_CATEGORIES, toForm } from './deck.js';

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const FORMAT = 3; // Erhöhen, wenn sich der Aufbau des Codes ändert

const CARD_FORMS = ['normal', 'bomb', 'end'];
const MAX_MENTIONS = 31;

const MIN_PLAYERS = 2;
const MAX_PLAYERS = 12;

// Nur für die neuesten Einträge wird die Reihenfolge übertragen, das hält den Code kurz.
// Sie zählt erst, wenn eine Kategorie durchgespielt ist und ihre ältesten Karten zurückkommen.
const ORDERED_CARDS = 31; // Eine Runde
const ORDERED_OPTIONS = 15;
const ORDERED_PLAYERS = 4; // Pro Kategorie
const ORDERED_STARTERS = 2;

// Einfache Prüfsumme (FNV-1a), auf die gewünschte Anzahl Bits gekürzt
function checksum(text, bits) {
    let hash = 0x811c9dc5;
    for (let i = 0; i < text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 0x01000193);
    return (hash >>> 0) % 2 ** bits;
}

function createWriter() {
    let bits = '';
    return {
        number(value, size) { bits += value.toString(2).padStart(size, '0'); },
        text(value) {
            const bytes = new TextEncoder().encode(value);
            this.number(bytes.length, 12);
            bytes.forEach(byte => this.number(byte, 8));
        },
        get bits() { return bits; }
    };
}

function createReader(bits) {
    let position = 0;
    return {
        number(size) {
            const part = bits.slice(position, position + size);
            if (part.length < size) throw new Error('Der Code ist zu kurz');
            position += size;
            return parseInt(part, 2);
        },
        text() {
            const bytes = Array.from({ length: this.number(12) }, () => this.number(8));
            return new TextDecoder().decode(new Uint8Array(bytes));
        }
    };
}

const bitsFor = count => Math.max(1, Math.ceil(Math.log2(count)));

// Schreibt, welche Einträge aus all in list stehen: die neuesten einzeln in ihrer Reihenfolge, die übrigen
// entweder auch einzeln oder als ein Bit je möglichem Eintrag, je nachdem, was kürzer ist
function writeList(writer, list, all, orderedCount) {
    const size = bitsFor(all.length + 1);
    const positions = new Map(all.map((entry, i) => [entry, i]));
    const known = list.map(entry => positions.get(entry)).filter(i => i !== undefined);
    const ordered = known.slice(0, orderedCount);
    const rest = new Set(known.slice(orderedCount));

    writer.number(ordered.length, size);
    ordered.forEach(i => writer.number(i, size));
    if ((rest.size + 1) * size < all.length) {
        writer.number(0, 1);
        writer.number(rest.size, size);
        rest.forEach(i => writer.number(i, size));
    } else {
        writer.number(1, 1);
        all.forEach((_, i) => writer.number(rest.has(i) ? 1 : 0, 1));
    }
}

function readList(reader, all) {
    const size = bitsFor(all.length + 1);
    const readEntries = () => Array.from({ length: reader.number(size) }, () => all[reader.number(size)]);
    const ordered = readEntries();
    const rest = reader.number(1) === 0 ? readEntries() : all.filter(() => reader.number(1) === 1);
    return [...ordered, ...rest].filter(entry => entry !== undefined);
}

// Alles, worauf sich ein Code beziehen kann, in fester Reihenfolge
function describeCards(cards) {
    const ids = cards.map(card => card.id);
    const options = [...new Set(cards.flatMap(optionsOf))];
    const categories = [...new Set([...cards.map(card => card.category), 'bombe'])];
    const games = categories.filter(category => [...QUIZ_CATEGORIES, ...PHONE_CATEGORIES].includes(category));
    return { ids, options, categories, games, fingerprint: checksum([...ids, ...options].join('\n'), 20) };
}

// Zu jeder Kategorie merkt sich playerHistory zwei Listen, siehe rememberPlayers() in js/deck.js
const historyKeys = categories => categories.flatMap(category => [
    { key: category, limit: ORDERED_PLAYERS },
    { key: `${category}:first`, limit: ORDERED_STARTERS }
]);

// Der Rest einer angefangenen Runde: kommende Karten, wie oft jede Person schon genannt wurde (mentions, in der
// Reihenfolge von players) und wer in einer laufenden Trinkregel, einem Geheimauftrag oder dem nächsten Spiel steht
// Wer inzwischen gegangen ist, steht mit Namen im Code: Das Ende der Trinkregel nennt die Person noch oder entfällt.
const LEFT_PLAYER = 15;
const PLAYER_LISTS = ['rulePlayers', 'missionPlayers', 'nextPlayers'];

function writeRound(writer, { cards, mentions, ...lists }, players, ids) {
    writer.number(cards.length, 6);
    for (const card of cards) {
        writer.number(ids.indexOf(card.id), bitsFor(ids.length));
        writer.number(CARD_FORMS.indexOf(formOf(card)), 2);
    }
    const lowest = Math.min(...mentions); // Es zählt nur der Unterschied
    mentions.forEach(count => writer.number(Math.min(count - lowest, MAX_MENTIONS), 5));
    for (const key of PLAYER_LISTS) {
        const names = lists[key] || [];
        writer.number(lists[key] ? 1 : 0, 1);
        writer.number(names.length, 4);
        for (const name of names) {
            const index = players.indexOf(name);
            writer.number(index === -1 ? LEFT_PLAYER : index, 4);
            if (index === -1) writer.text(name);
        }
    }
}

function readRound(reader, players, allCards) {
    const cards = Array.from({ length: reader.number(6) }, () => {
        const card = allCards[reader.number(bitsFor(allCards.length))];
        return toForm(card, CARD_FORMS[reader.number(2)]);
    });
    const round = { cards, mentions: players.map(() => reader.number(5)) };
    for (const key of PLAYER_LISTS) {
        const known = reader.number(1) === 1;
        const names = Array.from({ length: reader.number(4) }, () => {
            const index = reader.number(4);
            return index === LEFT_PLAYER ? reader.text() : players[index];
        });
        round[key] = known ? names : null;
    }
    return round;
}

// round ist der Rest einer angefangenen Runde oder null, dann beginnt auf dem anderen Handy eine neue.
// settings sind die übrigen Angaben aus dem Link zum Spiel, zum Beispiel "mode=tisch"
export function createCode({ players, settings, playedIds, usedOptions, playerHistory, recentGames, round = null }, cards) {
    const { ids, options, categories, games, fingerprint } = describeCards(cards);
    const writer = createWriter();
    writer.number(players.length, 4);
    players.forEach(player => writer.text(player));
    writer.text(settings);
    writer.number(fingerprint, 20);
    writeList(writer, playedIds, ids, ORDERED_CARDS);
    writeList(writer, usedOptions, options, ORDERED_OPTIONS);
    writeList(writer, recentGames, games, games.length);
    for (const { key, limit } of historyKeys(categories)) {
        const recent = (playerHistory[key] || []).map(name => players.indexOf(name)).filter(i => i !== -1).slice(0, limit);
        writer.number(recent.length, 3);
        recent.forEach(i => writer.number(i, 4));
    }
    writer.number(round ? 1 : 0, 1);
    if (round) writeRound(writer, round, players, ids);

    const body = writer.bits.padEnd(Math.ceil(writer.bits.length / 5) * 5, '0');
    const header = createWriter();
    header.number(FORMAT, 5);
    header.number(checksum(body, 15), 15);
    return (header.bits + body).match(/.{5}/g).map(part => ALPHABET[parseInt(part, 2)]).join('');
}

// Liest einen Code aus und wirft einen Fehler, wenn er unvollständig oder verändert ist.
// progress ist null, wenn der Code zu einer anderen Fassung der Karten gehört. Spieler gibt es trotzdem.
export function readCode(code, cards) {
    const bits = [...code.toUpperCase()].map(char => {
        const value = ALPHABET.indexOf(char);
        if (value === -1) throw new Error('Unbekanntes Zeichen im Code');
        return value.toString(2).padStart(5, '0');
    }).join('');
    const reader = createReader(bits);
    if (reader.number(5) !== FORMAT) throw new Error('Unbekanntes Format');
    if (reader.number(15) !== checksum(bits.slice(20), 15)) throw new Error('Die Prüfsumme stimmt nicht');

    const players = Array.from({ length: reader.number(4) }, () => reader.text());
    const valid = players.length >= MIN_PLAYERS && players.length <= MAX_PLAYERS
        && players.every(player => player.trim()) && new Set(players).size === players.length;
    if (!valid) throw new Error('Ungültige Spieler');
    const settings = reader.text();

    const { ids, options, categories, games, fingerprint } = describeCards(cards);
    if (reader.number(20) !== fingerprint) return { players, settings, progress: null };

    const playedIds = readList(reader, ids);
    const usedOptions = readList(reader, options);
    const recentGames = readList(reader, games);
    const playerHistory = {};
    for (const { key } of historyKeys(categories)) {
        const names = Array.from({ length: reader.number(3) }, () => players[reader.number(4)]).filter(Boolean);
        if (names.length > 0) playerHistory[key] = names;
    }
    const round = reader.number(1) === 1 ? readRound(reader, players, cards) : null;
    return { players, settings, progress: { playedIds, usedOptions, playerHistory, recentGames, round } };
}
