// Wartet, bis GitHub Pages genau den Stand dieses Ordners ausliefert, höchstens 10 Minuten.
// Aufruf über npm run test:live, die Adresse steht in SECCOLO_URL.

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';

const url = process.env.SECCOLO_URL;
if (!url) throw new Error('SECCOLO_URL fehlt, zum Beispiel https://thommson92.github.io/Seccolo/');

const MAX_WAIT = 10 * 60 * 1000;
const start = Date.now();
const files = execFileSync('git', ['ls-files', 'index.html', 'html', 'css', 'js', 'img', 'activities', 'vendor'], { encoding: 'utf8' })
    .trim().split('\n');

async function isLive(file) {
    try {
        // Die Frist gilt auch für den Download selbst, sonst hält eine hängende Verbindung alles auf
        const signal = AbortSignal.timeout(Math.max(1000, start + MAX_WAIT - Date.now()));
        const response = await fetch(url + file, { cache: 'no-store', signal });
        return response.ok && fs.readFileSync(file).equals(Buffer.from(await response.arrayBuffer()));
    } catch {
        return false; // Netzwerkfehler oder Frist abgelaufen: beim nächsten Durchlauf noch einmal
    }
}

for (;;) {
    const live = await Promise.all(files.map(isLive));
    const outdated = files.filter((_, i) => !live[i]);
    if (outdated.length === 0) break;
    if (Date.now() - start > MAX_WAIT) throw new Error(`Nach 10 Minuten noch nicht live: ${outdated.join(', ')}`);
    console.log(`Noch nicht live: ${outdated.length} von ${files.length} Dateien`);
    await sleep(15_000);
}
console.log(`Alle ${files.length} Dateien sind live.`);
