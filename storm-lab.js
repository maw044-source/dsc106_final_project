const controls = document.querySelector('#storm-controls');
const sliders = [...controls.querySelectorAll('input')];
const mascot = document.querySelector('.storm-mascot');

function renderLab() {
  const [sea, cloud, moisture] = sliders.map(input => {
    const fraction = (input.valueAsNumber - Number(input.min)) / (input.max - input.min);
    const units = input.id === 'lab-water' ? ' mm' : '°C';
    input.closest('.lab-field').querySelector('output').value = input.value + units;
    input.setAttribute('aria-valuetext', input.value + units);
    const icon = input.nextElementSibling;
    icon.style.left = 'calc(' + fraction * 100 + '% + ' + (16 - 32 * fraction) + 'px)';
    icon.style.fontSize = (14 + 50 * fraction) + 'px';
    return fraction;
  });
  // Equal visual weights for this illustration only.
  const combined = ((1 - sea) + (1 - cloud) + moisture) / 3;
  // Emphasize changes around the defaults while keeping both ends responsive.
  const eased = combined * combined * (3 - 2 * combined);
  const scale = 0.16 + 0.96 * (0.25 * combined + 0.75 * eased);
  mascot.style.transform = `scale(${scale})`;
}
controls.addEventListener('input', renderLab);
controls.addEventListener('reset', () => requestAnimationFrame(renderLab));
renderLab();
