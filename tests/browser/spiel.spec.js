// Spielt Seccolo im echten Browser: von der Startseite bis zum Ende einer Runde und jedes einzelne Spiel

import { readFile } from 'node:fs/promises';
import { expect } from '@playwright/test';
import { GAME_GROUPS } from '../../js/games.js';
import {
    card, finishCard, gameUrl, isOver, NAMES, nextButton, openGame, playCards, playToTextCard, stored, test
} from './helpers.js';

async function startFromHome(page, names, { table = false } = {}) {
    await page.goto('./');
    await page.locator('#playerRange').fill(String(names.length));
    await expect(page.locator('#playerCount')).toHaveText(`${names.length} Spieler`);
    if (table) await page.getByText('Am Tisch').click();
    await page.getByRole('button', { name: 'Weiter' }).click();
    for (const [i, name] of names.entries()) await page.getByLabel(`Spieler ${i + 1}:`).fill(name);
    await page.getByRole('button', { name: 'Spiel starten' }).click();
    await expect(page.locator('#handoverButton')).toBeEnabled();
}

test('von der Startseite zu den ersten Karten @smoke', async ({ openPhone }) => {
    const page = await openPhone();
    await startFromHome(page, NAMES.slice(0, 3));
    await playCards(page, 5);
    expect((await stored(page, 'playedIds')).length).toBeGreaterThan(0);
});

for (const { count, table } of [{ count: 2 }, { count: 2, table: true }, { count: 3 }, { count: 6, table: true }]) {
    test(`eine ganze Runde zu ${count}${table ? ' am Tisch' : ''}, danach eine neue`, async ({ openPhone }) => {
        const page = await openPhone();
        await startFromHome(page, NAMES.slice(0, count), { table });
        await playCards(page);
        const played = await stored(page, 'playedIds');
        expect(played.length).toBeGreaterThanOrEqual(25);

        await page.getByRole('button', { name: 'Neues Spiel starten' }).click();
        await expect(page.locator('#handoverButton')).toBeEnabled();
        expect(await isOver(page)).toBe(false);
        await expect.poll(async () => (await stored(page, 'playedIds')).length).toBe(played.length + 1);
    });
}

for (const { id, label } of GAME_GROUPS.flatMap(group => group.games)) {
    test(`einzelnes Spiel: ${label}`, async ({ openPhone }) => {
        const page = await openPhone();
        await openGame(page, NAMES.slice(0, 4), { game: id });
        // Entenrennen und Vier gewinnt dauern lange und haben nur eine Karte, zweimal genügt
        await playCards(page, ['entenrennen', 'viergewinnt'].includes(id) ? 1 : 3);
        await finishCard(page);
    });
}

for (const { tips, stop, result } of [
    { tips: ['Kopf', 'Kopf', 'Kopf'], result: 'verteilt 8 Schlücke' },
    { tips: ['Kopf', 'Kopf'], stop: true, result: 'verteilt 4 Schlücke' },
    { tips: ['Zahl'], result: 'trinkt 2 Schlücke' }
]) {
    test(`Münzwurf bei Böse Sechs: ${tips.join(', ')} ${result}`, async ({ openPhone }) => {
        const page = await openPhone();
        await openGame(page, NAMES.slice(0, 3), { game: 'boesesechs' });
        // Würfel und Münze wechseln sich ab, spätestens die zweite Karte ist also die Münze
        if (!(await card(page).textContent()).includes('Münzwurf')) await playCards(page, 1);
        await page.evaluate(() => { Math.random = () => 0; }); // Die Münze zeigt jetzt immer Kopf
        const tap = name => card(page).getByRole('button', { name, exact: true }).click();
        for (const [i, tip] of tips.entries()) {
            if (i > 0) await tap('Weiterzocken');
            await tap(tip);
            await expect(card(page)).toContainText(`Dein Tipp: ${tip}`);
            await expect(nextButton(page)).toBeHidden();
            await page.clock.runFor(3000);
        }
        if (stop) await tap('Aufhören');
        await expect(card(page)).toContainText(result);
        await expect(card(page).getByRole('button')).toHaveCount(0);
        await expect(nextButton(page)).toBeVisible();
        await expect(nextButton(page)).toHaveText('Weiter');
    });
}

