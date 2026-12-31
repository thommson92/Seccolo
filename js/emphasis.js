// Was im Text einer Karte fett steht: nur die Namen der Spieler und wie viele Schlücke es gibt.
// Greift nicht auf die Seite zu und ist deshalb testbar.

const SIPS = '\\d+(?: bis \\d+)? Schl(?:uck|ücken?)|einen Schluck';
const escapeRegExp = text => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const isLetter = character => /[\p{L}\d]/u.test(character);

// Eine Zahl ohne „Schlücke“ zählt nur, wenn es im selben Satz ums Trinken oder Verteilen geht: „Sonst trinkt ihr beide je 2.“
function isSipCount(before, after) {
    // „Alle unter 54 trinken 2 Schlücke“: Hier ist 54 eine Grenze
    if (/^ (?:trinken|verteilen)(?! (?:\d|einen Schluck))/.test(after)) return true;
    return /(?:trink|verteil)[^.:!?]{0,40}$/i.test(before) && /^(?:[.,!]|$)/.test(after);
}

// Zerlegt den Text in Stücke { text, bold }. Kein Lookbehind im Muster, das kennen ältere iPhones nicht
export function splitEmphasis(text, names) {
    const longestFirst = [...names].sort((a, b) => b.length - a.length).map(escapeRegExp);
    // Schlücke zuerst, sonst zerlegt ein Spieler namens „2“ die „2 Schlücke“. Einzelne Zahlen zuletzt, für Namen wie „2Pac“
    const pattern = new RegExp([SIPS, ...longestFirst, '\\d+'].join('|'), 'g');
    const parts = [];
    let end = 0;
    for (const { 0: match, index } of text.matchAll(pattern)) {
        const before = text.slice(0, index);
        const after = text.slice(index + match.length);
        if (isLetter(before.slice(-1)) || isLetter(after.slice(0, 1))) continue;
        if (/^\d+$/.test(match) && !names.includes(match) && !isSipCount(before, after)) continue;
        if (index > end) parts.push({ text: text.slice(end, index), bold: false });
        parts.push({ text: match, bold: true });
        end = index + match.length;
    }
    if (end < text.length) parts.push({ text: text.slice(end), bold: false });
    return parts;
}

// Beginnt eine Karte mit dem Namen des Spiels, zum Beispiel „Abstimmung!“, wird er zum Titel.
// Kategorien dürfen auch lang sein und Punkte enthalten: „Kategorie: Berge über 3.000 m!“
// text ist die Vorlage: Steht vor dem Ausrufezeichen ein Platzhalter für einen Spieler, ist es eine Anrede.
export function splitTitle(text) {
    const [, title, task] = text.match(/^(Kategorie: [^!]+!|[^.!?…]{3,60}!)\s+(.+)$/s) || [];
    return title && !/\bX\b/.test(title) ? { title, task } : { title: null, task: text };
}
