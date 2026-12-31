// Mäxchen und Böse Sechs, das auch mit Münze geht. Aufruf und onDone wie in js/minigames.js beschrieben.
// CLAIMS, rollDie(), toClaim(), higherClaims(), isLie(), coinPot() und coinLoss() greifen nicht auf die Seite zu und sind testbar.

import { addRollingDice, createCoin } from './throwing.js';
import { addButton, addChoices, addParagraph, passPhoneTo, showText } from './view.js';

export const rollDie = () => 1 + Math.floor(Math.random() * 6);

// --- Mäxchen ---

const MAEXCHEN = 21;

// Alle Werte vom niedrigsten zum höchsten: 31 bis 65, dann die Päsche, dann Mäxchen
export const CLAIMS = [31, 32, 41, 42, 43, 51, 52, 53, 54, 61, 62, 63, 64, 65, 11, 22, 33, 44, 55, 66, MAEXCHEN];

// Die höhere Augenzahl steht vorn
export const toClaim = (first, second) => Math.max(first, second) * 10 + Math.min(first, second);

export const higherClaims = lastClaim => CLAIMS.slice(lastClaim === null ? 0 : CLAIMS.indexOf(lastClaim) + 1);

// Gelogen ist nur eine Ansage, die höher ist als der Wurf
export const isLie = (roll, claim) => CLAIMS.indexOf(roll) < CLAIMS.indexOf(claim);

const claimLabel = claim => (claim === MAEXCHEN ? 'Mäxchen' : claim % 11 === 0 ? `${claim % 10}er-Pasch` : `${claim}`);

export function startMaexchen(container, card, { drawn: [starter], players }, onDone) {
    let index = players.indexOf(starter);
    let roll = null;
    let claim = null;
    const current = () => players[index];
    const next = () => players[(index + 1) % players.length];

    // Pro Person gibt es nur einen Wurf, der Knopf verschwindet mit dem Tippen
    function askForRoll() {
        showText(container, `${current()} würfelt heimlich`);
        addParagraph(container, 'Alle anderen schauen weg.' + (claim === null ? '' : ` Du musst mehr als ${claimLabel(claim)} ansagen.`), 'mt-3 mb-0');
        addButton(container, 'Würfeln', () => {
            const dice = [rollDie(), rollDie()];
            roll = toClaim(...dice);
            showText(container, `Dein Wurf: ${claimLabel(roll)}`);
            addRollingDice(container, dice);
            addParagraph(container, `Was sagst du an? Du darfst lügen. Danach geht das Handy an ${next()}.`, 'mt-3 mb-0');
            addChoices(container, higherClaims(claim).map(value => ({ label: claimLabel(value), value })), value => {
                claim = value;
                if (claim === MAEXCHEN) {
                    showResult(); // Darüber geht nichts, also wird sofort aufgedeckt
                } else {
                    askForTrust();
                }
            }, 'claims');
        });
    }

    function askForTrust() {
        showText(container, `Gib das Handy an ${next()}`);
        addParagraph(container, `${current()} sagt: ${claimLabel(claim)}`, 'mt-3 mb-0');
        addParagraph(container, `${next()}, glaubst du das? Wenn ja, musst du selbst würfeln und mehr ansagen.`, 'mt-3 mb-0');
        addChoices(container, [{ label: 'Glaube ich', value: true }, { label: 'Du lügst!', value: false }], trusts => {
            if (!trusts) {
                showResult();
                return;
            }
            index = (index + 1) % players.length;
            askForRoll();
        });
    }

    function showResult() {
        const lied = isLie(roll, claim);
        showText(container, lied ? `${current()} hat gelogen!` : `${current()} hat nicht gelogen!`);
        if (claim === MAEXCHEN) addParagraph(container, 'Bei Mäxchen wird sofort aufgedeckt, höher geht es nicht.', 'mt-3 mb-0');
        addParagraph(container, `Angesagt: ${claimLabel(claim)}. Gewürfelt: ${claimLabel(roll)}.`, 'mt-3 mb-0');
        addParagraph(container, `${lied ? current() : next()} trinkt 3 Schlücke.`, 'mt-3 mb-0');
        onDone();
    }

    showText(container, 'Mäxchen!');
    addParagraph(container, 'Reihum würfelt jeder einmal heimlich am Handy und sagt einen Wert an, der höher ist als der letzte. ' +
        'Lügen ist erlaubt. Die nächste Person glaubt es oder deckt auf.', 'mt-3');
    addParagraph(container, 'Die höhere Zahl steht vorn: 31 zählt am wenigsten, 65 mehr. ' +
        'Darüber kommen die Päsche von 1 bis 6, ganz oben steht Mäxchen, also 2 und 1.');
    addParagraph(container, 'Aufdecken beendet das Spiel: Wer gelogen hat, trinkt 3 Schlücke. War es wahr, trinkt die nächste Person. ' +
        'Bei Mäxchen wird sofort aufgedeckt, höher geht es nicht.', 'mb-0');
    addButton(container, 'Los geht\'s', () => passPhoneTo(container, starter, 'anfangen', askForRoll));
}

// --- Böse Sechs, mit Würfel oder Münze ---

const MAX_ROLLS = 5;
const MAX_TOSSES = 3;
const COIN_SIDES = ['Kopf', 'Zahl'];

