// Einstellungen der Browser-Tests in tests/browser/. Mit SECCOLO_URL laufen sie gegen eine veröffentlichte Seite.

import { defineConfig, devices } from '@playwright/test';
import './tests/zufall.js'; // Legt die Zahl für den wiederholbaren Zufall fest, bevor die Testprozesse starten

const LOCAL_URL = 'http://localhost:5510/';
const liveUrl = process.env.SECCOLO_URL;

export default defineConfig({
    testDir: 'tests/browser',
    fullyParallel: true,
    workers: '100%', // Ein Test je Prozessorkern, sonst nutzt Playwright nur die Hälfte
    forbidOnly: !!process.env.CI,
    reporter: process.env.CI ? [['list'], ['github']] : 'list',
    use: { ...devices['Pixel 7'], baseURL: liveUrl || LOCAL_URL },
    webServer: liveUrl ? undefined : { command: 'python3 -m http.server 5510', url: LOCAL_URL, stderr: 'ignore' }
});