test('beim Krokodil wählt ein Tippen den Zahn nur aus, erst der große Knopf drückt ihn', async ({ openPhone }) => {
    const page = await openPhone();
    await openGame(page, NAMES, { game: 'krokodil' });
    await card(page).getByRole('button').click();
    const confirm = page.locator('.croc-confirm');
    await expect(confirm).toBeDisabled();
    for (const i of [0, 3, 1]) {
        await page.locator('.croc-button').nth(i).click();
        await expect(page.locator('.croc-button[aria-pressed="true"]')).toHaveAttribute('aria-label', `Zahn ${i + 1}`);
        await expect(page.locator('.croc-pressed')).toHaveCount(0);
    }
    await confirm.click();
    await expect(page.locator('.croc-pressed')).toHaveCount(1);
    await expect(page.locator('.croc-button').nth(1)).toBeDisabled();
    await expect(page.locator('.croc-button').nth(3)).toHaveAttribute('aria-pressed', 'false');
});

// Wählt nacheinander diese Spalten oder Felder und bestätigt jedes Mal
async function placeStones(page, choices) {
    for (const choice of choices) {
        await page.locator('.board-choice').nth(choice - 1).click();
        await page.locator('.board-confirm').click();
    }
}

for (const { game, moves, result } of [
    { game: 'viergewinnt', moves: [1, 2, 1, 2, 1, 2, 1], result: /^(\S+) gewinnt! (?!\1)\S+ trinkt 3 Schlücke\.$/ },
    { game: 'viergewinnt', moves: [7, 1, 2, 1, 2, 1, 2, 1], result: /^(\S+) gewinnt! (?!\1)\S+ trinkt 3 Schlücke\.$/ },
    { game: 'tictactoe', moves: [1, 4, 2, 5, 3], result: /^(\S+) gewinnt! (?!\1)\S+ trinkt 3 Schlücke\.$/ },
    { game: 'tictactoe', moves: [1, 2, 3, 5, 4, 6, 8, 7, 9], result: 'Unentschieden! Ihr trinkt beide 2 Schlücke.' }
]) {
    test(`${game}: ${moves.join(', ')} beendet das Spiel`, async ({ openPhone }) => {
        const page = await openPhone();
        await openGame(page, NAMES, { game });
        const [, first, second] = (await card(page).locator('h3').textContent()).match(/! (\S+) gegen (\S+)$/);
        expect(NAMES.indexOf(second)).toBe((NAMES.indexOf(first) + 1) % NAMES.length);
        await card(page).getByRole('button').click();
        await expect(card(page).locator('h3')).toHaveText(`${first} ist dran`);
        await placeStones(page, moves.slice(0, -1));
        await expect(card(page).locator('h3')).toHaveText(`${[first, second][(moves.length - 1) % 2]} ist dran`);
        await placeStones(page, moves.slice(-1));
        await expect(card(page).locator('h3')).toHaveText(result);
        if (result instanceof RegExp) await expect(card(page).locator('h3')).toContainText(`${[first, second][(moves.length - 1) % 2]} gewinnt`);
        await expect(card(page).locator('.board-choice:enabled')).toHaveCount(0);
        await expect(nextButton(page)).toBeHidden();
        await page.clock.runFor(1500);
        await expect(nextButton(page)).toBeVisible();
    });
}

test('bei Vier gewinnt und Tic Tac Toe wählt ein Tippen nur aus, erst der große Knopf setzt den Stein', async ({ openPhone }) => {
    const page = await openPhone();
    for (const game of ['viergewinnt', 'tictactoe']) {
        await openGame(page, NAMES.slice(0, 2), { game });
        await card(page).getByRole('button').click();
        const stones = page.locator('.board .stone:not(.stone-preview)');
        await expect(page.locator('.board-confirm')).toBeDisabled();
        for (const choice of [0, 2, 1]) {
            await page.locator('.board-choice').nth(choice).click();
            await expect(page.locator('.board .stone-preview')).toHaveCount(1);
            await expect(stones).toHaveCount(0);
        }
        await page.locator('.board-confirm').click();
        await expect(stones).toHaveCount(1);
        await expect(page.locator('.board-choice').nth(1).locator('.stone')).toHaveCount(1);
        await expect(page.locator('.board .stone-preview')).toHaveCount(0);
    }
});

