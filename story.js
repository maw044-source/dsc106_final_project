const story = document.querySelector('.ian-story');
const steps = [...story.querySelectorAll('.story-step')];
const frameStack = story.querySelector('.story-frames');
const frames = steps.map(step => {
  const frame = step.querySelector('img').cloneNode();
  frame.setAttribute('aria-hidden', 'true');
  frameStack.append(frame);
  return frame;
});
const caption = story.querySelector('#story-caption');
const wideScreen = matchMedia('(min-width: 760px) and (min-height: 520px)');
let selected;
let pending = false;

function updateStory() {
  pending = false;
  if (!wideScreen.matches) return;
  const readingLine = window.innerHeight * 0.55;
  const step = steps.filter(item => item.getBoundingClientRect().top <= readingLine).pop() || steps[0];
  if (step === selected) return;
  selected = step;
  steps.forEach((item, index) => {
    frames[index].classList.toggle('current-frame', item === step);
    frames[index].setAttribute('aria-hidden', String(item !== step));
  });
  caption.textContent = step.querySelector('figcaption').textContent;

}

function requestUpdate() {
  if (!pending && wideScreen.matches) {
    pending = true;
    requestAnimationFrame(updateStory);
  }
}

story.classList.add('story-ready');
updateStory();
window.addEventListener('scroll', requestUpdate, { passive: true });
window.addEventListener('resize', requestUpdate);
window.addEventListener('load', requestUpdate);

const deck = document.querySelector('.opening-deck');
const cover = deck.querySelector('.storm-cover');
const opening = deck.querySelector('.opening-story');
const cue = cover.querySelector('.scroll-cue');

const main = document.querySelector('main');
function lockCover(locked) {
  document.documentElement.classList.toggle('cover-locked', locked);
  main.inert = locked;
}
const storyBack = opening.querySelector('.story-back');
const introBack = deck.querySelector('.intro-back');
storyBack.hidden = false;

function enterStory() {
  introBack.hidden = true;
  deck.dataset.slide = 'story';
  cover.inert = true;
  opening.inert = false;
}

// Each panel keeps the full cover layout, so the two halves meet on the same pixel.
const curtains = document.createElement('div');
curtains.className = 'cover-curtains';
curtains.inert = true;
curtains.setAttribute('aria-hidden', 'true');
for (const side of ['left', 'right']) {
  const panel = cover.cloneNode(true);
  panel.classList.add('curtain-panel', 'curtain-' + side);
  curtains.append(panel);
}
cover.parentElement.append(curtains);
deck.classList.add('is-ready');
if (location.hash || window.scrollY > 0) {
  enterStory();
} else {
  deck.dataset.slide = 'cover';
  opening.inert = true;
  lockCover(true);
}
// The cover and its two clipped copies advance together.
const photos = [...cover.querySelectorAll('.damage img')];
const reveals = photos.map((_, index) => deck.querySelectorAll(
  `.damage img:nth-child(${index + 1}), .florida b:nth-child(${index + 1})`
));
const prompts = deck.querySelectorAll('.next-scene');
const questionStep = 3 + reveals.length;
let step = 0;

function showIntroStep(next) {
  step = next;
  const scene = step === questionStep ? 3 : Math.min(step, 2);
  if (scene === 0) delete deck.dataset.scene;
  else deck.dataset.scene = String(scene);
  introBack.hidden = step === 0;
  reveals.forEach((group, index) => {
    group.forEach(item => { item.hidden = step < index + 3; });
  });
  let label = 'Continue';
  if (step === 0) label = 'Begin';
  else if (step === questionStep) label = 'Read the story';
  else if (step >= 2 && step < questionStep - 1) label = 'Reveal a photo';
  prompts.forEach(prompt => { prompt.textContent = 'Click to ' + label.toLowerCase() + ' →'; });
  cue.setAttribute('aria-label', label);
}
showIntroStep(0);

storyBack.addEventListener('click', () => {
  window.scrollTo({ top: 0, behavior: 'instant' });
  lockCover(true);
  opening.inert = true;
  cover.inert = false;
  deck.dataset.slide = 'cover';
  showIntroStep(questionStep);
  introBack.focus({ preventScroll: true });
});

introBack.addEventListener('click', () => {
  showIntroStep(step - 1);
  if (step === 0) cue.focus({ preventScroll: true });
});

cue.addEventListener('click', async event => {
  event.preventDefault();
  if (deck.dataset.slide !== 'cover') return;
  if (step < questionStep) {
    showIntroStep(step + 1);
    return;
  }
  enterStory();
  opening.focus({ preventScroll: true });
  // Flush the state change before collecting the running curtain transitions.
  getComputedStyle(curtains.firstElementChild).transform;
  const animations = curtains.getAnimations({ subtree: true });
  await Promise.allSettled(animations.filter(animation => 'transitionProperty' in animation)
    .map(animation => animation.finished));
  if (deck.dataset.slide === 'story') lockCover(false);
});
window.addEventListener('hashchange', () => {
  if (location.hash) {
    enterStory();
    lockCover(false);
  }
});
