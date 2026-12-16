import '@fontsource-variable/bricolage-grotesque/wght.css';
import '@fontsource-variable/dm-sans';
import '@fontsource/ibm-plex-mono/latin-400.css';
import '@fontsource/ibm-plex-mono/latin-500.css';
import { animate, scroll } from 'motion';
import { initChapterCats } from './chapter-cats.js';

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
const travellerSprite = traveller.querySelector('.avatar-cat');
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
const chapterCats = initChapterCats(chapters, reducedMotion);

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
    chapterCats.activate(chapters[index]);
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

// Where the cat sits in each chapter; during a chapter change it leaps from one perch to the next.
const perches = chapters.map(chapter => {
    if (chapter.id === 'home') return heroCat;
    if (chapter.id === 'about') return landingCat;
    return chapter.querySelector('.chapter-mascot .avatar-cat');
});
let hiddenPerches = [];
let delivering = false;
let lastProgress = 0;
let flightFacing = 1;

function resetFlight() {
    traveller.style.display = 'none';
    hiddenPerches.forEach(perch => { perch.style.visibility = ''; });
    hiddenPerches = [];
}

function drawFlight() {
    flightFrame = undefined;
    if (delivering) return;
    const width = deck.clientWidth;
    const progress = deck.scrollLeft / width;
    if (progress !== lastProgress) flightFacing = progress > lastProgress ? 1 : -1;
    lastProgress = progress;
    if (reducedMotion.matches) {
        resetFlight();
        return;
    }

    stageScrollX = Math.min(progress, 1) * 82;
    paintStage();

    const from = Math.floor(progress);
    const travelled = progress - from;
    const takeoffPerch = perches[from];
    const landingPerch = perches[from + 1];
    if (!takeoffPerch || !landingPerch || travelled <= .018 || travelled >= .98) {
        resetFlight();
        return;
    }

    const t = (travelled - .018) / .962;
    const takeoff = takeoffPerch.getBoundingClientRect();
    const landing = landingPerch.getBoundingClientRect();
    // Positions each perch has when its own chapter is on screen.
    const xStart = takeoff.left + travelled * width;
    const xEnd = landing.left + (travelled - 1) * width;
    const lift = Math.sin(Math.PI * t);
    const deckTop = deck.getBoundingClientRect().top;
    const arc = Math.min(155, deck.clientHeight * .29, Math.max(24, Math.min(takeoff.top, landing.top) - deckTop - 8));
    const x = xStart + (xEnd - xStart) * t;
    const y = takeoff.top + (landing.top - takeoff.top) * t - lift * arc;
    const size = takeoff.width + (landing.width - takeoff.width) * t;

    if (hiddenPerches[0] !== takeoffPerch || hiddenPerches[1] !== landingPerch) {
        resetFlight();
        hiddenPerches = [takeoffPerch, landingPerch];
        hiddenPerches.forEach(perch => { perch.style.visibility = 'hidden'; });
    }
    const pose = flightFacing > 0 ? (t < .08 ? 'crouch' : t > .86 ? 'land' : 'leap') : (t > .92 ? 'crouch' : t < .14 ? 'land' : 'leap');
    travellerSprite.dataset.pose = pose;
    travellerSprite.style.transform = `scaleX(${flightFacing})`;
    traveller.style.display = 'block';
    traveller.style.width = `${size}px`;
    traveller.style.transform = `translate3d(${x}px, ${y}px, 0) rotate(${-lift * 23 * flightFacing}deg)`;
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

let heroHop;
let poseTimers = [];
function hopHeroCat(distance = 0) {
    heroHop?.stop();
    poseTimers.forEach(timer => clearTimeout(timer));
    poseTimers = [];
    heroCat.dataset.pose = 'idle';
    if (reducedMotion.matches) {
        heroHop = animate(heroCat, { opacity: [1, .55, 1] }, { duration: .45 });
        return;
    }

    heroCat.dataset.pose = 'crouch';
    poseTimers = [[95, 'leap'], [480, 'land'], [625, 'idle']].map(([delay, pose]) =>
        setTimeout(() => { heroCat.dataset.pose = pose; }, delay));
    heroHop = animate(heroCat, {
        x: [0, 0, distance, distance * .7, 0],
        y: [0, 4, -83, -48, 0],
        rotate: [0, 3, -13, 8, 0],
        scaleY: [1, .98, 1.01, 1, 1]
    }, { duration: .68, times: [0, .14, .47, .65, 1], ease: 'easeInOut' });
}
catTrigger.addEventListener('click', () => hopHeroCat());

const fishToy = document.querySelector('.fish-toy');
const homeChapter = document.querySelector('#home');
const homeLayout = homeChapter.querySelector('.home-layout');
const fishDock = homeLayout.querySelector('.fish-dock');
let dockPosition;

function placeFishDock() {
    const bounds = homeLayout.getBoundingClientRect();
    const dock = fishDock.getBoundingClientRect();
    dockPosition = { x: dock.left - bounds.left, y: dock.top - bounds.top };
    homeLayout.style.setProperty('--fish-home-x', `${dockPosition.x}px`);
    homeLayout.style.setProperty('--fish-home-y', `${dockPosition.y}px`);
    homeLayout.dataset.fishReady = '';
}

const dockObserver = new ResizeObserver(placeFishDock);
dockObserver.observe(homeLayout);
dockObserver.observe(heroStage);
placeFishDock();
let toyPosition = null;
let toyPointer = null;
let swingTimer;
const toyLine = homeLayout.querySelector('.toy-line');
const toyCords = toyLine.querySelectorAll('path');
const toyPeg = toyLine.querySelector('.toy-peg');

function lookAtStagePoint(x, y) {
    if (reducedMotion.matches) return;
    const relativeX = x / heroStage.clientWidth - .5;
    const relativeY = y / heroStage.clientHeight - .5;
    stagePointer.x = relativeX * 32;
    stagePointer.y = relativeY * 26;
    heroStage.style.setProperty('--cat-look-y', `${relativeX * 30}deg`);
    heroStage.style.setProperty('--cat-look-z', `${relativeX * 12 + relativeY * 5}deg`);
    paintStage();
}

function resetGaze() {
    stagePointer.x = 0;
    stagePointer.y = 0;
    heroStage.style.removeProperty('--cat-look-y');
    heroStage.style.removeProperty('--cat-look-z');
    paintStage();
}

function moveToy(x, y) {
    const width = homeLayout.clientWidth;
    const height = homeLayout.clientHeight;
    const inset = 19;
    x = Math.min(width - inset, Math.max(inset, x));
    y = Math.min(height - inset, Math.max(inset, y));

    const previous = toyPosition;
    toyPosition = { x, y };
    fishToy.setAttribute('aria-pressed', 'true');
    homeLayout.classList.add('toy-out');
    homeLayout.style.setProperty('--toy-x', `${x}px`);
    homeLayout.style.setProperty('--toy-y', `${y}px`);
    drawCord(x, y);
    if (previous) swingFish(x - previous.x);
    chapterCats.follow(homeChapter, { x, y: y + 30 });
}

// The cord hangs from the dock peg to the ring on the fish's back, sagging when slack.
function drawCord(x, y) {
    const end = { x, y: y - fishToy.offsetHeight * .39 };
    const length = Math.hypot(end.x - dockPosition.x, end.y - dockPosition.y);
    const slack = Math.max(4, 40 - length * .1);
    const control = { x: (dockPosition.x + end.x) / 2, y: (dockPosition.y + end.y) / 2 + slack * 2 };
    const path = `M${dockPosition.x} ${dockPosition.y} Q${control.x} ${control.y} ${end.x} ${end.y}`;
    toyCords.forEach(cord => cord.setAttribute('d', path));
    toyPeg.setAttribute('cx', dockPosition.x);
    toyPeg.setAttribute('cy', dockPosition.y);
}

// The fish faces where it is pulled and swings back like it hangs from the cord.
function swingFish(dx) {
    if (reducedMotion.matches) return;
    if (Math.abs(dx) > .5) fishToy.style.setProperty('--fish-flip', dx > 0 ? 1 : -1);
    fishToy.style.setProperty('--fish-tilt', `${Math.max(-26, Math.min(26, dx * 1.8))}deg`);
    clearTimeout(swingTimer);
    swingTimer = setTimeout(() => fishToy.style.setProperty('--fish-tilt', '0deg'), 90);
}

function dockToy() {
    if (!toyPosition) return;
    chapterCats.release(homeChapter);
    toyPosition = null;
    toyPointer = null;
    clearTimeout(swingTimer);
    fishToy.setAttribute('aria-pressed', 'false');
    homeLayout.classList.remove('toy-out');
    homeLayout.style.removeProperty('--toy-x');
    homeLayout.style.removeProperty('--toy-y');
    fishToy.style.removeProperty('--fish-flip');
    fishToy.style.removeProperty('--fish-tilt');
    resetGaze();
}

function moveToyToPointer(event) {
    const bounds = homeLayout.getBoundingClientRect();
    moveToy(event.clientX - bounds.left, event.clientY - bounds.top);
}

fishToy.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0) return;
    toyPointer = event.pointerId;
    fishToy.setPointerCapture(event.pointerId);
    moveToyToPointer(event);
});
fishToy.addEventListener('pointermove', event => {
    if (event.pointerId === toyPointer) moveToyToPointer(event);
});
fishToy.addEventListener('pointerup', event => {
    if (event.pointerId === toyPointer) dockToy();
});
fishToy.addEventListener('lostpointercapture', event => {
    if (event.pointerId === toyPointer) dockToy();
});
fishToy.addEventListener('click', event => {
    if (event.detail !== 0) return;
    if (toyPosition) dockToy();
    else moveToy(dockPosition.x - 36, dockPosition.y - 55);
});
fishToy.addEventListener('keydown', event => {
    if (!toyPosition || toyPointer !== null) return;
    if (event.key === 'Escape') {
        dockToy();
        return;
    }
    const directions = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    const direction = directions[event.key];
    if (!direction) return;
    event.preventDefault();
    event.stopPropagation();
    moveToy(toyPosition.x + direction[0] * 19, toyPosition.y + direction[1] * 19);
});
fishToy.addEventListener('blur', () => {
    if (toyPointer === null) dockToy();
});

