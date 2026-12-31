// Quizspiele: Aus einer Karte werden Schritte, die nacheinander auf dem Bildschirm stehen.
// quizSteps() greift nicht auf die Seite zu und ist deshalb testbar. Der letzte Schritt ist immer die Auflösung.

import { shuffle } from './deck.js';
import { startCountdown } from './timer.js';
import { addButton, addChoices, addList, addParagraph, showText } from './view.js';

const SHOW_SOLUTION = 'Lösung zeigen';

export const countLetters = word => [...word].length;

export const countSips = count => (count === 1 ? '1 Schluck' : `${count} Schlücke`);

// Mischt so, dass nicht zufällig schon die richtige Reihenfolge vorgelesen wird
function shuffleOutOfOrder(items) {
    let shuffled;
    do shuffled = shuffle(items); while (shuffled.every((item, i) => item === items[i]));
    return shuffled;
}

// Je Kategorie die Schritte einer Karte. Alle Angaben sind optional: title, story mit question, main (groß),
// asOf (Datenstand der Lösung), list (mit ordered nummeriert), rules (Spielregel),
// readerNote (Lösung nur für die Person, die vorliest) und word (ganz unten, damit es niemand zu früh vorliest).
// button führt zum nächsten Schritt. Mit seconds läuft vorher ein Countdown ab.
// Mit stakes stehen dort stattdessen Knöpfe für den Einsatz, der die weiteren Schritte bestimmt.
const QUIZ_GAMES = {
    // Die einzige kurze Karte hier, zählt deshalb nicht zu QUIZ_CATEGORIES
    schaetzfrage: (card, [first], stake, playerCount) => [{
        title: 'Schätzfrage!',
        main: card.question,
        asOf: card.asOf,
        rules: playerCount === 2
            ? `${first} schätzt zuerst, danach die andere Person.`
            : `${first} schätzt zuerst, danach reihum alle anderen.`,
        button: SHOW_SOLUTION
    }, {
        title: card.answer,
        main: card.question,
        asOf: card.asOf,
        rules: playerCount === 2
            ? 'Wer näher dran ist, verteilt 3 Schlücke.'
            : 'Wer am nächsten dran ist, verteilt 3 Schlücke. Wer am weitesten daneben liegt, trinkt 2.'
    }],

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
        title: `Finde den Fehler! ${first} gegen ${second}`,
        main: `Thema: ${card.topic}`,
        rules: 'Gleich werden langsam mehrere Antworten zum Thema vorgelesen. ' +
            'Wer glaubt, eine falsche gehört zu haben, klopft sofort auf den Tisch oder macht ein Buzzer-Geräusch.',
        button: 'Antworten zeigen'
    }, {
        title: card.topic,
        list: shuffle(card.items),
        readerNote: `Falsch ist ${card.wrong}`,
        rules: 'Lies langsam vor, bis jemand klopft oder buzzert. War die Antwort doch richtig, trinkt die Person 3 Schlücke ' +
            'und ist gesperrt. Für die andere liest du weiter.',
        button: SHOW_SOLUTION
    }, {
        title: `Falsch ist: ${card.answer}`,
        rules: 'Wer den Fehler gefunden hat, verteilt 3 Schlücke. Wer gesperrt wurde, trinkt 3. ' +
            'Hat niemand geklopft oder gebuzzert, trinken beide 1.'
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
        rules: `${first} fängt an und nennt zuerst ein Jahr, danach ist ${second} dran.`,
        button: SHOW_SOLUTION
    }, {
        title: card.answer,
        main: card.question,
        rules: 'Wer weiter daneben liegt, trinkt 2 Schlücke.'
    }],

    quizBuchstaben: (card, [first, second]) => [{
        title: `Buchstaben zählen! ${first} gegen ${second}`,
        rules: 'Erkläre zuerst die Regeln: Ich lese gleich ein Wort vor. Ihr habt dann 5 Sekunden, um im Kopf die Buchstaben zu zählen. ' +
            'Auf 3 nennt ihr gleichzeitig eure Zahl. Erst danach das Wort vorlesen und sofort den Countdown starten:',
        word: `„${card.word}“`,
        button: 'Countdown starten'
    }, {
        title: 'Zählt!',
        seconds: 5,
        rules: 'Nach dem Signal nennt ihr auf 3 gleichzeitig eure Zahl.',
        button: SHOW_SOLUTION
    }, {
        title: `${countLetters(card.word)} Buchstaben`,
        main: `„${card.word}“`,
        rules: 'Wer richtig liegt, verteilt 2 Schlücke. Wer falsch liegt, trinkt 2.'
    }],

    // Die Fragen einer Karte sind nach Schwierigkeit sortiert: Wer mehr setzt, bekommt eine schwerere
    quizZocken: (card, [player], stake) => {
        const { question, answer } = card.questions[stake - 1];
        return [{
            title: `${player}, zock mit!`,
            main: `Thema: ${card.topic}`,
            rules: 'Setze 1 bis 5 Schlücke, bevor du die Frage hörst. Je mehr du setzt, desto schwerer wird sie. ' +
                'Antwortest du richtig, verteilst du so viele Schlücke, wie du gesetzt hast. Liegst du falsch, trinkst du sie selbst. ' +
                'Wie viele Schlücke setzt du?',
            stakes: card.questions.map((_, i) => i + 1)
        }, {
            title: `${card.topic} für ${countSips(stake)}`,
            main: question,
            button: SHOW_SOLUTION
        }, {
            title: answer,
            main: question,
            rules: `Richtig: ${player} verteilt ${countSips(stake)}. Falsch: ${player} trinkt ${countSips(stake)}.`
        }];
    },

    quizBlamieren: (card, [first, second]) => [{
        title: 'Blamieren oder Kassieren!',
        main: `${first} gegen ${second}`,
        rules: 'Gleich wird eine Geschichte vorgelesen. Beide dürfen ihre Lösung jederzeit reinrufen, auch mittendrin. ' +
            'Aber jeder hat nur einen Versuch. Kommt eine Antwort früh, wird sie noch nicht aufgelöst: ' +
            'Die Geschichte und die Frage werden zu Ende gelesen, damit auch die andere Person antworten kann.',
        button: 'Geschichte zeigen'
    }, {
        story: card.story,
        question: card.question,
        readerNote: `Lösung: ${card.answer}`,
        rules: 'Ruft jemand eine Lösung rein, verrate noch nicht, ob sie stimmt. Lies bis zur Frage weiter, damit auch die andere Person antworten kann.',
        button: SHOW_SOLUTION
    }, {
        title: card.answer,
        main: card.question,
        rules: 'Richtig: 3 Schlücke verteilen. Falsch: 3 Schlücke trinken.'
    }]
};

