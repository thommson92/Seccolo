// Macht den Zufall in den Tests wiederholbar: Von einer Zahl hängt ab, welche Karten und Namen ausgelost werden.
// Sie steht in der Ausgabe, bei npm test für jede Testdatei eine eigene. SECCOLO_SEED=<Zahl> npm test stellt genau
// diesen Lauf nach.

import path from 'node:path';

if (!process.env.SECCOLO_SEED) {
    // In process.env, damit alle Prozesse der Browser-Tests dieselbe Zahl bekommen
    process.env.SECCOLO_SEED = String(Math.floor(Math.random() * 1e6));
    console.log(`SECCOLO_SEED=${process.env.SECCOLO_SEED} (${path.basename(process.argv[1])})`);
}

export const SEED = Number(process.env.SECCOLO_SEED);

// Ersetzt Math.random durch eine feste Folge (Mulberry32). Läuft auch im Browser und darf deshalb nichts von außen verwenden.
export function seedRandom(seed) {
    let state = seed;
    Math.random = () => {
        state = (state + 0x6D2B79F5) | 0;
        let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
        mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
        return ((mixed ^ (mixed >>> 14)) >>> 0) / 2 ** 32;
    };
}
