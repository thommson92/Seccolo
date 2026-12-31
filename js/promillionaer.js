// „Wer wird Promillionär?“: Reihum Fragen von Stufe 1 bis 5. Wer richtig liegt, dem gehört der Topf,
// bis die nächste Person richtig liegt. Aufruf und onDone wie in js/minigames.js beschrieben, das Kartenformat steht in docs/karten.md.

import { shuffle } from './deck.js';
import { countSips } from './quiz.js';
import { addButton, addChoices, addList, addParagraph, showText } from './view.js';

export const LAST_STAGE = 5;
const FIRST_STAGE_TO_STOP = 3; // Vorher liegt so wenig im Topf, dass Aufhören fast nichts kosten würde

export const canStop = stage => stage >= FIRST_STAGE_TO_STOP;

// Wer auf einer Stufe dran ist: die Person, die beginnt, danach alle in Sitzreihenfolge
export const playerAt = (players, starter, stage) =>
    players[(players.indexOf(starter) + stage - 1) % players.length];

// Wie ein Durchgang endet. how ist 'wrong', 'stopped' oder 'finished', stage die Stufe, um die es dabei ging.
export function describeEnd(how, stage, players, starter) {
    const player = playerAt(players, starter, stage);
    if (how === 'finished') return `${player} verteilt ${countSips(stage)}!`;
    if (how === 'wrong') return `${player} trinkt ${countSips(stage)}!`;
    return `${playerAt(players, starter, stage - 1)} verteilt ${countSips(stage - 1)}!`;
}

// Farbiges Feld für das Wichtigste auf der Karte: wer dran ist oder was im Topf liegt, darunter die Einzelheiten
function addHighlight(container, text, details, className) {
    const box = document.createElement('div');
    box.className = `highlight ${className}`;
    addParagraph(box, text, 'highlight-title');
    if (details) addParagraph(box, details, 'mb-0');
    container.appendChild(box);
    return box;
}

// Was bei welcher Entscheidung passiert, je Zeile ein Fall und seine Folge
function addOutcomes(container, outcomes) {
    const list = document.createElement('dl');
    list.className = 'outcomes';
    for (const [when, result] of outcomes) {
        const term = document.createElement('dt');
        term.textContent = when;
        const description = document.createElement('dd');
        description.textContent = result;
        list.append(term, description);
    }
    container.appendChild(list);
}

export function startPromillionaer(container, card, { drawn: [starter], players }, onDone) {
    // Kopie, damit die Reihenfolge während des Durchgangs gleich bleibt
    const order = [...players];
    const playerOn = stage => playerAt(order, starter, stage);
    const questionOn = stage => card.questions[stage - 1];

    const addTurn = stage =>
        addHighlight(container, playerOn(stage), `Stufe ${stage} von ${LAST_STAGE}: ${questionOn(stage).topic}`, 'highlight-turn');

    const answerOutcomes = stage => [
        ['Richtig', stage === LAST_STAGE ? `Du verteilst ${countSips(stage)}` : `Dein Topf: ${countSips(stage)}`],
        ['Falsch', `Du trinkst ${countSips(stage)}`]
    ];

    function showQuestion(stage) {
        const { question, answer, wrong } = questionOn(stage);
        showText(container, question);
        container.prepend(addTurn(stage)); // Wer dran ist, steht über der Frage
        addOutcomes(container, answerOutcomes(stage));
        const choices = shuffle([answer, ...wrong]).map((text, i) => ({ label: `${'ABC'[i]}: ${text}`, value: text }));
        addChoices(container, choices, choice => {
            if (choice !== answer) showEnd('wrong', stage);
            else if (stage === LAST_STAGE) showEnd('finished', stage);
            else showPot(stage);
        }, 'answers');
    }

    // Nach einer richtigen Antwort: Der Topf ist gewachsen, die nächste Person ist dran
    function showPot(stage) {
        const next = stage + 1;
        const owner = playerOn(stage);
        showText(container, `Richtig! ${questionOn(stage).answer}`);
        addHighlight(container, `Im Topf: ${countSips(stage)}`, `Der Topf gehört ${owner}`, 'highlight-pot');
        addTurn(next);
        if (!canStop(next)) {
            addButton(container, 'Frage zeigen', () => showQuestion(next));
            return;
        }
        addOutcomes(container, [...answerOutcomes(next), ['Aufhören', `${owner} verteilt ${countSips(stage)}`]]);
        addChoices(container, [{ label: 'Weiterspielen', value: true }, { label: 'Aufhören', value: false }], goOn => {
            if (goOn) showQuestion(next);
            else showEnd('stopped', next);
        });
    }

    function showEnd(how, stage) {
        const { answer } = questionOn(stage);
        const titles = { wrong: `Falsch! Richtig ist: ${answer}`, finished: `Richtig! ${answer}`, stopped: `${playerOn(stage)} hört auf` };
        showText(container, titles[how]);
        addHighlight(container, describeEnd(how, stage, order, starter), '', 'highlight-turn');
        onDone();
    }

    showText(container, `Wer wird Promillionär? ${starter} beginnt`);
    addList(container, [
        `Reihum bekommt jeder eine Frage mit drei Antworten, von Stufe 1 (leicht) bis Stufe ${LAST_STAGE} (schwer). Vorsagen ist verboten.`,
        'Richtig: Im Topf liegen so viele Schlücke, wie die Stufe hoch ist. Er gehört dir, bis die nächste Person richtig liegt.',
        'Falsch: Du trinkst so viele Schlücke, wie die Stufe hoch ist, und das Spiel ist vorbei.',
        `Ab Stufe ${FIRST_STAGE_TO_STOP} siehst du zuerst das Thema und darfst aufhören. Dann verteilt die Person ihre Schlücke, der der Topf gerade gehört.`,
        `Wer Stufe ${LAST_STAGE} schafft, verteilt sofort ${countSips(LAST_STAGE)}.`
    ], false, '');
    addButton(container, 'Erste Frage zeigen', () => showQuestion(1));
}
