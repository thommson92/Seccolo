// Bausteine für die Anzeige. Texte immer nur als reinen Text einfügen, nie per innerHTML:
// Spielernamen kommen aus der URL und könnten sonst fremdes HTML oder JavaScript einschleusen.

import { createCoin } from './throwing.js';

// Ersetzt den bisherigen Inhalt durch eine Überschrift
export function showText(container, text) {
    const heading = document.createElement('h3');
    heading.textContent = text;
    container.replaceChildren(heading);
}

export function addParagraph(container, text, className = '') {
    const paragraph = document.createElement('p');
    paragraph.textContent = text;
    paragraph.className = className;
    container.appendChild(paragraph);
    return paragraph;
}

// Fordert auf, das Handy weiterzugeben, und zeigt den geheimen Inhalt erst nach dem Tippen
export function passPhoneTo(container, player, label, onReady) {
    showText(container, `Gib das Handy an ${player}`);
    addParagraph(container, 'Alle anderen schauen weg.', 'mt-3 mb-0');
    addButton(container, `Ich bin ${player}, ${label}`, onReady);
}

// Ein Eintrag ist ein Text oder [Stichwort, Text], das Stichwort steht dann fett davor
export function addList(container, items, ordered = false, className = 'fs-5') {
    const list = document.createElement(ordered ? 'ol' : 'ul');
    list.className = `quiz-list ${className} mt-3 mb-0`;
    list.append(...items.map(item => {
        const entry = document.createElement('li');
        if (Array.isArray(item)) {
            const label = document.createElement('strong');
            label.textContent = item[0];
            entry.append(label, ` ${item[1]}`);
        } else {
            entry.textContent = item;
        }
        return entry;
    }));
    container.appendChild(list);
}

// Abstimmung mit dem Daumen: zeigt, welche Antwort oben und welche unten ist
export function addThumbs(container, [up, down]) {
    addParagraph(container, 'Auf 3 stimmen alle gleichzeitig mit dem Daumen ab:', 'mt-3 mb-0');
    addParagraph(container, `👍 Daumen hoch: ${up}`, 'fs-5 mt-2 mb-0');
    addParagraph(container, `👎 Daumen runter: ${down}`, 'fs-5 mb-0');
}

// Mehrere Knöpfe nebeneinander, von denen einer gewählt wird
export function addChoices(container, choices, onChoose, className = '') {
    const grid = document.createElement('div');
    grid.className = `card-action choices ${className}`;
    for (const { label, value } of choices) {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'btn btn-primary';
        button.textContent = label;
        button.addEventListener('click', () => onChoose(value), { once: true });
        grid.appendChild(button);
    }
    container.appendChild(grid);
}

export function addButton(container, label, onClick) {
    const action = document.createElement('div');
    action.className = 'card-action';
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = label;
    button.className = 'btn btn-primary w-100';
    button.addEventListener('click', onClick, { once: true });
    action.appendChild(button);
    container.appendChild(action);
}

// Münzwurf, beliebig oft. Die Münze dreht sich bei jedem Wurf, auch wenn zweimal dasselbe fällt
export function addCoin(container) {
    const { coin, flip } = createCoin();
    container.appendChild(coin);
    const result = addParagraph(container, '', 'coin-result mt-2 mb-0');
    result.setAttribute('role', 'status');
    const action = document.createElement('div');
    action.className = 'card-action coin-action';
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = 'Münze werfen';
    button.className = 'btn btn-primary w-100';
    button.addEventListener('click', () => {
        button.disabled = true;
        result.textContent = '';
        const isHeads = Math.random() < 0.5;
        flip(isHeads, () => {
            result.textContent = isHeads ? 'Kopf' : 'Zahl';
            button.textContent = 'Nochmal werfen';
            button.disabled = false;
        });
    });
    action.appendChild(button);
    container.appendChild(action);
}
