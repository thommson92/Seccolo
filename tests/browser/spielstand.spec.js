// Prüft im echten Browser, was über eine Karte hinaus gilt: der Wechsel auf ein anderes Handy und der Spielfortschritt

import { expect } from '@playwright/test';
import { finishCard, NAMES, nextButton, openGame, playCards, playToTextCard, stored, test } from './helpers.js';

// Öffnet den Dialog hinter dem QR-Symbol und liest den Link so aus, wie ihn "Link kopieren" weitergibt
async function copyLink(page) {
    await page.evaluate(() => {
        Object.defineProperty(navigator, 'clipboard', {
            configurable: true, value: { writeText: async text => { window.copiedLink = text; } }
        });
    });
    await page.locator('#handoverButton').click();
    await expect(page.getByRole('img', { name: 'QR-Code zum Weiterspielen' })).toBeVisible();
    await page.getByRole('button', { name: 'Link kopieren' }).click();
    await expect(page.getByRole('button', { name: 'Kopiert' })).toBeVisible();
    const link = await page.evaluate(() => window.copiedLink);
    await page.locator('#handoverModal').getByRole('button', { name: 'Schließen' }).click();
    await expect(page.locator('#handoverModal')).toBeHidden();
    return link;
}

test('mitten in der Runde geht es auf einem anderen Handy mit der nächsten Karte weiter', async ({ openPhone }) => {
    const [first, second] = [await openPhone(), await openPhone()];
    await openGame(first, NAMES.slice(0, 3));
    await playCards(first, 6);
    await playToTextCard(first);
    const playedBefore = await stored(first, 'playedIds');
    const link = await copyLink(first);

    await second.goto(link);
    await expect(second.locator('#handoverButton')).toBeEnabled();
    expect(new URL(second.url()).searchParams.getAll('player1')).toEqual(['Anna']);

    // Das zweite Handy kennt alles Gespielte und zeigt als nächste neue Karte dieselbe wie das erste. Das Ende einer
    // Trinkregel oder eines Geheimauftrags zählt nicht als neu, deshalb spielen beide bis dahin weiter
    expect(await stored(second, 'playedIds')).toEqual(expect.arrayContaining(playedBefore));
    const nextNewCard = async page => {
        for (;;) {
            const newIds = (await stored(page, 'playedIds')).filter(id => !playedBefore.includes(id));
            if (newIds.length > 0) return newIds;
            await finishCard(page);
            await nextButton(page).click();
        }
    };
    expect(await nextNewCard(second)).toEqual(await nextNewCard(first));
    await playCards(second);
});

test('nach der Runde startet das andere Handy eine neue ohne Wiederholungen', async ({ openPhone }) => {
    const [first, second] = [await openPhone(), await openPhone()];
    await openGame(first, NAMES.slice(0, 2), { table: true });
    await playCards(first);
    const playedBefore = await stored(first, 'playedIds');
    await second.goto(await copyLink(first));
    await expect(second.locator('#handoverButton')).toBeEnabled();
    expect(new URL(second.url()).searchParams.get('mode')).toBe('tisch');
    expect((await stored(second, 'playedIds')).length).toBe(playedBefore.length + 1);
    // Auch welche Quiz- und Handyspiele zuletzt dran waren, kommt mit. Eine Runde beginnt nie mit so einem Spiel
    const recentGames = await stored(first, 'recentGames');
    expect(recentGames).toHaveLength(12);
    expect(await stored(second, 'recentGames')).toEqual(recentGames);
});

test('ein abgeschnittener Link meldet sich verständlich', async ({ openPhone }) => {
    const [first, second] = [await openPhone(), await openPhone()];
    await openGame(first, NAMES.slice(0, 2));
    await finishCard(first);
    await second.goto((await copyLink(first)).slice(0, -5));
    await expect(second.getByText('Der Link ist unvollständig.')).toBeVisible();
});

test('der Spielfortschritt zählt mit und lässt sich je Gruppe zurücksetzen', async ({ openPhone }) => {
    const page = await openPhone();
    await openGame(page, NAMES.slice(0, 3), { game: 'stimmts' });
    await playCards(page, 3);
    await openGame(page, NAMES.slice(0, 3), { game: 'kategorien' });
    await playCards(page, 2);

    await page.goto('./');
    await page.getByRole('link', { name: 'Spielfortschritt ansehen' }).click();
    const total = page.locator('#progressPlayed');
    await expect(total).toHaveText('7'); // Die sichtbare Karte zählt schon mit

    const group = label => page.locator('details', { has: page.locator('summary', { hasText: label }) });
    await group('Quiz').locator('summary').click();
    await group('Quiz').getByRole('button', { name: 'Nur diese Gruppe zurücksetzen' }).click();
    await page.getByRole('button', { name: 'Von vorne anfangen' }).click();
    await expect(total).toHaveText('3');
    await expect(page.locator('#resetModal')).toBeHidden();

    await page.getByRole('button', { name: 'Alles zurücksetzen' }).click();
    await page.getByRole('button', { name: 'Von vorne anfangen' }).click();
    await expect(page.getByText('Alle Karten sind neu.')).toBeVisible();
});
