import '@fontsource-variable/bricolage-grotesque/wght.css';
import '@fontsource-variable/dm-sans';
import '@fontsource/ibm-plex-mono/latin-400.css';
import '@fontsource/ibm-plex-mono/latin-500.css';
import { animate, scroll } from 'motion';

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const deck = document.querySelector('#chapters');
const chapters = Array.from(deck.querySelectorAll('.chapter'));
const chapterLinks = Array.from(document.querySelectorAll('a[href^="#"]'));
const chapterButtons = document.querySelectorAll('[data-chapter-step]');
const prompt = document.querySelector('.chapter-prompt');
const chapterCount = document.querySelector('#chapter-count');
const projectTrack = document.querySelector('.projects-track');
const dialog = document.querySelector('#message-modal');
const catTrigger = document.querySelector('.cat-trigger');
const heroCat = document.querySelector('#hero-cat');
const landingCat = document.querySelector('#landing-cat');
const traveller = document.querySelector('#cat-traveller');
const heroStage = document.querySelector('.hero-stage');
const scene = document.querySelector('.stage-scene');
const cursor = document.querySelector('#custom-cursor');
const rippleLayer = document.querySelector('#ripple-container');

let currentChapter = -1;
let requestedChapter = null;
let pendingFocus = false;
let settleTimer;
const hasScrollEnd = 'onscrollend' in deck;
let treeRequested = false;

function findChapter(hash) {
    const index = chapters.findIndex(chapter => `#${chapter.id}` === hash);
    return index === -1 ? 0 : index;
}

function loadTree() {
    if (treeRequested) return;
    treeRequested = true;
    import('./skill-tree.js')
        .then(({ initSkillTree }) => initSkillTree(document.querySelector('#tree-container'), reducedMotion))
        .catch(() => {
            document.querySelector('.tree-panel').hidden = true;
            document.querySelector('.skills-layout').classList.add('tree-unavailable');
        });
}

function setCurrentChapter(index) {
    if (index === currentChapter) return;
    currentChapter = index;
    const chapter = chapters[index];
    const next = chapters[index + 1] ?? chapters[0];
    prompt.href = `#${next.id}`;
    prompt.querySelector('.prompt-text').textContent = index === chapters.length - 1 ? 'BACK TO HOME' : 'NEXT CHAPTER';
    prompt.setAttribute('aria-label', index === chapters.length - 1 ? 'Back to home' : `Next chapter, ${next.querySelector('h2').textContent}`);
    chapterCount.textContent = `${String(index + 1).padStart(2, '0')} / ${String(chapters.length).padStart(2, '0')}`;

    for (const link of chapterLinks) {
        if (link.matches('.nav-links a, .chapter-dots a, .header-contact') && link.hash === `#${chapter.id}`) {
            link.setAttribute('aria-current', 'page');
        } else {
            link.removeAttribute('aria-current');
        }
    }
    for (const button of chapterButtons) {
        const step = Number(button.dataset.chapterStep);
        button.disabled = !chapters[index + step];
    }

    if (chapter.id === 'skills') loadTree();
    if (!reducedMotion.matches && index !== 0 && !chapter.dataset.revealed) {
        chapter.dataset.revealed = 'true';
        animate(chapter.querySelectorAll('[data-reveal]'), { opacity: [.64, 1], y: [12, 0] }, { duration: .43, ease: 'easeOut' });
    }
}

function updateLocation(index, mode) {
    const hash = `#${chapters[index].id}`;
    if (location.hash === hash || (index === 0 && !location.hash)) return;
    if (mode === 'push') history.pushState(null, '', hash);
    else history.replaceState(null, '', hash);
}

function settleChapter() {
    clearTimeout(settleTimer);
    const index = Math.round(deck.scrollLeft / deck.clientWidth);
    if (!chapters[index]) return;
    setCurrentChapter(index);
    const focusHeading = pendingFocus || chapters.some((chapter, chapterIndex) =>
        chapterIndex !== index && chapter.contains(document.activeElement));
    chapters.forEach((chapter, chapterIndex) => { chapter.inert = chapterIndex !== index; });
    if (focusHeading) chapters[index].querySelector('h1, h2').focus({ preventScroll: true });
    pendingFocus = false;
    requestedChapter = null;
    updateLocation(index, 'replace');
}

