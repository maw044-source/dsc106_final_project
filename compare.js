import * as d3 from 'https://cdn.jsdelivr.net/npm/d3@7.9.0/+esm';

const measurements = {
  '02': { group: 'Satellite channels', label: 'Visible clouds', description: 'Reflected sunlight reveals cloud texture. Values represent reflectance; daytime observation.', legend: 'Dark = less reflected sunlight · Bright = more reflected sunlight' },
  '13': { group: 'Satellite channels', label: 'Infrared window', description: 'Brightness temperature highlights cloud patterns. Colder temperatures appear brighter; brightness temperature is not wind speed.', legend: 'Dark = warmer (310 K) · Bright = colder (190 K)' },
  '08': { group: 'Satellite channels', label: 'Upper-level water vapor', description: 'Brightness temperature highlights upper-level water vapor and clouds; it is not a direct humidity percentage.', legend: 'Dark = warmer (270 K) · Bright = colder (190 K)' },
  'achtf': { group: 'Derived measurements', label: 'Cloud-top temperature', description: 'Estimated temperature at the top of the clouds. Colder tops are higher in the atmosphere and usually mean stronger thunderstorm activity; it is not wind speed.', legend: 'Light = colder, higher cloud tops (190 K) · Dark = warmer (300 K). Gray marks unavailable or filtered data, including clear-sky areas.' },
  'sstf': { group: 'Derived measurements', label: 'Sea-surface temperature', description: 'Skin temperature of the ocean surface. It is only retrieved where the satellite has a clear view, so gray gaps are mostly clouds, including Ian itself.', legend: 'Dark purple = cooler (280 K) · Yellow = warmer (305 K). Gray marks unavailable or filtered data, including land and many cloudy areas.' },
  'tpw': { group: 'Derived measurements', label: 'Total precipitable water', description: 'Water vapor in the whole column of air, expressed as millimeters of liquid water if it all condensed. It is not rainfall.', legend: 'Purple = drier air (0 mm) · Yellow = moister air (70 mm). Gray marks unavailable or filtered data, including many cloudy areas.' }
};

const leftBand = document.querySelector('#compare-left');
const rightBand = document.querySelector('#compare-right');
const leftTime = document.querySelector('#compare-left-time');
for (const [select, groupName] of [[leftBand, 'Satellite channels'], [rightBand, 'Derived measurements']]) {
  for (const [value, item] of Object.entries(measurements)) {
    if (item.group === groupName) select.add(new Option(item.label, value));
  }
}
leftBand.value = '02'; rightBand.value = 'achtf';
const formatDate = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
const formatTime = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'UTC', hour12: false });

try {
  const response = await fetch('frames/ian_compare/manifest.json?v=3');
  if (!response.ok) throw new Error(`Manifest HTTP ${response.status}`);
  const scenes = await response.json();
  const track = await d3.csv('ian-track.csv');
  for (const side of ['left', 'right']) {
    const button = document.querySelector(`#compare-${side}-map`);
    button.addEventListener('click', () => document.dispatchEvent(new CustomEvent('ian:show-track-date', { detail: { date: button.dataset.date } })));
  }
  leftTime.max = scenes.length - 1;
  function update() {
    const scene = scenes[+leftTime.value];
    const ids = [leftBand.value, rightBand.value];
    for (let i = 0; i < 2; i++) {
      const side = i ? 'right' : 'left', id = ids[i], item = measurements[id];
      const isChannel = item.group === 'Satellite channels';
      const date = new Date(`${scene.date}T00:00:00Z`);
      const frame = isChannel ? scene.bands[id] : scene.products[id];
      const image = document.querySelector(`#compare-${side}-image`);
      image.src = `${frame.image}?v=2`;
      image.alt = `GOES-16 ${item.label}, ${formatDate.format(date)}`;
      document.querySelector('#left-date').textContent = formatDate.format(date);
      const record = track.find(row => row.date === scene.date.replaceAll('-', '') && row.time === '1800' && !row.event);
      const mapButton = document.querySelector(`#compare-${side}-map`);
      mapButton.dataset.date = scene.date;
      mapButton.disabled = !record;
      const sector = isChannel ? scene.sector : frame.sector;
      const time = `Scan begins ${formatTime.format(new Date(frame.scanStart))} UTC · ${sector}.`;
      const wind = record ? ` NHC 18:00 UTC estimate: ${record.wind_knots} knots.` : ' No NHC 18:00 track point for this date.';
      document.querySelector(`#compare-${side}-caption`).textContent = `${item.label} · ${time} ${item.description}${wind}`;
      document.querySelector(`#compare-${side}-legend`).textContent = item.legend;
    }
  }
  for (const el of [leftBand, rightBand, leftTime]) el.addEventListener('input', update);
  update();
} catch (error) {
  document.querySelector('.compare-grid').textContent = 'Satellite scenes could not be loaded. Please run the site through a local web server and check that the image files are present.';
  console.error(error);
}
