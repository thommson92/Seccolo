// Quizspiele: Aus einer Karte werden Schritte, die nacheinander auf dem Bildschirm stehen.
// quizSteps() greift nicht auf die Seite zu und ist deshalb testbar. Der letzte Schritt ist immer die Auflösung.

import { shuffle } from './deck.js';
import { addButton, addList, addParagraph, showText } from './view.js';

const SHOW_SOLUTION = 'Lösung zeigen';
const READER_HINT = 'Eine andere Person liest vor, nur sie schaut aufs Handy.';

export const countLetters = word => [...word].length;

// Mischt so, dass nicht zufällig schon die richtige Reihenfolge vorgelesen wird
function shuffleOutOfOrder(items) {
    let shuffled;
    do shuffled = shuffle(items); while (shuffled.every((item, i) => item === items[i]));
    return shuffled;
}

// Je Kategorie die Schritte einer Karte. Alle Angaben sind optional: title, story mit question, main (groß),
// list (mit ordered nummeriert) und rules (Spielregel). button führt zum nächsten Schritt.
const QUIZ_GAMES = {
    quizStimmts: card => [{
        title: 'Stimmt’s?',
        main: card.question,
        rules: 'Auf 3 zeigen alle den Daumen hoch oder runter.',
        button: SHOW_SOLUTION
    }, {
        title: card.answer,
        rules: 'Wer falsch lag, trinkt 2 Schlücke.'
    }],

    quizWerLuegt: (card, [first, second]) => [{
        title: `Wer lügt? ${first} gegen ${second}`,
        main: `Thema: ${card.topic}`,
        rules: `${READER_HINT} Sie liest die Antworten langsam vor. Eine davon ist falsch. ` +
            'Wer sie erkennt, klopft sofort auf den Tisch.',
        button: 'Antworten zeigen'
    }, {
        title: card.topic,
        list: shuffle(card.items),
        rules: 'Langsam vorlesen. Nach dem ersten Klopfen wird aufgelöst.',
        button: SHOW_SOLUTION
    }, {
        title: `Falsch ist: ${card.answer}`,
        rules: 'Zu Recht geklopft: 3 Schlücke verteilen. Zu früh geklopft: 3 Schlücke trinken. ' +
            'Hat niemand geklopft, trinken beide 1 Schluck.'
    }],

    quizSortieren: (card, [first, second]) => [{
        title: `${first} und ${second}, sortiert gemeinsam!`,
        main: `Sortiert nach: ${card.topic}`,
        list: shuffleOutOfOrder(card.items),
        rules: 'Einigt euch auf eine Reihenfolge.',
        button: SHOW_SOLUTION
    }, {
        title: 'So ist es richtig:',
        main: card.topic,
        list: card.items,
        ordered: true,
        rules: 'Alles richtig? Dann verteilt ihr beide je 2 Schlücke. Sonst trinkt ihr beide je 2.'
    }],

    quizJahr: (card, [first, second]) => [{
        title: `Wann war das? ${first} gegen ${second}`,
        main: card.question,
        rules: 'Nennt nacheinander ein Jahr.',
        button: SHOW_SOLUTION
    }, {
        title: card.answer,
        main: card.question,
        rules: 'Wer weiter daneben liegt, trinkt 2 Schlücke.'
    }],

    quizBuchstaben: (card, [first, second]) => [{
        title: `Buchstaben zählen! ${first} gegen ${second}`,
        main: `„${card.word}“`,
        rules: 'Lies das Wort vor und dreh das Handy um. Nach 5 Sekunden nennen beide auf 3 gleichzeitig ihre Zahl.',
        button: SHOW_SOLUTION
    }, {
        title: `${countLetters(card.word)} Buchstaben`,
        main: `„${card.word}“`,
        rules: 'Wer richtig liegt, verteilt 2 Schlücke. Wer falsch liegt, trinkt 2.'
    }],

    quizZocken: (card, [player]) => [{
        title: `${player}, zock mit!`,
        main: `Thema: ${card.topic}`,
        rules: 'Setze 1 bis 5 Schlücke, bevor du die Frage hörst.',
        button: 'Frage zeigen'
    }, {
        title: card.topic,
        main: card.question,
        button: SHOW_SOLUTION
    }, {
        title: card.answer,
        main: card.question,
        rules: 'Richtig: Du verteilst deinen Einsatz. Falsch: Du trinkst ihn.'
    }],

    quizBlamieren: (card, [first, second]) => [{
        title: 'Blamieren oder Kassieren!',
        main: `${first} gegen ${second}`,
        rules: `${READER_HINT} Die Frage kommt erst ganz am Ende der Geschichte. Wer die Antwort zu kennen glaubt, ` +
            'haut auf den Tisch, auch mitten im Satz, und antwortet innerhalb von 3 Sekunden.',
        button: 'Geschichte zeigen'
    }, {
        story: card.story,
        question: card.question,
        rules: 'War die erste Antwort falsch, lies zu Ende. Dann darf die andere Person antworten.',
        button: SHOW_SOLUTION
    }, {
        title: card.answer,
        main: card.question,
        rules: 'Richtig: 3 Schlücke verteilen. Falsch: 3 Schlücke trinken.'
    }]
};

export const isQuiz = card => card.category in QUIZ_GAMES;

export const quizSteps = (card, players) => QUIZ_GAMES[card.category](card, players);

export function startQuiz(container, card, players, onDone) {
    const steps = quizSteps(card, players);

    function showStep(index) {
        const { title, main, story, question, list, ordered, rules, button } = steps[index];
        container.replaceChildren();
        if (title) showText(container, title);
        if (story) {
            addParagraph(container, story, 'quiz-story');
            addParagraph(container, question, 'quiz-story fw-bold mb-0');
        }
        if (main) addParagraph(container, main, 'fs-5 mt-3 mb-0');
        if (list) addList(container, list, ordered);
        if (rules) addParagraph(container, rules, 'mt-3 mb-0');
        if (button) {
            addButton(container, button, () => showStep(index + 1));
        } else {
            onDone();
        }
    }

    showStep(0);
}
