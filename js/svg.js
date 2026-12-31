// Zeichnungen für Spiele: Bausteine für SVG und die Figur aus dem Logo

export function createSvg(tag, attributes = {}, ...children) {
    const element = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
    element.append(...children);
    return element;
}

export const createPath = (d, fill, attributes) => createSvg('path', { d, fill, ...attributes });

// Das zwinkernde Glas aus img/logo.svg, hier mit Füßen und dunklem Umriss, damit es auf der hellen Karte zu sehen ist
export function createMascot() {
    const path = (d, attributes) => createSvg('path', { d, fill: 'none', 'stroke-linecap': 'round', ...attributes });
    return createSvg('svg', { viewBox: '126 72 260 400', class: 'mascot', 'aria-hidden': 'true' },
        path('M256 314V400', { stroke: '#343a40', 'stroke-width': 28 }),
        path('M256 396L214 446H186M256 396L298 446H326', { stroke: '#343a40', 'stroke-width': 24, 'stroke-linejoin': 'round' }),
        path('M146 92H366V206a110 110 0 0 1-220 0Z', { fill: '#f8f9fa', stroke: '#343a40', 'stroke-width': 14 }),
        path('M164 150H348V206a92 92 0 0 1-184 0Z', { fill: '#8FBC8F' }),
        createSvg('circle', { cx: 216, cy: 200, r: 15, fill: '#212529' }),
        path('M280 204q16-18 32 0', { stroke: '#212529', 'stroke-width': 13 }),
        path('M216 238q40 40 80 0', { stroke: '#212529', 'stroke-width': 15 }));
}