heroStage.addEventListener('pointermove', event => {
    if (toyPosition || event.pointerType !== 'mouse') return;
    const rect = heroStage.getBoundingClientRect();
    lookAtStagePoint(event.clientX - rect.left, event.clientY - rect.top);
});
heroStage.addEventListener('pointerleave', () => {
    if (!toyPosition) resetGaze();
});

const heroCta = document.querySelector('.hero-cta');
heroCta.addEventListener('pointermove', event => {
    if (reducedMotion.matches || event.pointerType !== 'mouse') return;
    const rect = heroCta.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width;
    const y = (event.clientY - rect.top) / rect.height;
    heroCta.style.setProperty('--cta-x', `${(x - .5) * 13}px`);
    heroCta.style.setProperty('--cta-y', `${(y - .5) * 9}px`);
    heroCta.style.setProperty('--cta-light', `${x * 100}%`);
});
heroCta.addEventListener('pointerleave', () => {
    for (const property of ['--cta-x', '--cta-y', '--cta-light']) heroCta.style.removeProperty(property);
});
if (!reducedMotion.matches) {
    animate('.hero-content', { opacity: [.5, 1], y: [12, 0] }, { duration: .55, ease: 'easeOut' });
    animate('.hero-art', { opacity: [.38, 1] }, { duration: .64, ease: 'easeOut' });
}

