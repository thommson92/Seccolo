// Würfelblock: Eine Figur springt gegen drei Blöcke und hält sie an. Wer, trinken oder verteilen, wie viele Schlücke.
// Aufruf und onDone wie in js/minigames.js beschrieben. drawSips(), SIP_WEIGHTS und describeBlocks() greifen nicht
// auf die Seite zu und sind testbar.

import { createMascot } from './svg.js';
import { createElement } from './throwing.js';
import { addButton, addList, addParagraph, showText } from './view.js';

const CHANGE_TIME = 90; // So schnell wechselt die Anzeige auf einem Block
const HIT_TIME = 180; // Vom Absprung bis zum Block
const JUMP_TIME = 420;
const WALK_TIME = 350;

// Wie oft 0, 1, 2 … 6 Schlücke vorkommen, von 20 Würfen. Im Schnitt sind es 2,5
export const SIP_WEIGHTS = [2, 4, 5, 4, 2, 2, 1];

export function drawSips() {
    let rest = Math.random() * SIP_WEIGHTS.reduce((sum, weight) => sum + weight, 0);
    return SIP_WEIGHTS.findIndex(weight => (rest -= weight) < 0);
}

export function describeBlocks(player, action, count) {
    if (count === 0) {
        return action === 'trinkt' ? `Glück gehabt! ${player} muss nichts trinken.` : `Pech gehabt! ${player} darf nichts verteilen.`;
    }
    return `${player} ${action} ${count === 1 ? '1 Schluck' : `${count} Schlücke`}.`;
}

const randomOf = options => options[Math.floor(Math.random() * options.length)];

export function startWuerfelblock(container, card, { drawn: [jumper], players }, onDone) {
    // Das Ergebnis lost der Zufall beim Sprung aus, nicht die Anzeige. Sonst könnte man das Anhalten üben
    const blocks = [
        { options: players, draw: () => randomOf(players) },
        { options: ['trinkt', 'verteilt'], draw: () => randomOf(['trinkt', 'verteilt']) },
        { options: SIP_WEIGHTS.map((_, count) => count), draw: drawSips }
    ];

    function play() {
        const results = [];
        const elements = blocks.map(() => createElement('block', '?'));
        const mascot = createElement('block-mascot', createMascot());
        const stage = document.createElement('button');
        stage.type = 'button';
        stage.className = 'block-stage';
        stage.setAttribute('aria-label', 'Springen');
        stage.append(createElement('block-row', ...elements), mascot);
        let changing = null;

        function spin() {
            const { options } = blocks[results.length];
            const element = elements[results.length];
            let shown = Math.floor(Math.random() * options.length);
            element.classList.add('block-spinning');
            const change = () => { element.textContent = options[shown++ % options.length]; };
            change();
            changing = setInterval(change, CHANGE_TIME);
            stage.disabled = false;
        }

        function stop() {
            clearInterval(changing);
            const element = elements[results.length];
            const result = blocks[results.length].draw();
            results.push(result);
            element.textContent = result;
            element.classList.replace('block-spinning', 'block-stopped');
            element.animate({ transform: ['none', 'translateY(-1rem)', 'none'] }, { duration: 200, easing: 'ease-out' });
        }

        stage.addEventListener('click', () => {
            stage.disabled = true;
            mascot.firstChild.animate({ transform: ['none', 'translateY(calc(-1 * var(--jump)))', 'none'] },
                { duration: JUMP_TIME, easing: 'ease-out' });
            setTimeout(stop, HIT_TIME);
            setTimeout(() => {
                if (results.length === blocks.length) {
                    showEnd(stage, results);
                    return;
                }
                mascot.style.transform = `translateX(${results.length * 100}%)`;
                setTimeout(spin, WALK_TIME);
            }, JUMP_TIME);
        });

        showText(container, 'Tippe, dann springt das Glas!');
        container.appendChild(stage);
        spin();
    }

    function showEnd(stage, results) {
        showText(container, describeBlocks(...results));
        container.appendChild(stage);
        onDone();
    }

    showText(container, `Würfelblock! ${jumper} springt`);
    addParagraph(container, 'Über dem Glas drehen sich nacheinander drei Blöcke. Tippe auf den Bildschirm, dann springt es und hält den Block an.', 'mt-3 mb-0');
    addList(container, ['Wen trifft es?', 'Trinken oder verteilen?', 'Wie viele Schlücke, von 0 bis 6?'], true, '');
    addButton(container, 'Los geht\'s', play);
}
