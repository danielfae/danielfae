/* Draws the loader described in page-intro.css.
   Mark elements with data-wire="text|media" and data-wire-label="..." to include them. */
window.PageIntro = (function () {
    const SVG = 'http://www.w3.org/2000/svg';
    const root = document.documentElement;
    const layer = document.querySelector('.intro');
    const SKIP_EVENTS = ['pointerdown', 'keydown', 'wheel', 'touchmove', 'resize'];
    let run = 0;
    let timer = 0;

    function el(name, attrs, parent) {
        const node = document.createElementNS(SVG, name);
        Object.keys(attrs).forEach(function (key) {
            if (key.indexOf('--') === 0) node.style.setProperty(key, attrs[key]);
            else node.setAttribute(key, attrs[key]);
        });
        if (parent) parent.appendChild(node);
        return node;
    }

    function ms(value) {
        return Math.round(value) + 'ms';
    }

    function finish() {
        run += 1;
        clearTimeout(timer);
        SKIP_EVENTS.forEach(function (type) { window.removeEventListener(type, skip); });
        layer.replaceChildren();
        layer.classList.remove('is-live', 'is-leaving');
        root.removeAttribute('data-intro');
    }

    function skip(event) {
        if (event && event.repeat) return;
        clearTimeout(timer);
        run += 1;
        layer.classList.add('is-leaving');
        timer = setTimeout(finish, 200);
    }

    function measure() {
        const wires = [];
        document.querySelectorAll('[data-wire]').forEach(function (node) {
            const box = node.getBoundingClientRect();
            const offscreen = box.bottom < 0 || box.top > innerHeight || box.right < 0 || box.left > innerWidth;
            if (box.width < 8 || box.height < 8 || offscreen) return;
            const pad = node.dataset.wire === 'text' ? 6 : 0;
            wires.push({
                x: box.left - pad, y: box.top, w: box.width + pad * 2, h: box.height,
                kind: node.dataset.wire,
                label: node.dataset.wireLabel || ''
            });
        });
        return wires.sort(function (a, b) { return (a.y + a.x * 0.35) - (b.y + b.x * 0.35); });
    }

    function schedule(wires) {
        let texts = 0;
        let media = 0;
        wires.forEach(function (wire) {
            const isText = wire.kind === 'text';
            wire.draw = isText ? 450 + 45 * texts++ : 700 + 110 * media++;
            wire.open = wire.draw + (isText ? 480 : 800);
            wire.out = wire.open + 500;
        });
        const lastOpen = Math.max.apply(null, wires.map(function (wire) { return wire.open; }).concat(900));
        return { ground: lastOpen + 250, end: lastOpen + 950 };
    }

    function draw() {
        const w = document.documentElement.clientWidth;
        const h = innerHeight;
        const wires = measure();
        const times = schedule(wires);
        const small = w < 768;
        const inset = small ? 16 : 24;
        const gutter = small ? 12 : 16;
        const span = w - inset * 2;
        const count = small ? 4 : 12;
        const colWidth = (span - gutter * (count - 1)) / count;

        const svg = el('svg', { width: w, height: h, viewBox: '0 0 ' + w + ' ' + h });
        const defs = el('defs', {}, svg);
        const pattern = el('pattern', { id: 'introGrid', width: 8, height: 8, patternUnits: 'userSpaceOnUse' }, defs);
        el('path', { d: 'M8 0H0V8', class: 'intro-grid-line' }, pattern);
        const mask = el('mask', { id: 'introHoles', maskUnits: 'userSpaceOnUse', x: 0, y: 0, width: w, height: h }, defs);
        el('rect', { width: w, height: h, fill: '#fff' }, mask);

        const ground = el('g', { class: 'intro-ground', '--out': ms(times.ground) }, el('g', { mask: 'url(#introHoles)' }, svg));
        el('rect', { width: w, height: h, class: 'intro-paper' }, ground);
        el('rect', { width: w, height: h, fill: 'url(#introGrid)' }, ground);
        for (let i = 0; i < count; i++) {
            el('rect', {
                x: inset + i * (colWidth + gutter), y: -1, width: colWidth, height: h + 2,
                class: 'intro-col', '--at': ms(45 * i)
            }, ground);
        }
        el('rect', { x: inset / 2 + 0.5, y: inset / 2 + 0.5, width: w - inset, height: h - inset, class: 'intro-margin' }, ground);

        const labels = document.createDocumentFragment();
        wires.forEach(function (wire) {
            const x2 = wire.x + wire.w;
            const y2 = wire.y + wire.h;
            el('rect', { x: wire.x, y: wire.y, width: wire.w, height: wire.h, class: 'intro-hole', '--at': ms(wire.open) }, mask);

            const group = el('g', { class: 'intro-wire is-' + wire.kind, '--out': ms(wire.out) }, svg);
            el('rect', {
                x: wire.x + 0.5, y: wire.y + 0.5, width: wire.w - 1, height: wire.h - 1,
                pathLength: 1, class: 'intro-draw', '--at': ms(wire.draw)
            }, group);
            if (wire.kind === 'media') {
                el('line', { x1: wire.x, y1: wire.y, x2: x2, y2: y2, pathLength: 1, class: 'intro-draw intro-diagonal', '--at': ms(wire.draw + 180) }, group);
                el('line', { x1: x2, y1: wire.y, x2: wire.x, y2: y2, pathLength: 1, class: 'intro-draw intro-diagonal', '--at': ms(wire.draw + 240) }, group);
            }

            if (!wire.label) return;
            const label = document.createElement('span');
            label.className = 'intro-label is-' + wire.kind;
            label.textContent = wire.kind === 'media'
                ? wire.label + ' ' + Math.round(wire.w) + '×' + Math.round(wire.h)
                : wire.label;
            label.style.left = wire.x + 'px';
            label.style.top = Math.max(15, wire.y) + 'px';
            label.style.setProperty('--at', ms(wire.draw + 80));
            label.style.setProperty('--out', ms(wire.out));
            labels.appendChild(label);
        });

        layer.replaceChildren(svg, labels);
        layer.classList.add('is-live');
        timer = setTimeout(finish, times.end);
    }

    function play() {
        if (!layer || matchMedia('(prefers-reduced-motion: reduce)').matches) {
            root.removeAttribute('data-intro');
            return;
        }
        const id = ++run;
        SKIP_EVENTS.forEach(function (type) { window.addEventListener(type, skip, { passive: true }); });

        // Frames are measured from real elements, so give the fonts a moment to land
        Promise.race([
            document.fonts ? document.fonts.ready : Promise.resolve(),
            new Promise(function (resolve) { setTimeout(resolve, 400); })
        ]).then(function () {
            requestAnimationFrame(function () {
                if (id === run) draw();
            });
        });
    }

    return { play: play };
}());