function goToChapter(index, { focus = false, historyMode = 'push', immediate = false } = {}) {
    if (!chapters[index]) return;
    pendingFocus = focus;
    requestedChapter = index;
    if (historyMode === 'push') updateLocation(index, 'push');
    const left = index * deck.clientWidth;
    const jump = immediate || reducedMotion.matches || Math.abs(deck.scrollLeft - left) < 2;
    deck.scrollTo({ left, behavior: jump ? 'instant' : 'smooth' });
    if (jump) settleChapter();
}

for (const link of chapterLinks) {
    link.addEventListener('click', event => {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        goToChapter(findChapter(link.hash), { focus: Boolean(link.closest('.chapter')) });
    });
}

for (const button of chapterButtons) {
    button.addEventListener('click', () => {
        goToChapter((requestedChapter ?? currentChapter) + Number(button.dataset.chapterStep));
    });
}

deck.addEventListener('scroll', () => {
    const index = Math.round(deck.scrollLeft / deck.clientWidth);
    if (chapters[index] && (requestedChapter === null || index === requestedChapter)) {
        setCurrentChapter(index);
    }
    if (!hasScrollEnd) {
        clearTimeout(settleTimer);
        settleTimer = setTimeout(settleChapter, 175);
    }
}, { passive: true });
deck.addEventListener('scrollend', settleChapter);

function restoreChapter() {
    goToChapter(findChapter(location.hash), { historyMode: 'restore', immediate: true });
}
window.addEventListener('hashchange', restoreChapter);
window.addEventListener('popstate', restoreChapter);
restoreChapter();