// Projects carousel: one card in front, its neighbours tucked behind, auto-advancing.
const projectCards = Array.from(projectTrack.querySelectorAll('.project-card'));
const projectsChapter = document.querySelector('#projects');
const projectDots = document.querySelector('.carousel-dots');
const projectStatus = document.querySelector('#project-status');
let activeProject = 0;
let carouselPaused = false;
let swipe = null;
let suppressProjectClick = false;

const dotButtons = projectCards.map((card, index) => {
    const dot = document.createElement('button');
    dot.type = 'button';
    dot.setAttribute('aria-label', `Show ${card.querySelector('h3').textContent}`);
    dot.addEventListener('click', () => showProject(index, true));
    projectDots.append(dot);
    return dot;
});

function showProject(index, announce = false) {
    const count = projectCards.length;
    activeProject = (index + count) % count;
    projectCards.forEach((card, cardIndex) => {
        const offset = ((cardIndex - activeProject + count + 2) % count) - 2;
        const active = offset === 0;
        card.dataset.offset = offset;
        card.setAttribute('aria-hidden', String(!active));
        card.querySelectorAll('a').forEach(link => { link.tabIndex = active ? 0 : -1; });
    });
    dotButtons.forEach((dot, dotIndex) => {
        if (dotIndex === activeProject) dot.setAttribute('aria-current', 'true');
        else dot.removeAttribute('aria-current');
    });
    if (announce) {
        projectStatus.textContent = `Project ${activeProject + 1} of ${count}: ${projectCards[activeProject].querySelector('h3').textContent}`;
    }
}