for (const [width, height] of [[320, 568], [375, 667], [430, 932]]) {
    test(`Vier gewinnt und Tic Tac Toe passen bei ${width} × ${height} ohne Scrollen auf den Bildschirm`, async ({ openPhone }) => {
        const page = await openPhone();
        await page.setViewportSize({ width, height });
        for (const game of ['viergewinnt', 'tictactoe']) {
            await openGame(page, ['Maximilian', 'Christopher'], { game });
            await card(page).getByRole('button').click();
            await placeStones(page, [1]);
            await expect(page.locator('.board')).toBeInViewport({ ratio: 1 });
            await expect(page.locator('.board-confirm')).toBeInViewport({ ratio: 1 });
        }
    });
}

test('beim Bier zapfen treten höchstens drei an, und jeder hat nur einen Versuch', async ({ openPhone }) => {
    const page = await openPhone();
    await openGame(page, NAMES, { game: 'bierzapfen' });
    await card(page).getByRole('button').click();
    for (let i = 0; i < 3; i++) {
        const tap = page.locator('.tap-button');
        await tap.dispatchEvent('pointerdown', { pointerId: 1 });
        await page.clock.runFor(500);
        await expect(tap).toHaveText('Am Strich loslassen!');
        await tap.dispatchEvent('pointerup');
        await expect(tap).toBeDisabled();
        await page.clock.runFor(1000);
        await expect(tap).toHaveCount(0);
        await card(page).getByRole('button').click();
    }
    await expect(card(page).locator('.podium-place')).toHaveCount(3);
    await expect(card(page).locator('.podium-place-1 .podium-medal').first()).toHaveText('🥇');
    await expect(nextButton(page)).toBeVisible();
});

test('nach dem Zapfen genügt ein einziges Tippen mit dem Finger', async ({ openPhone }) => {
    const page = await openPhone();
    await openGame(page, NAMES.slice(0, 2), { game: 'bierzapfen' });
    await card(page).getByRole('button').tap();
    const touch = await page.context().newCDPSession(page);
    for (const label of ['Weiter, jetzt zapft', 'Zur Auswertung']) {
        const { x, y, width, height } = await page.locator('.tap-button').boundingBox();
        await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x + width / 2, y: y + height / 2 }] });
        await page.clock.runFor(1000);
        await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
        await page.clock.runFor(1000);
        const button = card(page).getByRole('button', { name: label });
        await button.tap();
        await expect(button).toHaveCount(0);
    }
    await expect(card(page).locator('.podium-place')).toHaveCount(2);
});

test('läuft das Glas über, überspringt das Loslassen den Knopf danach nicht', async ({ openPhone }) => {
    const page = await openPhone();
    await openGame(page, NAMES.slice(0, 2), { game: 'bierzapfen' });
    await card(page).getByRole('button').click();
    await page.locator('.tap-button').hover();
    await page.mouse.down();
    await page.clock.runFor(6000);
    const button = card(page).getByRole('button', { name: 'Weiter, jetzt zapft' });
    await expect(button).toBeVisible();
    await button.hover(); // Der gedrückte Finger liegt jetzt über dem neuen Knopf
    await page.mouse.up();
    await expect(button).toBeVisible();
    await button.click();
    await expect(page.locator('.tap-button')).toBeVisible();
});

test('bei Montagsmaler läuft die Zeit erst ab „Countdown starten“', async ({ openPhone }) => {
    const page = await openPhone();
    await openGame(page, NAMES.slice(0, 3), { game: 'montagsmaler' });
    for (let i = 0; i < 3; i++) await card(page).getByRole('button').click();
    const time = page.locator('.drawing-board .fs-3');
    const isDrawn = () => page.locator('.drawing-board canvas').evaluate(canvas =>
        canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data.some(value => value !== 255));
    const draw = () => page.locator('.drawing-board canvas').click({ position: { x: 40, y: 40 } });

    await page.clock.runFor(10000);
    await expect(time).toHaveText('45');
    await expect(page.locator('.drawing-bar[inert]')).toHaveCount(2);
    await draw();
    expect(await isDrawn()).toBe(false);

    await page.getByRole('button', { name: 'Countdown starten' }).click();
    await expect(page.locator('.drawing-bar[inert]')).toHaveCount(0);
    await draw();
    expect(await isDrawn()).toBe(true);
    await page.clock.runFor(5000);
    await expect(time).toHaveText('40');
    await page.clock.runFor(41000);
    await expect(page.locator('.drawing-board')).toHaveCount(0);
    await expect(nextButton(page)).toBeVisible();
});

