// Prüft den Ablauf von „Wer wird Promillionär?“ aus js/promillionaer.js. Starten mit: npm test

import test from 'node:test';
import assert from 'node:assert/strict';
import { canStop, describeEnd, playerAt, startPromillionaer } from '../js/promillionaer.js';

const players = ['Anna', 'Ben', 'Carla', 'David'];
const order = (names, starter) => [1, 2, 3, 4, 5].map(stage => playerAt(names, starter, stage)).join();

test('die Fragen gehen in Sitzreihenfolge herum, egal wer beginnt', () => {
    assert.equal(order(players, 'Anna'), 'Anna,Ben,Carla,David,Anna');
    assert.equal(order(players, 'Carla'), 'Carla,David,Anna,Ben,Carla');
    assert.equal(order(['Anna', 'Ben'], 'Ben'), 'Ben,Anna,Ben,Anna,Ben');
});

test('aufhören darf man erst ab Stufe 3', () => {
    assert.deepEqual([1, 2, 3, 4, 5].filter(canStop), [3, 4, 5]);
});

test('wer falsch liegt, trinkt so viel, wie die Stufe hoch ist', () => {
    assert.equal(describeEnd('wrong', 1, players, 'Anna'), 'Anna trinkt 1 Schluck!');
    assert.equal(describeEnd('wrong', 4, players, 'Anna'), 'David trinkt 4 Schlücke!');
});

test('hört jemand auf, verteilt die Person davor den Topf', () => {
    assert.equal(describeEnd('stopped', 3, players, 'Anna'), 'Ben verteilt 2 Schlücke!');
});

test('wer Stufe 5 schafft, verteilt 5 Schlücke', () => {
    assert.equal(describeEnd('finished', 5, players, 'Anna'), 'Anna verteilt 5 Schlücke!');
});

// Gerade so viel vom Browser, wie js/view.js braucht, um den Ablauf durchzuklicken
class FakeElement {
    children = [];
    textContent = '';
    append(...elements) { this.children.push(...elements.map(element => element instanceof FakeElement ? element : Object.assign(new FakeElement(), { textContent: element }))); }
    prepend(element) { this.children = [element, ...this.children.filter(child => child !== element)]; }
    appendChild(element) { this.children.push(element); }
    replaceChildren(...elements) { this.children = elements; }
    addEventListener(type, listener) { this[type] = listener; }
    get all() { return [this, ...this.children.flatMap(child => child.all)]; }
    get text() {
        const isInline = this.children.some(child => child.tag === 'strong');
        return this.textContent + this.children.map(child => child.text).join(isInline ? '' : ' ');
    }
}

// Klickt nacheinander auf die Knöpfe mit diesen Beschriftungen und liefert, was zuletzt zu sehen ist
function play(t, labels) {
    globalThis.document = { createElement: tag => Object.assign(new FakeElement(), { tag }) };
    t.after(() => delete globalThis.document);
    const questions = [1, 2, 3, 4, 5].map(stage => (
        { topic: `Thema ${stage}`, question: `Frage ${stage}`, answer: `Richtig ${stage}`, wrong: [`Falsch ${stage}`, `Quatsch ${stage}`] }
    ));
    const container = new FakeElement();
    let doneCount = 0;
    startPromillionaer(container, { questions }, { drawn: ['Anna'], players }, () => doneCount++);
    for (const label of labels) {
        assert.equal(doneCount, 0, `zu früh vorbei vor „${label}“`);
        const button = container.all.find(element => element.click && element.textContent.endsWith(label));
        assert.ok(button, `Knopf „${label}“ fehlt`);
        button.click();
    }
    assert.equal(doneCount, 1);
    return container.text;
}

test('eine falsche Antwort auf Stufe 1 beendet das Spiel und zeigt die Lösung', t => {
    const text = play(t, ['Erste Frage zeigen', 'Falsch 1']);
    assert.match(text, /Richtig ist: Richtig 1/);
    assert.match(text, /Anna trinkt 1 Schluck!/);
});

test('wer auf Stufe 3 aufhört, überlässt den Topf der Person davor', t => {
    const text = play(t, ['Erste Frage zeigen', 'Richtig 1', 'Frage zeigen', 'Richtig 2', 'Aufhören']);
    assert.match(text, /Carla hört auf .*Ben verteilt 2 Schlücke!/);
});

test('fünf richtige Antworten führen bis zum Ende von Stufe 5', t => {
    const text = play(t, ['Erste Frage zeigen', 'Richtig 1', 'Frage zeigen', 'Richtig 2', 'Weiterspielen', 'Richtig 3',
        'Weiterspielen', 'Richtig 4', 'Weiterspielen', 'Richtig 5']);
    assert.match(text, /Anna verteilt 5 Schlücke!/);
});
