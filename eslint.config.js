// Findet Tippfehler, vergessene Variablen und Verstöße gegen feste Regeln, ohne den Code auszuführen. Starten mit: npm run lint

import js from '@eslint/js';
import globals from 'globals';

export default [
    { ignores: ['vendor/', 'playwright-report/', 'test-results/'] },
    js.configs.recommended,
    {
        rules: {
            eqeqeq: 'error',
            'no-var': 'error',
            'prefer-const': 'error',
            // Feste Texte sind erlaubt, alles Zusammengesetzte könnte einen Spielernamen aus der URL enthalten
            'no-restricted-syntax': ['error', {
                selector: 'AssignmentExpression[left.property.name=/^(inner|outer)HTML$/]:not([right.type="Literal"])',
                message: 'Spielernamen nie per innerHTML einfügen. textContent oder die Bausteine in js/view.js verwenden.'
            }, {
                selector: 'CallExpression[callee.property.name="insertAdjacentHTML"]',
                message: 'Spielernamen nie per HTML einfügen. textContent oder die Bausteine in js/view.js verwenden.'
            }]
        }
    },
    { files: ['js/**'], languageOptions: { globals: { ...globals.browser, bootstrap: 'readonly' } } },
    { files: ['tests/**', '*.config.js'], languageOptions: { globals: globals.node } },
    // Funktionen in page.evaluate() laufen im Browser
    { files: ['tests/browser/**'], languageOptions: { globals: globals.browser } }
];