for (const [width, height] of [[375, 667], [390, 763], [430, 932]]) {
    test(`die Auflösung von Montagsmaler passt bei ${width} × ${height} ohne Scrollen auf den Bildschirm`, async ({ openPhone }) => {
        const page = await openPhone();
        await page.setViewportSize({ width, height });
        await openGame(page, ['Maximilian', 'Alexandra', 'Christopher'], { game: 'montagsmaler' });
        for (let i = 0; i < 3; i++) await card(page).getByRole('button').click();
        const drawn = await page.locator('.drawing-board canvas').boundingBox();
        await finishCard(page);
        await expect(nextButton(page)).toBeInViewport({ ratio: 1 });
        expect(await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight)).toBeLessThanOrEqual(0);
        const shown = await card(page).locator('canvas').boundingBox();
        expect(shown.height).toBeGreaterThan(140);
        expect(Math.abs(shown.width / shown.height - drawn.width / drawn.height)).toBeLessThan(0.02); // Nicht verzerrt
    });
}

test('im Text einer Karte stehen nur Namen und Schlücke fett', async ({ openPhone }) => {
    const page = await openPhone();
    await openGame(page, NAMES.slice(0, 4), { game: 'kategorien' });
    await expect(card(page).locator('h3')).toHaveText(/^Kategorie: .+!$/);
    const bold = await card(page).locator('.card-task strong').allTextContents();
    expect(bold).toHaveLength(2);
    expect(bold[0]).toBe('2 Schlücke');
    expect(NAMES).toContain(bold[1]);
});

// Öffnet ein einzelnes Spiel, in dem nur diese eine Karte vorkommt, immer wieder
async function openCard(page, names, game, id) {
    await page.route('**/activities/*.json', async route => {
        // Von der Platte statt mit route.fetch(): Der Testserver hängt bei vielen Anfragen gleichzeitig
        const file = new URL(`../..${new URL(route.request().url()).pathname}`, import.meta.url);
        const cards = JSON.parse(await readFile(file, 'utf8'));
        await route.fulfill({ json: cards.filter(other => other.id === id) });
    });
    await openGame(page, names, { game });
}

test('Countdown auf einer Karte: starten, anhalten, ablaufen lassen, weiterblättern', async ({ openPhone }) => {
    const page = await openPhone();
    await openCard(page, NAMES.slice(0, 3), 'aufgaben1', 'activitySingle31');
    const time = card(page).getByRole('timer');
    const button = card(page).getByRole('button');
    await expect(time).toHaveText('30');
    await button.click();
    await page.clock.runFor(10000);
    await expect(time).toHaveText('20');
    await button.click();
    await page.clock.runFor(5000);
    await expect(time).toHaveText('20');

    await button.click();
    await page.clock.runFor(31000);
    await expect(time).toHaveText('Zeit ist um!');
    await expect(button).toHaveText('Nochmal starten');

    // Weiterblättern setzt die Zeit zurück, auf der nächsten Karte läuft nichts mehr
    await button.click();
    await page.clock.runFor(2000);
    await nextButton(page).click();
    await page.clock.runFor(31000);
    await expect(time).toHaveText('30');
    await page.locator('#previousButton').click();
    await expect(time).toHaveText('30');
    await button.click();
    await page.clock.runFor(1000);
    await expect(time).toHaveText('29');
});

test('beim Weiterblättern verstummt die Hupe', async ({ openPhone }) => {
    const page = await openPhone();
    await openCard(page, NAMES.slice(0, 3), 'aufgaben1', 'activitySingle31');
    await page.evaluate(() => {
        window.closedAudios = 0;
        const { close } = AudioContext.prototype;
        AudioContext.prototype.close = function () {
            window.closedAudios++;
            return close.call(this);
        };
    });
    await card(page).getByRole('button').click();
    await page.clock.runFor(30000);
    await expect(card(page).getByRole('timer')).toHaveText('Zeit ist um!');
    expect(await page.evaluate(() => window.closedAudios)).toBe(0);
    await nextButton(page).click();
    expect(await page.evaluate(() => window.closedAudios)).toBe(1);
});