document.querySelectorAll('[data-project-step]').forEach(button => {
    button.addEventListener('click', () => showProject(activeProject + Number(button.dataset.projectStep), true));
});
projectTrack.addEventListener('keydown', event => {
    const direction = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (!direction) return;
    event.preventDefault();
    showProject(activeProject + direction, true);
});
projectTrack.addEventListener('click', event => {
    const card = event.target.closest('.project-card');
    if (!card) return;
    const offset = Number(card.dataset.offset);
    if (suppressProjectClick || offset !== 0) {
        event.preventDefault();
        if (!suppressProjectClick) showProject(activeProject + offset, true);
    }
});

projectTrack.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0) return;
    swipe = { pointer: event.pointerId, x: event.clientX };
});
projectTrack.addEventListener('pointerup', event => {
    if (!swipe || swipe.pointer !== event.pointerId) return;
    const distance = event.clientX - swipe.x;
    swipe = null;
    if (Math.abs(distance) < 40) return;
    showProject(activeProject - Math.sign(distance), true);
    suppressProjectClick = true;
    setTimeout(() => { suppressProjectClick = false; }, 0);
});
projectTrack.addEventListener('pointercancel', () => { swipe = null; });

const pauseCarousel = paused => () => { carouselPaused = paused; };
projectTrack.addEventListener('pointerenter', pauseCarousel(true));
projectTrack.addEventListener('pointerleave', pauseCarousel(false));
projectTrack.addEventListener('focusin', pauseCarousel(true));
projectTrack.addEventListener('focusout', pauseCarousel(false));
setInterval(() => {
    if (carouselPaused || reducedMotion.matches || document.hidden || projectsChapter.inert) return;
    if (chapters[currentChapter] !== projectsChapter) return;
    showProject(activeProject + 1);
}, 4200);
showProject(0);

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

// Sending a message: the Contact cat picks up the letter and slowly hops off screen with it.
const contactCat = document.querySelector('#contact .chapter-mascot .avatar-cat');
const catMail = document.createElement('span');
catMail.className = 'cat-mail';
catMail.innerHTML = '<svg viewBox="0 0 40 28"><rect x="1" y="1" width="38" height="26" rx="2.5" fill="#f7ecdc" stroke="#7a4a3a" stroke-width="1.2"/><path d="M1.8 2.5 20 16 38.2 2.5" fill="none" stroke="#b98a70" stroke-width="1.3" stroke-linejoin="round"/><path d="M2 26 15 13M38 26 25 13" stroke="#dcc6ad" stroke-width="1"/><circle cx="20" cy="16" r="3.6" fill="#d65a3c"/><path d="M18.6 16h2.8M20 14.6v2.8" stroke="#ffb89c" stroke-width=".8"/></svg>';
traveller.append(catMail);
// Where the mouth is in each sprite frame, as a fraction of the frame.
const mouths = { idle: [.64, .45], crouch: [.71, .58], leap: [.79, .41], land: [.77, .5] };

