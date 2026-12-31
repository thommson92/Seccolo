// Vier gewinnt und Tic Tac Toe: Zwei Sitznachbarn legen abwechselnd Steine, wer zuerst eine Reihe hat, gewinnt.
// Ein Tippen wählt den Platz nur aus, erst der große Knopf legt den Stein. Vertippen kostet also nichts.
// Aufruf und onDone wie in js/minigames.js beschrieben. landingCell() und findRow() greifen nicht auf die Seite zu
// und sind testbar.

import { seatNeighbours } from './crocodile.js';
import { createPath, createSvg } from './svg.js';
import { createElement } from './throwing.js';
import { addButton, addParagraph, showText } from './view.js';

const LOSER_SIPS = 3;
const DRAW_SIPS = 2;
const DROP_TIME = 90; // Pro Reihe, die ein Stein fällt
const END_DELAY = 1000; // Damit niemand aus Versehen gleich weitertippt

// drops: Steine fallen in der gewählten Spalte nach unten. Sonst wählt man ein einzelnes Feld.
// Ein Brett ist eine Liste aller Felder, Reihe für Reihe von oben. Darin steht 0, 1 oder null für ein freies Feld.
export const FOUR = { columns: 7, rows: 6, needed: 4, drops: true };
export const TIC_TAC_TOE = { columns: 3, rows: 3, needed: 3, drops: false };

export const createBoard = ({ columns, rows }) => Array(columns * rows).fill(null);

// Auf welchem Feld der Stein landet, null bei einer vollen Spalte oder einem belegten Feld
export function landingCell(board, choice, { columns, rows, drops }) {
    if (!drops) return board[choice] === null ? choice : null;
    for (let row = rows - 1; row >= 0; row--) {
        const cell = row * columns + choice;
        if (board[cell] === null) return cell;
    }
    return null;
}

// Alle Felder, mit denen der Stein auf cell eine Reihe bildet, null ohne Reihe
export function findRow(board, cell, { columns, rows, needed }) {
    const stone = board[cell];
    const won = new Set();
    for (const [stepX, stepY] of [[1, 0], [0, 1], [1, 1], [1, -1]]) {
        const line = [cell];
        for (const direction of [1, -1]) {
            let x = cell % columns + stepX * direction;
            let y = Math.floor(cell / columns) + stepY * direction;
            while (x >= 0 && x < columns && y >= 0 && y < rows && board[y * columns + x] === stone) {
                line.push(y * columns + x);
                x += stepX * direction;
                y += stepY * direction;
            }
        }
        if (line.length >= needed) line.forEach(other => won.add(other));
    }
    return won.size > 0 ? [...won] : null;
}

const createDisc = player => createElement(`stone disc disc-${player}`);

function createMark(player) {
    const line = { stroke: player === 0 ? '#3c593c' : '#b5544d', 'stroke-width': 15, 'stroke-linecap': 'round' };
    const mark = player === 0
        ? createPath('M22 22L78 78M78 22L22 78', 'none', line)
        : createSvg('circle', { cx: 50, cy: 50, r: 31, fill: 'none', ...line });
    return createElement('stone', createSvg('svg', { viewBox: '0 0 100 100', 'aria-hidden': 'true' }, mark));
}

// Was die beiden Spiele unterscheidet, neben den Maßen des Bretts
const FOUR_LOOK = {
    className: 'board-four', createStone: createDisc, stoneNames: ['Gelb', 'Rot'], choiceName: 'Spalte',
    choose: 'Wähle eine Spalte', confirm: 'Stein einwerfen'
};
const TIC_TAC_TOE_LOOK = {
    className: 'board-three', createStone: createMark, stoneNames: ['Kreuz', 'Kreis'], choiceName: 'Feld',
    choose: 'Wähle ein Feld', confirm: 'Hier setzen'
};