// Tippt jeweils die Knöpfe bis zum Start des Countdowns an
for (const { game, taps, seconds } of [
    { game: 'montagsmaler', taps: 4, seconds: 45 },
    { game: 'tabu', taps: 2, seconds: 30 },
    { game: 'buchstaben', taps: 1, seconds: 5 },
    { game: 'werbinich', taps: 1, seconds: 3 },
    { game: 'aufgaben1', taps: 1, seconds: 30 }
]) {
    test(`am Ende des Countdowns ertönt die ganze Hupe: ${game}`, async ({ openPhone }) => {
        const page = await openPhone();
        // Die Hupe besteht aus drei Sägezahn-Tönen. Wird der Ton geschlossen, bricht sie ab
        await page.addInitScript(() => {
            window.horns = [];
            const { createOscillator, close } = AudioContext.prototype;
            AudioContext.prototype.createOscillator = function () {
                const oscillator = createOscillator.call(this);
                const start = oscillator.start;
                oscillator.start = function (...args) {
                    if (this.type === 'sawtooth') window.horns.push({ audio: this.context, from: Date.now(), state: this.context.state });
                    return start.apply(this, args);
                };
                return oscillator;
            };
            AudioContext.prototype.close = function () {
                window.horns.filter(horn => horn.audio === this).forEach(horn => { horn.closed ??= Date.now(); });
                return close.call(this);
            };
        });
        if (game === 'aufgaben1') await openCard(page, NAMES.slice(0, 3), game, 'activitySingle31');
        else await openGame(page, NAMES.slice(0, 3), { game });
        for (let i = 0; i < taps; i++) await page.locator('#activityContainer button, .drawing-start').last().click();
        await page.clock.runFor(seconds * 1000 - 500);
        expect(await page.evaluate(() => window.horns.length)).toBe(0);
        await page.clock.runFor(4000);
        const horns = await page.evaluate(() => window.horns.map(({ from, closed, state }) => ({ state, length: closed - from })));
        expect(horns).toHaveLength(3);
        for (const { state, length } of horns) {
            expect(state).toBe('running');
            expect(length).toBeGreaterThanOrEqual(1600);
        }
    });
}

test('die Stoppuhr zählt hoch und bleibt beim Anhalten stehen', async ({ openPhone }) => {
    const page = await openPhone();
    await openCard(page, NAMES.slice(0, 3), 'aufgabenalle', 'activitiesAll33');
    const time = card(page).getByRole('timer');
    await card(page).getByRole('button', { name: 'Stoppuhr starten' }).click();
    await page.clock.runFor(33000);
    await card(page).getByRole('button', { name: 'Stopp' }).click();
    await page.clock.runFor(5000);
    await expect(time).toHaveText('33');
});

test('beim Buchstabenzählen verschwindet das Wort, solange der Countdown läuft', async ({ openPhone }) => {
    const page = await openPhone();
    await openGame(page, NAMES.slice(0, 3), { game: 'buchstaben' });
    const word = (await card(page).textContent()).match(/„([^“]+)“(?!.*„)/)[1];
    await card(page).getByRole('button', { name: 'Countdown starten' }).click();
    await expect(card(page)).not.toContainText(word);
    await expect(card(page).getByRole('button')).toHaveCount(0);
    await page.clock.runFor(6000);
    await expect(card(page)).toContainText('Zeit ist um!');
    await card(page).getByRole('button', { name: 'Lösung zeigen' }).click();
    await expect(card(page)).toContainText(word);
});

test('ein einzelnes Spiel geht nach 20 Karten weiter', async ({ openPhone }) => {
    const page = await openPhone();
    await openGame(page, NAMES.slice(0, 3), { game: 'kategorien' });
    await playCards(page, 25);
    expect(await isOver(page)).toBe(false);
});

test('Zurückblättern zeigt frühere Karten und führt wieder zur aktuellen', async ({ openPhone }) => {
    const page = await openPhone();
    await openGame(page, NAMES.slice(0, 3));
    const texts = [];
    for (let i = 0; i < 6; i++) {
        await finishCard(page);
        texts.push(await card(page).textContent());
        if (i < 5) await nextButton(page).click();
    }
    const back = page.locator('#previousButton');
    for (const text of texts.slice(0, -1).reverse()) {
        await back.click();
        await expect(card(page)).toHaveText(text);
    }
    await expect(back).toBeDisabled();
    for (const text of texts.slice(1)) {
        await nextButton(page).click();
        await expect(card(page)).toHaveText(text);
    }
});

