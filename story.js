const story = document.querySelector('.ian-story');
const steps = [...story.querySelectorAll('.story-step')];
const stageImage = story.querySelector('#story-image');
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
  const image = step.querySelector('img');
  stageImage.src = image.src;
  stageImage.alt = image.alt;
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

function syncOpening() {
  const showStory = deck.getBoundingClientRect().top <= -24;
  const slide = showStory ? 'story' : 'cover';
  if (deck.dataset.slide === slide) return;
  const previous = showStory ? cover : opening;
  const moveFocus = previous.contains(document.activeElement);
  deck.dataset.slide = slide;
  cover.inert = showStory;
  opening.inert = !showStory;
  if (moveFocus) (showStory ? opening : cue).focus({ preventScroll: true });
}

function goToOpening() {
  const deckTop = window.scrollY + deck.getBoundingClientRect().top;
  window.scrollTo({ top: deckTop + 32, behavior: 'instant' });
  syncOpening();
  opening.focus({ preventScroll: true });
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
syncOpening();
cue.addEventListener('click', event => {
  event.preventDefault();
  goToOpening();
});
window.addEventListener('scroll', syncOpening, { passive: true });
window.addEventListener('pageshow', () => {
  if (location.hash === '#the-story') goToOpening();
  else syncOpening();
});
