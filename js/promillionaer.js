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
    if (how === 'finished') return `${player} hat Stufe ${stage} geschafft und verteilt ${countSips(stage)}!`;
    if (how === 'wrong') return `${player} trinkt ${countSips(stage)}.`;
    const owner = playerAt(players, starter, stage - 1);
    return `${player} hört auf. Der Topf gehört ${owner}: ${owner} verteilt ${countSips(stage - 1)}, gern auch an ${player}.`;
}

export function startPromillionaer(container, card, { drawn: [starter], players }, onDone) {
    // Kopie, damit die Reihenfolge während des Durchgangs gleich bleibt
    const order = [...players];
    const playerOn = stage => playerAt(order, starter, stage);
    const questionOn = stage => card.questions[stage - 1];

    function showQuestion(stage) {
        const { topic, question, answer, wrong } = questionOn(stage);
        const player = playerOn(stage);
        showText(container, question);
        addParagraph(container, `${player}, Stufe ${stage} von ${LAST_STAGE}. Thema: ${topic}`, 'mt-3 mb-0');
        addParagraph(container, `Tippe auf die Antwort, die ${player} nennt.`, 'mt-3 mb-0');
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
        const player = playerOn(next);
        showText(container, `Richtig! ${questionOn(stage).answer}`);
        addParagraph(container, `Im Topf: ${countSips(stage)}. Er gehört jetzt ${playerOn(stage)}.`, 'fs-5 mt-3 mb-0');
        addParagraph(container, `${player}, du bist dran mit Stufe ${next}. Das Thema ist: ${questionOn(next).topic}`, 'fs-5 mt-3 mb-0');
        if (!canStop(next)) {
            addButton(container, 'Frage zeigen', () => showQuestion(next));
            return;
        }
        addParagraph(container, `Weiterspielen: Bei einer falschen Antwort trinkst du ${countSips(next)}. ` +
            `Aufhören: ${playerOn(stage)} verteilt ${countSips(stage)}.`, 'mt-3 mb-0');
        addChoices(container, [{ label: 'Weiterspielen', value: true }, { label: 'Aufhören', value: false }], goOn => {
            if (goOn) showQuestion(next);
            else showEnd('stopped', next);
        });
    }

    function showEnd(how, stage) {
        const { answer } = questionOn(stage);
        const titles = { wrong: `Falsch! Richtig ist: ${answer}`, finished: `Richtig! ${answer}`, stopped: 'Der Topf wird verteilt!' };
        showText(container, titles[how]);
        addParagraph(container, describeEnd(how, stage, order, starter), 'fs-5 mt-3 mb-0');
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