test('Spieler lassen sich mitten in der Runde entfernen und hinzufügen', async ({ openPhone }) => {
    const page = await openPhone();
    await openGame(page, NAMES.slice(0, 3));
    await playCards(page, 3);
    const dialog = page.locator('#playersModal');
    const openDialog = async () => {
        await playToTextCard(page);
        await page.locator('#playersButton').click();
    };
    const closeDialog = async () => {
        await dialog.getByRole('button', { name: 'Weiterspielen' }).click();
        await expect(dialog).toBeHidden();
    };

    await openDialog();
    await dialog.getByRole('button', { name: 'Clara entfernen' }).click();
    await expect(dialog.getByText('Es müssen mindestens 2 Spieler bleiben.')).toBeVisible();
    await expect(dialog.getByRole('button', { name: 'Anna entfernen' })).toBeDisabled();
    await closeDialog();
    expect(new URL(page.url()).search).not.toContain('Clara');
    await playCards(page, 3);

    await openDialog();
    await dialog.getByLabel('Neuer Spieler:').fill('Anna');
    await dialog.getByRole('button', { name: 'Hinzufügen' }).click();
    await expect(dialog.getByText('Keine doppelten Namen erlaubt!')).toBeVisible();
    await dialog.getByLabel('Neuer Spieler:').fill('David');
    await dialog.getByRole('button', { name: 'Hinzufügen' }).click();
    await expect(dialog.locator('#playersList li')).toHaveCount(3);
    await closeDialog();
    expect(new URL(page.url()).search).toContain('David');
    await playCards(page);
});

test('leere und doppelte Namen werden abgelehnt', async ({ openPhone }) => {
    const page = await openPhone();
    await page.goto('html/player.html?players=2');
    const start = page.getByRole('button', { name: 'Spiel starten' });
    await page.getByLabel('Spieler 1:').fill('Anna');
    await page.getByLabel('Spieler 2:').fill('  ');
    await start.click();
    await expect(page.getByText('Alle Namen müssen ausgefüllt sein!')).toBeVisible();
    await page.getByLabel('Spieler 2:').fill('Anna');
    await start.click();
    await expect(page.getByText('Keine doppelten Namen erlaubt!')).toBeVisible();
});

test('vom Home-Bildschirm gehören alle Seiten zur App', async ({ openPhone }) => {
    const page = await openPhone();
    for (const path of ['./', 'html/player.html?players=2', 'html/progress.html', gameUrl(NAMES.slice(0, 2))]) {
        await page.goto(path);
        const manifestUrl = await page.locator('link[rel="manifest"]').evaluate(link => link.href);
        const manifest = await (await page.request.get(manifestUrl)).json();
        expect(manifest.display).toBe('standalone');
        expect(page.url().startsWith(new URL(manifest.scope, manifestUrl).href), `${path} liegt im Umfang der App`).toBe(true);
    }
});

test('ein präparierter Link führt keinen fremden Code aus', async ({ openPhone }) => {
    const page = await openPhone();
    const names = [1, 2, 3].map(i => `<img class="fremd" src="x" onerror="window.fremd=${i}">`);
    await openGame(page, names);
    while (!await isOver(page)) {
        await playCards(page, 1);
        await expect(page.locator('img.fremd')).toHaveCount(0);
    }
    expect(await page.evaluate(() => window.fremd)).toBeUndefined();
});

test('ohne Karten erscheint ein Hinweis statt einer leeren Seite', async ({ openPhone }) => {
    const page = await openPhone({ allowErrors: true });
    await page.route('**/activities/*.json', route => route.abort());
    await page.goto(gameUrl(NAMES.slice(0, 2)));
    await expect(card(page)).toContainText('Die Karten konnten nicht geladen werden');
    await page.unroute('**/activities/*.json');
    await page.getByRole('button', { name: 'Nochmal versuchen' }).click();
    await expect(page.locator('#handoverButton')).toBeEnabled();
});
