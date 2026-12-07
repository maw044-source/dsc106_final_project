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
const opening = deck.querySelector('.storm-gallery');
const days = [...opening.querySelectorAll('.gallery-day')];
const answer = opening.querySelector('.gallery-answer');
const result = document.querySelector('.guess-result');
let hideResult;
function showResult(correct) {
  clearTimeout(hideResult);
  result.textContent = correct ? 'YES!' : 'NOT QUITE!';
  result.className = 'guess-result ' + (correct ? 'correct' : 'incorrect');
  hideResult = setTimeout(() => { result.className = 'guess-result'; }, 1150);
}
const highest = Math.max(...days.map(day => Number(day.dataset.wind)));
for (const day of days) {
  day.addEventListener('click', () => {
    for (const option of days) {
      option.setAttribute('aria-pressed', String(option === day));
      option.querySelector('strong').hidden = false;
      option.classList.toggle('strongest', Number(option.dataset.wind) === highest);
    }
    const guess = Number(day.dataset.wind);
    showResult(guess === highest);
    const feedback = guess === highest ? 'You got it!' : `Your pick had winds of ${guess} knots.`;
    answer.textContent = `${feedback} September 28 had the highest wind estimate of these six images at 135 knots. Just one day later, it fell to 65 knots.`;
  });
}
const cue = cover.querySelector('.scroll-cue');

const pageSections = [document.querySelector('main'), document.querySelector('#writeup')];
function lockCover(locked) {
  document.documentElement.classList.toggle('cover-locked', locked);
  pageSections.forEach(section => { section.inert = locked; });
}
function enterStory() {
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
reveals.forEach(group => group.forEach(item => { item.hidden = true; }));
const prompts = deck.querySelectorAll('.next-scene');
let shown = 0;
let scene = 0;
cue.addEventListener('click', async event => {
  event.preventDefault();
  if (deck.dataset.slide !== 'cover') return;
  if (scene === 2 && shown < reveals.length) {
    reveals[shown].forEach(item => { item.hidden = false; });
    shown += 1;
    if (shown === reveals.length) {
      prompts.forEach(prompt => { prompt.textContent = 'Click to continue →'; });
      cue.setAttribute('aria-label', 'Continue the story');
    }
    return;
  }
  scene += 1;
  if (scene < 4) {
    deck.dataset.scene = String(scene);
    const label = ['','Continue', 'Reveal a photo', 'Open the gallery'][scene];
    prompts.forEach(prompt => { prompt.textContent = 'Click to ' + label.toLowerCase() + ' →'; });
    cue.setAttribute('aria-label', label);
    return;
  }
  enterStory();
  opening.focus({ preventScroll: true });
  // Flush the state change before collecting the running curtain transitions.
  getComputedStyle(curtains.firstElementChild).transform;
  const animations = curtains.getAnimations({ subtree: true });
  await Promise.allSettled(animations.filter(animation => 'transitionProperty' in animation)
    .map(animation => animation.finished));
  lockCover(false);
});
window.addEventListener('hashchange', () => {
  if (location.hash) {
    enterStory();
    lockCover(false);
  }
});
