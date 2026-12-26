// Bausteine für die Anzeige. Texte immer nur als reinen Text einfügen, nie per innerHTML:
// Spielernamen kommen aus der URL und könnten sonst fremdes HTML oder JavaScript einschleusen.

// Hinweis für Spiele, bei denen jemand Drittes vorliest
export const READER_HINT = 'Eine andere Person liest vor, nur sie schaut aufs Handy.';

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

export function addList(container, items, ordered = false) {
    const list = document.createElement(ordered ? 'ol' : 'ul');
    list.className = 'quiz-list fs-5 mt-3 mb-0';
    list.append(...items.map(item => {
        const entry = document.createElement('li');
        entry.textContent = item;
        return entry;
    }));
    container.appendChild(list);
}

// Mehrere Knöpfe nebeneinander, von denen einer gewählt wird
export function addChoices(container, choices, onChoose) {
    const grid = document.createElement('div');
    grid.className = 'card-action choices';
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
