import * as d3 from 'https://cdn.jsdelivr.net/npm/d3@7.9.0/+esm';

const products = {
  '02': {label: 'C02 · Visible', legend: 'Dark = less reflected sunlight · Bright = more reflected sunlight',
    description: 'Reflected sunlight reveals cloud texture. Values represent reflectance; daytime observation.'},
  '08': {label: 'C08 · Upper-level water vapor', legend: 'Dark = warmer (270 K) · Bright = colder (190 K)',
    description: 'Brightness temperature highlights upper-level water vapor and clouds; it is not a direct humidity percentage.'},
  '13': {label: 'C13 · Infrared window', legend: 'Dark = warmer (310 K) · Bright = colder (190 K)',
    description: 'Brightness temperature highlights cloud patterns. Colder temperatures appear brighter; brightness temperature is not wind speed.'},
  'sstf': {label: 'SST · Sea surface temperature', legend: 'Dark purple = cooler (280 K) · Yellow = warmer (305 K)',
    description: 'Skin temperature of the ocean surface. It is only retrieved where the satellite has a clear view, so gray gaps are mostly clouds, including Ian itself.'},
  'achtf': {label: 'ACHT · Cloud-top temperature', legend: 'Light = colder, higher cloud tops (190 K) · Dark = warmer (300 K)',
    description: 'Estimated temperature at the top of the clouds. Colder tops are higher in the atmosphere and usually mean stronger thunderstorm activity; it is not wind speed.'},
  'tpw': {label: 'TPW · Total precipitable water', legend: 'Purple = drier air (0 mm) · Yellow = moister air (70 mm)',
    description: 'Water vapor in the whole column of air, expressed as millimeters of liquid water if it all condensed. It is not rainfall.'}
};

const leftBand = document.querySelector('#compare-left');
const rightBand = document.querySelector('#compare-right');
const leftTime = document.querySelector('#compare-left-time');
const rightTime = document.querySelector('#compare-right-time');
const rightControl = document.querySelector('#right-time-control');
const rightLabel = document.querySelector('#compare-right-label');
const format = new Intl.DateTimeFormat('en-US', {month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'UTC', hour12: false});
const formatDay = new Intl.DateTimeFormat('en-US', {month: 'short', day: 'numeric', timeZone: 'UTC'});
const formatDayYear = new Intl.DateTimeFormat('en-US', {month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC'});
let mode = 'bands';

try {
  const response = await fetch('frames/ian_compare/manifest.json');
  if (!response.ok) throw new Error(`Manifest HTTP ${response.status}`);
  const scenes = await response.json();

  // Only offer products that actually have at least one image in the manifest.
  // explicit order: object keys like '13' would otherwise sort ahead of '02' (integer-like keys come first)
  const available = ['02', '08', '13', 'sstf', 'achtf', 'tpw'].filter(id => scenes.some(s => s.bands?.[id]));
  for (const select of [leftBand, rightBand]) {
    select.replaceChildren();
    for (const id of available) select.add(new Option(products[id].label, id));
  }
  const pick = (preferred, fallback) => available.includes(preferred) ? preferred : fallback;
  leftBand.value = pick('02', available[0]);
  rightBand.value = pick('13', available[1] ?? available[0]);

  // Slider ends come from the data instead of being hard-coded in the HTML.
  const dayOf = scene => new Date(scene.date + 'T00:00:00Z');
  const ends = document.querySelectorAll('.timeline-ends');
  for (const el of ends) {
    el.replaceChildren(
      Object.assign(document.createElement('span'), {textContent: formatDay.format(dayOf(scenes[0]))}),
      Object.assign(document.createElement('span'), {textContent: formatDayYear.format(dayOf(scenes.at(-1)))}));
  }
  for (const el of [leftTime, rightTime]) el.max = scenes.length - 1;
  leftTime.value = Math.min(+leftTime.value, scenes.length - 1);
  rightTime.value = Math.min(+rightTime.value, scenes.length - 1);

  for (const side of ['left', 'right']) {
    const button = document.querySelector(`#compare-${side}-map`);
    button.addEventListener('click', () => {
      document.dispatchEvent(new CustomEvent('ian:show-track-date', {detail: {date: button.dataset.date}}));
    });
  }

  function update() {
    const li = +leftTime.value, ri = mode === 'bands' ? li : +rightTime.value;
    const ids = [leftBand.value, mode === 'bands' ? rightBand.value : leftBand.value];
    const indices = [li, ri];
    rightControl.hidden = mode === 'bands'; rightBand.hidden = mode === 'time'; rightLabel.hidden = mode === 'time';
    document.querySelector('#timeline-controls').dataset.mode = mode;
    document.querySelector('#left-time-label').textContent = mode === 'bands' ? 'Shared date' : 'Left image';
    document.querySelector('#compare-left-label').textContent = mode === 'bands' ? 'Left channel' : 'Channel for both images';
    for (let i = 0; i < 2; i++) {
      const side = i ? 'right' : 'left', scene = scenes[indices[i]], id = ids[i], product = products[id], frame = scene.bands?.[id];
      const image = document.querySelector(`#compare-${side}-image`);
      const caption = document.querySelector(`#compare-${side}-caption`);
      const mapButton = document.querySelector(`#compare-${side}-map`);
      mapButton.dataset.date = scene.date;
      mapButton.disabled = !scene.track;
      document.querySelector(`#compare-${side}-legend`).textContent = frame ? product.legend : '';
      if (!frame) {   // this product has no file for this date
        image.removeAttribute('src'); image.alt = `${product.label} is not available for ${scene.date}`;
        document.querySelector(`#${side}-date`).textContent = formatDayYear.format(dayOf(scene));
        caption.textContent = `${product.label} · No image is available for ${formatDayYear.format(dayOf(scene))} (the file was missing from NOAA's archive or could not be read).`;
        continue;
      }
      const date = format.format(new Date(frame.scanStart)) + ' UTC';
      image.src = frame.image; image.alt = `GOES-16 ${product.label}, ${date}`;
      document.querySelector(`#${side}-date`).textContent = date;
      const t = scene.track;
      const wind = t
        ? ` NHC best-track estimate at ${String(scene.hour ?? 18).padStart(2, '0')}:00 UTC${t.interpolated ? ' (interpolated between fixes)' : ''}: ${t.wind_knots} knots.`
        : ' No NHC best-track estimate for this date.';
      caption.textContent = `${product.label} · Scan begins ${date} · ${frame.sector ?? scene.sector}. ${product.description}${wind}`;
    }
  }

  for (const el of [leftBand, rightBand, leftTime, rightTime]) el.addEventListener('input', update);
  for (const radio of document.querySelectorAll('input[name="comparison-mode"]')) radio.addEventListener('change', () => {
    mode = radio.value;
    if (mode === 'time') leftBand.value = pick('13', available[0]);
    else if (leftBand.value === rightBand.value) leftBand.value = pick('02', available[0]);
    update();
  });
  update();
} catch (error) {
  document.querySelector('.compare-grid').textContent = 'Satellite scenes could not be loaded. Please run the site through a local web server and check that the image files are present.';
  console.error(error);
}