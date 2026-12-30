// Bausteine für die Browser-Tests: ein Handy, das auf Fehler achtet, und ein Spieler, der sich durch jede Karte tippt

import { expect, test as base } from '@playwright/test';

export const NAMES = ['Anna', 'Ben', 'Clara', 'David', 'Emma', 'Finn'];

const SEED = Number(process.env.SECCOLO_SEED);

// Ersetzt den Zufall im Browser durch eine wiederholbare Folge (Mulberry32)
function seedRandom(seed) {
    let state = seed;
    Math.random = () => {
        state = (state + 0x6D2B79F5) | 0;
        let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
        mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
        return ((mixed ^ (mixed >>> 14)) >>> 0) / 2 ** 32;
    };
}

// openPhone() öffnet ein Handy mit eigenem Speicher. Am Ende darf keins davon einen Fehler gemeldet haben,
// außer der Test erwartet ihn mit { allowErrors: true }.
export const test = base.extend({
    openPhone: async ({ browser, contextOptions }, use) => {
        const errors = [];
        const contexts = [];
        await use(async ({ allowErrors = false } = {}) => {
            const context = await browser.newContext(contextOptions);
            contexts.push(context);
            await context.addInitScript(seedRandom, SEED);
            const page = await context.newPage();
            await page.clock.install(); // Damit die Tests Bombe und Countdowns vorspulen können
            if (!allowErrors) {
                page.on('pageerror', error => errors.push(error.message));
                page.on('console', message => message.type() === 'error' && errors.push(message.text()));
                page.on('response', response => response.status() >= 400 && errors.push(`${response.status()} ${response.url()}`));
            }
            return page;
        });
        await Promise.all(contexts.map(context => context.close()));
        expect(errors, 'Fehler in der Browser-Konsole').toEqual([]);
    }
});

export function gameUrl(names, { table = false, game = '' } = {}) {
    const params = new URLSearchParams(names.map((name, i) => [`player${i + 1}`, name]));
    if (table) params.append('mode', 'tisch');
    if (game) params.append('game', game);
    return `html/game.html?${params}`;
}

export const card = page => page.locator('#activityContainer');
export const nextButton = page => page.locator('#nextButton');

export async function openGame(page, names, settings) {
    await page.goto(gameUrl(names, settings));
    await expect(page.locator('#handoverButton')).toBeEnabled(); // Erst dann ist die erste Karte da
}

export const isOver = async page => (await card(page).textContent()).includes('Das Spiel ist vorbei');

// Eine Karte darf weder leer sein noch Platzhalter oder fehlende Werte zeigen. "X-Strahlen" kommt in einer Geschichte vor.
async function checkCard(page) {
    const text = await card(page).textContent();
    expect(text.trim()).not.toBe('');
    expect(text).not.toMatch(/\bX\b(?!-)|\{\w+\}|\bundefined\b|\bNaN\b|\[object/);
}

// Tippt sich durch ein Spiel mit eigenem Ablauf, bis "Weiter" erscheint. Bei einer Auswahl wechselt die Antwort.
export async function finishCard(page) {
    const buttons = card(page).locator('button:enabled:visible');
    const canvas = page.locator('.drawing-board canvas');
    for (let step = 0; step < 300; step++) {
        await checkCard(page);
        if (await canvas.isVisible()) {
            await canvas.click();
            await page.getByRole('button', { name: 'Erraten' }).click();
        } else if (await nextButton(page).isVisible()) {
            return;
        } else if (await buttons.count() > 0) {
            await buttons.nth(step % await buttons.count()).click();
        } else {
            // Countdown und Bombe laufen über die vorgespulte Uhr, Animationen brauchen echte Zeit
            await page.clock.runFor(2000);
            await page.waitForTimeout(50);
        }
    }
    throw new Error(`Die Karte nimmt kein Ende: ${await card(page).textContent()}`);
}

// Spielt so viele Karten, ohne Angabe bis zum Ende der Runde
export async function playCards(page, count = Infinity) {
    for (let i = 0; i < count; i++) {
        await finishCard(page);
        if (await isOver(page)) return;
        if (i > 100) throw new Error('Die Runde nimmt kein Ende');
        await nextButton(page).click();
    }
}

// Spielt weiter, bis eine normale Textkarte zu sehen ist: Nur dort lassen sich die Spieler ändern
export async function playToTextCard(page) {
    while (!await page.locator('#playersButton').isVisible()) await playCards(page, 1);
}

export const stored = (page, key) => page.evaluate(name => JSON.parse(localStorage.getItem(name)) ?? [], key);