function deliverMail(onDone) {
    if (delivering) return;
    if (reducedMotion.matches || !contactCat) {
        onDone();
        return;
    }
    delivering = true;
    resetFlight();
    const start = contactCat.getBoundingClientRect();
    const size = Math.max(start.width, 84);
    // Five even, unhurried hops that carry the cat off the right edge of the screen.
    const hopCount = 5;
    const step = (innerWidth - start.left + size * 1.2) / hopCount;
    const segments = [{ pickup: true, duration: 650 }];
    for (let hop = 1; hop <= hopCount; hop++) {
        segments.push({ dx: step, height: 46 + hop * 4, duration: 720, exit: hop === hopCount });
    }
    contactCat.style.visibility = 'hidden';
    traveller.classList.add('delivering');
    traveller.style.display = 'block';
    traveller.style.width = `${size}px`;
    travellerSprite.style.transform = 'scaleX(1)';

    let index = 0;
    let segmentStart = performance.now();
    let x = start.left;
    let y = start.top;

    function place(px, py, pose, lift = 0, tilt = 0, mailScale = 1) {
        travellerSprite.dataset.pose = pose;
        const [mouthX, mouthY] = mouths[pose];
        catMail.style.left = `${mouthX * 100}%`;
        catMail.style.top = `${mouthY * 100}%`;
        catMail.style.scale = mailScale;
        traveller.style.transform = `translate3d(${px}px, ${py - lift}px, 0) rotate(${tilt}deg)`;
    }

    function frame(now) {
        const segment = segments[index];
        const t = Math.min(1, (now - segmentStart) / segment.duration);
        if (segment.pickup) {
            place(x, y, t < .45 ? 'crouch' : 'idle', 0, 0, Math.min(1, t * 1.8));
        } else {
            const endX = x + segment.dx;
            const endY = y + (segment.dy ?? 0);
            if (t < .18) {
                place(x, y, 'crouch');
            } else {
                const flight = (t - .18) / .82;
                const lift = 4 * segment.height * flight * (1 - flight);
                const pose = segment.exit || flight < .78 ? 'leap' : 'land';
                place(x + (endX - x) * flight, y + (endY - y) * flight, pose, lift, 10 * (flight - .5));
            }
            if (t === 1) {
                x = endX;
                y = endY;
            }
        }

        if (t < 1) {
            requestAnimationFrame(frame);
            return;
        }
        index += 1;
        segmentStart = now;
        if (index < segments.length) {
            requestAnimationFrame(frame);
            return;
        }

        traveller.classList.remove('delivering');
        traveller.style.display = 'none';
        onDone();
        setTimeout(() => {
            contactCat.style.visibility = '';
            animate(contactCat, { opacity: [0, 1] }, { duration: .5 });
            delivering = false;
            requestFlight();
        }, 1400);
    }
    requestAnimationFrame(frame);
}

document.querySelector('#contact-form').addEventListener('submit', async event => {
    event.preventDefault();
    const form = event.currentTarget;
    const submit = form.querySelector('[type="submit"]');
    const status = form.querySelector('#form-status');
    if (submit.disabled) return;
    submit.disabled = true;
    status.textContent = 'Sending…';
    status.classList.remove('is-error');
    try {
        const response = await fetch('/api/contact', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(Object.fromEntries(new FormData(form))),
        });
        const result = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(result.error || 'The message could not be sent. Please try again.');
        // Sent: the cat runs off with the letter.
        form.reset();
        status.textContent = '';
        dialog.close();
        deliverMail(() => {});
    } catch (error) {
        status.textContent = error instanceof TypeError ? 'You seem to be offline. Please try again.' : error.message;
        status.classList.add('is-error');
    } finally {
        submit.disabled = false;
    }
});
