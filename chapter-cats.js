const interactive = 'a, button, input, select, textarea, summary, label, canvas, [contenteditable], .project-card, .projects-track';

export function initChapterCats(chapters, reducedMotion) {
    const cats = new Map();
    let active;
    let frame;
    let returnTimer;
    let nextTarget;
    let position;
    let facing = -1;

    function homeFor({ origin, area }) {
        const home = origin.getBoundingClientRect();
        const bounds = area.getBoundingClientRect();
        return { x: home.left - bounds.left + home.width / 2, y: home.top - bounds.top + home.height * .86 };
    }

    // The Home cat is big while it sits in its home and shrinks as it walks away.
    function sizeFor(cat, point) {
        if (!cat.home) return 1;
        const homeSize = cat.origin.offsetWidth / cat.element.offsetWidth;
        const home = clampPoint(cat, homeFor(cat));
        const t = Math.min(1, Math.hypot(point.x - home.x, point.y - home.y) / 150);
        return homeSize + (1 - homeSize) * t * t * (3 - 2 * t);
    }

    function draw(cat, point, pose = 'idle', lift = 0, lean = 0) {
        const size = sizeFor(cat, point);
        cat.sprite.dataset.pose = pose;
        cat.element.dataset.positioned = '';
        cat.element.style.transform = `translate3d(${point.x}px, ${point.y}px, 0)`;
        cat.element.style.setProperty('--cat-direction', facing);
        cat.element.style.setProperty('--cat-size', size);
        cat.element.style.setProperty('--cat-lift', `${-lift}px`);
        cat.element.style.setProperty('--cat-lean', `${lean * facing}deg`);
        cat.element.style.setProperty('--cat-shadow-size', Math.max(.45, 1 - lift / 170) * size);
    }

    function clampPoint(cat, point) {
        const size = cat.element.offsetWidth;
        return {
            x: Math.max(size / 2 + 5, Math.min(cat.area.clientWidth - size / 2 - 5, point.x)),
            y: Math.max(size * .81, Math.min(cat.area.clientHeight - 12, point.y)),
        };
    }

    function showAtHome(cat) {
        facing = 1;
        position = clampPoint(cat, homeFor(cat));
        draw(cat, position);
    }

    function settleAt(cat, point) {
        position = point;
        nextTarget = undefined;
        const home = clampPoint(cat, homeFor(cat));
        const nearHome = Math.hypot(position.x - home.x, position.y - home.y) <= 12;
        if (cat.following) return;
        if (nearHome) cat.area.classList.remove('is-chasing');
        else if (reducedMotion.matches && cat.home) {
            showAtHome(cat);
            cat.area.classList.remove('is-chasing');
        } else if (!reducedMotion.matches) {
            returnTimer = setTimeout(() => goTo(cat, homeFor(cat)), cat.home ? 900 : 4200);
        }
    }

    function beginHop(cat) {
        const target = clampPoint(cat, nextTarget);
        const start = position;
        const dx = target.x - start.x;
        const dy = target.y - start.y;
        const distance = Math.hypot(dx, dy);
        if (Math.abs(dx) > 9) facing = Math.sign(dx);
        if (reducedMotion.matches) {
            draw(cat, target);
            settleAt(cat, target);
            return;
        }

        const fraction = Math.min(1, Math.max(150, cat.element.offsetWidth * 2.15) / Math.max(distance, 1));
        const end = { x: start.x + dx * fraction, y: start.y + dy * fraction };
        const arc = Math.min(63, 24 + distance * .12, Math.max(13, (start.y + end.y) / 2 - cat.element.offsetWidth * .56));
        const duration = fraction < 1 ? 439 : 505;
        const started = performance.now();

        function step(now) {
            const t = Math.min(1, (now - started) / duration);
            if (t < .19) {
                draw(cat, start, 'crouch');
            } else if (t < .87) {
                const flight = (t - .19) / .68;
                const point = { x: start.x + (end.x - start.x) * flight, y: start.y + (end.y - start.y) * flight };
                draw(cat, point, flight < .76 ? 'leap' : 'land', 4 * arc * flight * (1 - flight), 15 * (flight - .5));
            } else {
                draw(cat, end, t < .96 ? 'crouch' : 'idle');
            }

            if (t < 1) {
                frame = requestAnimationFrame(step);
                return;
            }

            position = end;
            frame = undefined;
            const remaining = clampPoint(cat, nextTarget);
            if (Math.hypot(remaining.x - end.x, remaining.y - end.y) > 7) beginHop(cat);
            else settleAt(cat, end);
        }

        frame = requestAnimationFrame(step);
    }

    function goTo(cat, point) {
        clearTimeout(returnTimer);
        nextTarget = point;
        if (frame === undefined) beginHop(cat);
    }

    for (const chapter of chapters) {
        const origin = chapter.querySelector('.cat-origin, .cat-trigger');
        if (!origin) continue;
        const area = chapter.querySelector('.chapter-inner');
        const element = chapter.querySelector('.chapter-mascot');
        const cat = { origin, area, element, sprite: element.querySelector('.avatar-cat'), home: chapter.id === 'home', following: false };
        cats.set(chapter, cat);

        if (cat.home) continue;
        origin.addEventListener('click', () => {
            if (cat !== active) return;
            const home = homeFor(cat);
            const nearHome = Math.hypot(home.x - position.x, home.y - position.y) < 15;
            if (nearHome) {
                const direction = home.x > area.clientWidth / 2 ? -1 : 1;
                goTo(cat, { x: home.x + direction * Math.min(142, area.clientWidth * .25), y: home.y + 42 });
            } else goTo(cat, home);
        });

        chapter.addEventListener('click', event => {
            if (cat !== active || event.target.closest(interactive) || getSelection()?.toString()) return;
            const bounds = area.getBoundingClientRect();
            goTo(cat, { x: event.clientX - bounds.left, y: event.clientY - bounds.top });
        });

        new ResizeObserver(() => {
            if (frame !== undefined) return;
            if (active === cat) showAtHome(cat);
            else {
                const savedFacing = facing;
                facing = 1;
                draw(cat, clampPoint(cat, homeFor(cat)));
                facing = savedFacing;
            }
        }).observe(area);
    }

    reducedMotion.addEventListener('change', () => {
        if (!active || !reducedMotion.matches) return;
        clearTimeout(returnTimer);
        if (!nextTarget) return;
        cancelAnimationFrame(frame);
        frame = undefined;
        goTo(active, nextTarget);
    });

    return {
        follow(chapter, point) {
            const cat = cats.get(chapter);
            if (cat !== active || !cat.home) return;
            if (!cat.area.classList.contains('is-chasing')) showAtHome(cat);
            cat.area.classList.add('is-chasing');
            cat.following = true;
            goTo(cat, point);
        },
        release(chapter) {
            const cat = cats.get(chapter);
            if (cat !== active || !cat.following) return;
            cat.following = false;
            if (frame === undefined) settleAt(cat, position);
        },
        activate(chapter) {
            const next = cats.get(chapter);
            if (next === active) return;
            clearTimeout(returnTimer);
            cancelAnimationFrame(frame);
            frame = undefined;
            nextTarget = undefined;
            if (active) {
                active.following = false;
                active.area.classList.remove('is-chasing');
                showAtHome(active);
            }
            active = next;
            if (active) showAtHome(active);
        },
    };
}