window.addEventListener('keydown', event => {
    if (dialog.open || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (event.target instanceof Element && event.target.closest('input, textarea, select, .projects-track')) return;
    const direction = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (!direction) return;
    event.preventDefault();
    goToChapter((requestedChapter ?? currentChapter) + direction);
});

let lastWheel = 0;
let wheelTotal = 0;
let chapterChanged = false;
deck.addEventListener('wheel', event => {
    if (event.ctrlKey || Math.abs(event.deltaX) >= Math.abs(event.deltaY)) return;
    const chapter = chapters[currentChapter];
    if (!chapter) return;

    const now = performance.now();
    if (now - lastWheel > 200) {
        wheelTotal = 0;
        chapterChanged = false;
    }
    lastWheel = now;
    const direction = Math.sign(event.deltaY);
    const canReadMore = direction > 0
        ? chapter.scrollTop < chapter.scrollHeight - chapter.clientHeight - 2
        : chapter.scrollTop > 2;
    if ((canReadMore && !chapterChanged) || !chapters[currentChapter + direction]) return;

    event.preventDefault();
    if (chapterChanged || requestedChapter !== null) return;
    wheelTotal += event.deltaY * (event.deltaMode === 1 ? 16 : 1);
    if (Math.abs(wheelTotal) >= 35) {
        chapterChanged = true;
        goToChapter(currentChapter + direction);
    }
}, { passive: false });

const stagePointer = { x: 0, y: 0 };
let stageScrollX = 0;
let flightFrame;

function paintStage() {
    scene.style.transform = `translate3d(${stagePointer.x + stageScrollX}px, ${stagePointer.y}px, 0)`;
    catTrigger.style.transform = `translate3d(${stagePointer.x * .55}px, ${stagePointer.y * .55}px, 0)`;
}

function resetFlight() {
    traveller.style.display = 'none';
    heroCat.style.visibility = '';
    landingCat.style.visibility = '';
}

function drawFlight() {
    flightFrame = undefined;
    const progress = deck.scrollLeft / deck.clientWidth;
    if (reducedMotion.matches) {
        resetFlight();
        return;
    }

    stageScrollX = Math.min(progress, 1) * 82;
    paintStage();

    if (progress <= .018 || progress >= .98) {
        resetFlight();
        return;
    }

    const t = (progress - .018) / .962;
    const takeoff = heroCat.getBoundingClientRect();
    const landing = landingCat.getBoundingClientRect();
    const xStart = takeoff.left + deck.scrollLeft;
    const xEnd = landing.left + deck.scrollLeft - deck.clientWidth;
    const lift = Math.sin(Math.PI * t);
    const arc = Math.min(155, deck.clientHeight * .29);
    const x = xStart + (xEnd - xStart) * t;
    const y = takeoff.top + (landing.top - takeoff.top) * t - lift * arc;
    const size = heroCat.offsetWidth + (landingCat.offsetWidth - heroCat.offsetWidth) * t;

    heroCat.style.visibility = 'hidden';
    landingCat.style.visibility = 'hidden';
    traveller.style.display = 'block';
    traveller.style.width = `${size}px`;
    traveller.style.transform = `translate3d(${x}px, ${y}px, 0) rotate(${-lift * 23}deg)`;
}

function requestFlight() {
    if (flightFrame === undefined) flightFrame = requestAnimationFrame(drawFlight);
}

deck.addEventListener('scroll', requestFlight, { passive: true });
scroll(requestFlight, { container: deck, axis: 'x' });
reducedMotion.addEventListener('change', () => {
    stagePointer.x = 0;
    stagePointer.y = 0;
    stageScrollX = 0;
    paintStage();
    requestFlight();
});

let hop;
catTrigger.addEventListener('click', () => {
    hop?.stop();
    if (reducedMotion.matches) {
        hop = animate(heroCat, { opacity: [1, .55, 1] }, { duration: .45 });
        return;
    }
    hop = animate(heroCat, {
        y: [0, 6, -73, -49, 0],
        rotate: [0, 3, -13, 8, 0],
        scaleY: [1, .94, 1.05, 1.02, 1]
    }, { duration: .68, times: [0, .14, .47, .65, 1], ease: 'easeInOut' });
});

heroStage.addEventListener('pointermove', event => {
    if (reducedMotion.matches || event.pointerType !== 'mouse') return;
    const rect = heroStage.getBoundingClientRect();
    stagePointer.x = ((event.clientX - rect.left) / rect.width - .5) * 32;
    stagePointer.y = ((event.clientY - rect.top) / rect.height - .5) * 26;
    paintStage();
});
heroStage.addEventListener('pointerleave', () => {
    stagePointer.x = 0;
    stagePointer.y = 0;
    paintStage();
});
if (!reducedMotion.matches) {
    animate('.hero-content', { opacity: [.5, 1], y: [12, 0] }, { duration: .55, ease: 'easeOut' });
    animate('.hero-art', { opacity: [.38, 1] }, { duration: .64, ease: 'easeOut' });
}

const projectCards = Array.from(projectTrack.querySelectorAll('.project-card'));
const projectButtons = document.querySelectorAll('[data-project-step]');
function projectPosition(card) {
    return card.offsetLeft - projectCards[0].offsetLeft;
}
function moveProjects(direction) {
    const interval = projectPosition(projectCards[1]);
    projectTrack.scrollTo({
        left: (Math.round(projectTrack.scrollLeft / interval) + direction) * interval,
        behavior: reducedMotion.matches ? 'instant' : 'smooth',
    });
}
function syncProjectButtons() {
    const end = projectTrack.scrollWidth - projectTrack.clientWidth;
    projectButtons[0].disabled = projectTrack.scrollLeft < 2;
    projectButtons[1].disabled = projectTrack.scrollLeft >= end - 2;
}
projectButtons.forEach(button => button.addEventListener('click', () => moveProjects(Number(button.dataset.projectStep))));
projectTrack.addEventListener('scroll', syncProjectButtons, { passive: true });
new ResizeObserver(syncProjectButtons).observe(projectTrack);
projectTrack.addEventListener('keydown', event => {
    const direction = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (!direction) return;
    event.preventDefault();
    moveProjects(direction);
});

let drag = null;
let suppressProjectClick = false;
projectTrack.addEventListener('pointerdown', event => {
    if (event.pointerType !== 'mouse' || event.button !== 0 || event.target.closest('a')) return;
    drag = { pointer: event.pointerId, x: event.clientX, left: projectTrack.scrollLeft };
});
projectTrack.addEventListener('pointermove', event => {
    if (!drag || drag.pointer !== event.pointerId) return;
    const distance = drag.x - event.clientX;
    if (!projectTrack.classList.contains('dragging') && Math.abs(distance) < 7) return;
    projectTrack.setPointerCapture(event.pointerId);
    projectTrack.classList.add('dragging');
    projectTrack.scrollLeft = drag.left + distance;
});
function finishDrag() {
    if (projectTrack.classList.contains('dragging')) {
        projectTrack.classList.remove('dragging');
        moveProjects(0);
        suppressProjectClick = true;
        setTimeout(() => { suppressProjectClick = false; }, 0);
    }
    drag = null;
}
projectTrack.addEventListener('pointerleave', () => {
    if (!projectTrack.classList.contains('dragging')) drag = null;
});
projectTrack.addEventListener('pointerup', finishDrag);
projectTrack.addEventListener('pointercancel', finishDrag);
projectTrack.addEventListener('click', event => {
    if (suppressProjectClick || event.target.closest('a')) return;
    const card = event.target.closest('.project-card');
    if (card) projectTrack.scrollTo({ left: projectPosition(card), behavior: reducedMotion.matches ? 'instant' : 'smooth' });
});

let pointerFrame;
let pointerEvent;
document.addEventListener('pointermove', event => {
    if (event.pointerType !== 'mouse') return;
    pointerEvent = event;
    if (pointerFrame !== undefined) return;
    pointerFrame = requestAnimationFrame(() => {
        pointerFrame = undefined;
        const { clientX, clientY, target } = pointerEvent;
        if (reducedMotion.matches) return;
        const root = document.documentElement.style;
        root.setProperty('--cursor-x', `${clientX / window.innerWidth * 100}%`);
        root.setProperty('--cursor-y', `${clientY / window.innerHeight * 100}%`);
        cursor.style.left = `${clientX}px`;
        cursor.style.top = `${clientY}px`;
        cursor.style.setProperty('--cursor-size', target.closest('a, button, summary, .project-card') ? '1.5' : '1');
        cursor.classList.add('visible');
    });
}, { passive: true });
document.documentElement.addEventListener('pointerleave', () => cursor.classList.remove('visible'));

const bubbleContainer = document.querySelector('#bubble-container');
for (let i = 0; i < 18; i++) {
    const bubble = document.createElement('span');
    bubble.className = 'bubble';
    bubble.style.setProperty('--size', `${2 + Math.random() * 4}px`);
    bubble.style.setProperty('--left', `${Math.random() * 100}%`);
    bubble.style.setProperty('--duration', `${10 + Math.random() * 14}s`);
    bubble.style.setProperty('--delay', `-${Math.random() * 22}s`);
    bubbleContainer.append(bubble);
}

document.addEventListener('click', event => {
    if (event.detail === 0 || reducedMotion.matches) return;
    const ripple = document.createElement('span');
    ripple.className = 'ripple';
    ripple.style.left = `${event.clientX}px`;
    ripple.style.top = `${event.clientY}px`;
    const layer = dialog.open ? dialog : rippleLayer;
    layer.append(ripple);
    ripple.addEventListener('animationend', () => ripple.remove(), { once: true });
    setTimeout(() => ripple.remove(), 900);
});

document.querySelector('#open-message-modal').addEventListener('click', () => dialog.showModal());
document.querySelector('#close-modal').addEventListener('click', () => dialog.close());
dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const rect = dialog.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) {
        dialog.close();
    }
});

document.querySelector('#contact-form').addEventListener('submit', event => {
    event.preventDefault();
    const { name, email, subject, message } = Object.fromEntries(new FormData(event.currentTarget));
    const body = encodeURIComponent(`${message}\r\n\r\nFrom: ${name} <${email}>`);
    location.href = `mailto:hibanizar51@gmail.com?subject=${encodeURIComponent(subject)}&body=${body}`;
});