export const isQuiz = card => card.category in QUIZ_GAMES;

// stake zählt nur bei Spielen mit Einsatz. Bis er gewählt ist, wird nur der erste Schritt gezeigt.
export const quizSteps = (card, drawn, { stake = 1, playerCount = 3 } = {}) =>
    QUIZ_GAMES[card.category](card, drawn, stake, playerCount);

export function startQuiz(container, card, { drawn, players }, onDone) {
    const playerCount = players.length;
    let steps = quizSteps(card, drawn, { playerCount });

    function addReaderNote(note, className) {
        addParagraph(container, `Nur für dich, nicht vorlesen: ${note}`, `fst-italic ${className}`);
    }

    function showStep(index) {
        const { title, main, asOf, story, question, list, ordered, rules, readerNote, word, seconds, stakes, button } = steps[index];
        container.replaceChildren();
        if (title) showText(container, title);
        if (story) {
            // Über der Geschichte, weil schon beim Vorlesen jemand reinrufen kann
            addParagraph(container, rules);
            addReaderNote(readerNote, 'mb-3');
            addParagraph(container, story, 'quiz-story');
            addParagraph(container, question, 'quiz-story fw-bold mb-0');
        }
        if (main) addParagraph(container, main, 'fs-5 mt-3 mb-0');
        if (asOf) addParagraph(container, `Stand: ${asOf}`, 'mt-2 mb-0');
        if (list) addList(container, list, ordered);
        if (rules && !story) addParagraph(container, rules, 'mt-3 mb-0');
        if (readerNote && !story) addReaderNote(readerNote, 'mt-3 mb-0');
        if (word) addParagraph(container, word, 'fs-3 mt-3 mb-0');
        if (seconds) {
            const time = addParagraph(container, '', 'countdown mt-3 mb-0');
            startCountdown(time, seconds, () => {
                time.textContent = 'Zeit ist um!';
                time.classList.add('countdown-over');
                addButton(container, button, () => showStep(index + 1));
            });
        } else if (stakes) {
            addChoices(container, stakes.map(value => ({ label: value, value })), stake => {
                steps = quizSteps(card, drawn, { stake, playerCount });
                showStep(index + 1);
            }, 'stakes');
        } else if (button) {
            addButton(container, button, () => showStep(index + 1));
        } else {
            onDone();
        }
    }

    showStep(0);
}