// So viele Schlücke gibt es nach dem ersten, zweiten und dritten richtigen Tipp zu verteilen
export const coinPot = hits => 2 ** hits;
// Ein falscher Tipp kostet das bisher Gesammelte, beim ersten Wurf den Einsatz von 2 Schlücken
export const coinLoss = hits => coinPot(Math.max(1, hits));

// Zwei Karten, eine mit Würfel und eine mit Münze (coin). Sie wechseln sich ab, weil drawCards() in js/deck.js
// zuerst eine ungespielte Karte zieht und danach die, die am längsten nicht dran war.
export function startBoeseSechs(container, { coin }, { drawn: [player] }, onDone) {
    (coin ? playCoin : playDie)(container, player, onDone);
}

const STOP_RULE = 'Nach jedem Wurf darfst du aufhören und verteilen. Geht einer schief, trinkst du selbst.';

function playDie(container, player, onDone) {
    let collected = 0;

    function rollOnce() {
        const die = rollDie();
        if (die === 6) {
            showEnd('Böse Sechs!', die, collected === 0
                ? `Gleich beim ersten Wurf: ${player} trinkt 1 Schluck.`
                : `${player} trinkt alles Gesammelte selbst: ${sips(collected)}.`);
            return;
        }
        collected++;
        if (collected === MAX_ROLLS) {
            showEnd('Geschafft!', die, `Fünf Würfe ohne 6: ${player} verteilt ${sips(collected)}.`);
            return;
        }
        showText(container, `Gesammelt: ${sips(collected)}`);
        addRollingDice(container, [die]);
        addParagraph(container, `${player}, traust du dich noch einmal?`, 'mt-3 mb-0');
        addChoices(container, [{ label: 'Weiterzocken', value: true }, { label: 'Aufhören', value: false }], goOn => {
            if (goOn) rollOnce();
            else showStop();
        });
    }

    // Nach dem letzten Wurf. "Weiter" erscheint erst, wenn der Würfel liegt, sonst verrät es das Ende
    function showEnd(title, die, text) {
        showText(container, title);
        addRollingDice(container, [die], onDone);
        addParagraph(container, text, 'mt-3 mb-0');
    }

    // Freiwillig aufgehört, es wird also nicht noch einmal gewürfelt
    function showStop() {
        showText(container, 'Gut gezockt!');
        addParagraph(container, `${player} verteilt ${sips(collected)}.`, 'mt-3 mb-0');
        onDone();
    }

    showText(container, `Böse Sechs! ${player} ist dran`);
    addParagraph(container, `🎲 Jeder Wurf ohne 6 bringt 1 Schluck, höchstens ${MAX_ROLLS} Würfe.`, 'mt-3');
    addParagraph(container, STOP_RULE, 'mb-0');
    addButton(container, 'Würfeln', rollOnce);
}

function playCoin(container, player, onDone) {
    const { coin, flip } = createCoin(); // Dieselbe Münze für alle Würfe, sie bleibt mit der letzten Seite nach oben liegen
    let hits = 0;

    const addSides = () => addChoices(container, COIN_SIDES.map(side => ({ label: side, value: side })), toss);

    function askForSide() {
        showText(container, `${player}, Kopf oder Zahl?`);
        addParagraph(container, `Richtig: ${sips(coinPot(hits + 1))} zum Verteilen. Falsch: Du trinkst ${sips(coinLoss(hits))}.`, 'mt-3 mb-0');
        addSides();
    }

    function toss(guess) {
        const side = COIN_SIDES[Math.floor(Math.random() * COIN_SIDES.length)];
        showText(container, `Dein Tipp: ${guess}`);
        container.appendChild(coin);
        flip(side === 'Kopf', () => showSide(side, side === guess));
    }

    function showSide(side, isRight) {
        if (!isRight) {
            showEnd(`${side}, daneben!`, `${player} trinkt ${sips(coinLoss(hits))}.`);
            return;
        }
        hits++;
        if (hits === MAX_TOSSES) {
            showEnd(`${side}, geschafft!`, `Dreimal richtig: ${player} verteilt ${sips(coinPot(hits))}.`);
            return;
        }
        showText(container, `${side}, richtig! Gesammelt: ${sips(coinPot(hits))}`);
        container.appendChild(coin);
        addParagraph(container, `${player}, traust du dich noch einmal?`, 'mt-3 mb-0');
        addChoices(container, [{ label: 'Weiterzocken', value: true }, { label: 'Aufhören', value: false }], goOn => {
            if (goOn) askForSide();
            else showEnd('Gut gezockt!', `${player} verteilt ${sips(coinPot(hits))}.`);
        });
    }

    function showEnd(title, text) {
        showText(container, title);
        container.appendChild(coin);
        addParagraph(container, text, 'mt-3 mb-0');
        onDone();
    }

    showText(container, `Münzwurf! ${player} ist dran`);
    addParagraph(container, `🪙 Kopf oder Zahl richtig getippt bringt ${coinPot(1)}, dann ${coinPot(2)}, dann ${coinPot(3)} Schlücke.`, 'mt-3');
    addParagraph(container, STOP_RULE, 'mb-0');
    addSides();
}

const sips = count => (count === 1 ? '1 Schluck' : `${count} Schlücke`);