function playBoard(container, game, look, team, onDone) {
    const board = createBoard(game);
    const cells = board.map(() => createElement('board-cell'));
    let turn = 0;
    let chosen = null;
    let preview = null;

    const buttons = Array.from({ length: game.drops ? game.columns : board.length }, (_, i) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'board-choice';
        button.append(...(game.drops ? cells.filter((_cell, index) => index % game.columns === i) : [cells[i]]));
        button.addEventListener('click', () => choose(i));
        return button;
    });
    const stage = createElement(`board ${look.className}`, ...buttons);
    // Wer welchen Stein hat, die Person am Zug ist hervorgehoben
    const labels = team.map((player, i) => {
        const name = document.createElement('span');
        name.textContent = player;
        return createElement('board-player', look.createStone(i), name);
    });

    const confirm = document.createElement('button');
    confirm.type = 'button';
    confirm.className = 'btn btn-primary w-100 board-confirm';
    confirm.addEventListener('click', placeStone);
    const action = createElement('card-action', confirm);

    // Der blasse Stein zeigt, wo der eigene landet
    function choose(choice) {
        chosen = choice;
        preview?.remove();
        preview = null;
        if (choice !== null) {
            preview = look.createStone(turn);
            preview.classList.add('stone-preview');
            cells[landingCell(board, choice, game)].appendChild(preview);
        }
        confirm.disabled = choice === null;
        confirm.textContent = choice === null ? look.choose : look.confirm;
        updateButtons();
    }

    function updateButtons(isOver = false) {
        buttons.forEach((button, i) => {
            const stones = (game.drops ? board.filter((_, cell) => cell % game.columns === i) : [board[i]])
                .filter(stone => stone !== null).map(stone => look.stoneNames[stone]);
            button.disabled = isOver || landingCell(board, i, game) === null;
            button.setAttribute('aria-pressed', String(i === chosen));
            button.setAttribute('aria-label', `${look.choiceName} ${i + 1}, ${stones.length > 0 ? stones.join(', ') : 'frei'}`);
        });
    }

    function showTurn() {
        container.querySelector('h3').textContent = `${team[turn]} ist dran`;
        labels.forEach((label, i) => label.classList.toggle('board-player-active', i === turn));
    }

    function placeStone() {
        const cell = landingCell(board, chosen, game);
        const stone = look.createStone(turn);
        board[cell] = turn;
        choose(null);
        cells[cell].appendChild(stone);
        if (game.drops && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
            const height = Math.floor(cell / game.columns) + 1;
            stone.animate({ transform: [`translateY(${-125 * height}%)`, 'none'] },
                { duration: DROP_TIME * height, easing: 'cubic-bezier(0.5, 0, 0.9, 0.6)' });
        }

        const row = findRow(board, cell, game);
        if (row || !board.includes(null)) {
            finish(row);
            return;
        }
        turn = 1 - turn;
        showTurn();
    }

    function finish(row) {
        updateButtons(true);
        action.remove();
        container.querySelector('h3').textContent = row
            ? `${team[turn]} gewinnt! ${team[1 - turn]} trinkt ${LOSER_SIPS} Schlücke.`
            : `Unentschieden! Ihr trinkt beide ${DRAW_SIPS} Schlücke.`;
        labels.forEach((label, i) => label.classList.toggle('board-player-active', row !== null && i === turn));
        if (row) {
            stage.classList.add('board-won');
            row.forEach(cell => cells[cell].classList.add('board-cell-won'));
        }
        setTimeout(onDone, END_DELAY);
    }

    showText(container, '');
    container.append(createElement('board-players', ...labels), stage, action);
    showTurn();
    choose(null);
}

export function startVierGewinnt(container, card, { drawn: [starter], players }, onDone) {
    const team = seatNeighbours(starter, players, 2);
    showText(container, `Vier gewinnt! ${team[0]} gegen ${team[1]}`);
    addParagraph(container, `${team[0]} beginnt mit Gelb, danach seid ihr abwechselnd dran. Tippe auf eine Spalte, ` +
        'dann siehst du, wo dein Stein landet. Erst der große Knopf wirft ihn ein.', 'mt-3');
    addParagraph(container, 'Wer zuerst vier eigene Steine in einer Reihe hat, waagerecht, senkrecht oder schräg, gewinnt. ' +
        `Die andere Person trinkt ${LOSER_SIPS} Schlücke. Ist das Brett vorher voll, trinkt ihr beide ${DRAW_SIPS} Schlücke.`, 'mb-0');
    addButton(container, 'Los geht\'s', () => playBoard(container, FOUR, FOUR_LOOK, team, onDone));
}

export function startTicTacToe(container, card, { drawn: [starter], players }, onDone) {
    const team = seatNeighbours(starter, players, 2);
    showText(container, `Tic Tac Toe! ${team[0]} gegen ${team[1]}`);
    addParagraph(container, `${team[0]} beginnt mit dem Kreuz, danach seid ihr abwechselnd dran. Tippe auf ein freies Feld. ` +
        'Erst der große Knopf setzt dein Zeichen.', 'mt-3');
    addParagraph(container, 'Wer zuerst drei eigene Zeichen in einer Reihe hat, waagerecht, senkrecht oder schräg, gewinnt. ' +
        `Die andere Person trinkt ${LOSER_SIPS} Schlücke. Ist alles voll und niemand hat gewonnen, trinkt ihr beide ${DRAW_SIPS} Schlücke.`, 'mb-0');
    addButton(container, 'Los geht\'s', () => playBoard(container, TIC_TAC_TOE, TIC_TAC_TOE_LOOK, team, onDone));
}
