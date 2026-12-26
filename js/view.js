// Bausteine für die Anzeige. Texte immer nur als reinen Text einfügen, nie per innerHTML:
// Spielernamen kommen aus der URL und könnten sonst fremdes HTML oder JavaScript einschleusen.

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

export function addButton(container, label, onClick) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = label;
    button.className = 'btn btn-primary w-100 mt-3';
    button.addEventListener('click', onClick, { once: true });
    container.appendChild(button);
}
