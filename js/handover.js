// Auf einem anderen Handy oder in einem anderen Browser weiterspielen: Der Dialog hinter dem QR-Symbol zeigt einen
// QR-Code mit einem Link zur Startseite. Dort übernimmt receiveHandover() Namen, Spielstand und die angefangene Runde.
// Der Stand steht hinter dem # und wird deshalb beim Öffnen nicht an den Server geschickt.

import qrcode from '../vendor/qrcode/qrcode.mjs';
import * as session from './session.js';
import { createCode, readCode } from './transfer.js';
import { addParagraph } from './view.js';

const SVG_NAMESPACE = 'http://www.w3.org/2000/svg';
const QUIET_ZONE = 4; // So viele Felder Rand braucht ein QR-Code, damit Kameras ihn erkennen

// Adresse und Code getrennt übergeben: Nur Großbuchstaben und Ziffern brauchen im QR-Code weniger Platz
function createQrCode(address, code) {
    const qr = qrcode(0, 'L');
    qr.addData(address, 'Byte');
    qr.addData(code, 'Alphanumeric');
    qr.make();

    const count = qr.getModuleCount();
    let squares = '';
    for (let row = 0; row < count; row++) {
        for (let column = 0; column < count; column++) {
            if (qr.isDark(row, column)) squares += `M${column} ${row}h1v1h-1z`;
        }
    }
    const svg = document.createElementNS(SVG_NAMESPACE, 'svg');
    svg.setAttribute('viewBox', `${-QUIET_ZONE} ${-QUIET_ZONE} ${count + 2 * QUIET_ZONE} ${count + 2 * QUIET_ZONE}`);
    svg.setAttribute('class', 'qr-code');
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', 'QR-Code zum Weiterspielen');
    const path = document.createElementNS(SVG_NAMESPACE, 'path');
    path.setAttribute('d', squares);
    svg.appendChild(path);
    return svg;
}

function createLinkButton(label, onClick) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'btn btn-primary';
    button.textContent = label;
    button.addEventListener('click', () => onClick(button));
    return button;
}

async function copyLink(button, link) {
    try {
        await navigator.clipboard.writeText(link);
        button.textContent = 'Kopiert';
    } catch {
        button.textContent = 'Kopieren geht hier nicht';
    }
}

// Zeigt QR-Code und Link zum Weiterspielen mit denselben Spielern. round ist der Rest der Runde, siehe js/transfer.js
export function showHandover(container, { players, cards, round, hint }) {
    const settings = new URLSearchParams(window.location.search);
    [...settings.keys()].filter(key => key.startsWith('player')).forEach(key => settings.delete(key));

    const code = createCode({
        players,
        settings: settings.toString(),
        playedIds: session.playedIds.load(),
        usedOptions: session.usedOptions.load(),
        playerHistory: session.playerHistory.load(),
        recentGames: session.recentGames.load(),
        round
    }, cards);
    const address = `${new URL('../', window.location.href.split(/[?#]/)[0]).href}#`;
    const link = address + code;

    container.replaceChildren();
    addParagraph(container, `Mit der Kamera scannen. ${hint}`, 'mb-0');
    container.appendChild(createQrCode(address, code));

    const actions = document.createElement('div');
    actions.className = 'card-action choices';
    actions.appendChild(createLinkButton('Link kopieren', button => copyLink(button, link)));
    if (navigator.share) {
        // Bricht jemand das Teilen ab, ist das kein Fehler
        actions.appendChild(createLinkButton('Link teilen', () => navigator.share({ title: 'Seccolo', url: link }).catch(() => {})));
    }
    container.appendChild(actions);
}

// Übernimmt auf der Startseite den Stand aus dem Link und startet das Spiel. loading liefert die Karten.
export async function receiveHandover(loading, message) {
    const code = window.location.hash.slice(1);
    if (!code) {
        session.startedRound.clear(); // Wer ohne Link auf der Startseite ist, beginnt ein neues Spiel
        return;
    }

    const show = text => {
        message.textContent = text;
        message.classList.remove('d-none');
    };
    show('Spielstand wird übernommen …');

    const { cards, complete } = await loading;
    if (!complete) {
        show('Die Karten konnten nicht geladen werden. Prüfe deine Internetverbindung und lade die Seite neu.');
        return;
    }

    let received;
    try {
        received = readCode(code, cards);
    } catch (err) {
        console.warn('Link zum Weiterspielen nicht lesbar:', err.message);
        history.replaceState(null, '', window.location.pathname);
        show('Der Link ist unvollständig. Scannt den Code noch einmal oder startet hier ein neues Spiel.');
        return;
    }

    const params = new URLSearchParams();
    received.players.forEach((player, index) => params.append(`player${index + 1}`, player));
    new URLSearchParams(received.settings).forEach((value, key) => {
        if (!key.startsWith('player')) params.append(key, value);
    });
    const gameUrl = `./html/game.html?${params}`;

    if (received.progress) {
        const { round } = received.progress;
        session.mergeProgress(received.progress);
        session.startedRound.save(round && { link: String(params), round });
        window.location.replace(gameUrl);
        return;
    }
    show('Die Handys haben gerade verschiedene Versionen von Seccolo. Eure Namen sind da, aber es können Karten doppelt kommen. ');
    const start = document.createElement('a');
    start.href = gameUrl;
    start.className = 'alert-link';
    start.textContent = 'Trotzdem starten';
    message.appendChild(start);
}
