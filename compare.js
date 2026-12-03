import * as d3 from 'https://cdn.jsdelivr.net/npm/d3@7.9.0/+esm';

const bands = {
  '02': {label:'C02 · Visible', description:'Reflected sunlight reveals cloud texture. Values represent reflectance; daytime observation.'},
  '08': {label:'C08 · Upper-level water vapor', description:'Brightness temperature highlights upper-level water vapor and clouds; it is not a direct humidity percentage.'},
  '13': {label:'C13 · Infrared window', description:'Brightness temperature highlights cloud patterns. Colder temperatures appear brighter; brightness temperature is not wind speed.'}
};
const legends = {
  '02': 'Dark = less reflected sunlight · Bright = more reflected sunlight',
  '08': 'Dark = warmer (270 K) · Bright = colder (190 K)',
  '13': 'Dark = warmer (310 K) · Bright = colder (190 K)',
};
const leftBand = document.querySelector('#compare-left');
const rightBand = document.querySelector('#compare-right');
const leftTime = document.querySelector('#compare-left-time');
const rightTime = document.querySelector('#compare-right-time');
const rightControl = document.querySelector('#right-time-control');
const rightLabel = document.querySelector('#compare-right-label');
for (const select of [leftBand,rightBand]) {
  for (const [value, item] of Object.entries(bands)) select.add(new Option(item.label,value));
}
leftBand.value='02'; rightBand.value='13';
const format = new Intl.DateTimeFormat('en-US',{month:'short',day:'numeric',year:'numeric',hour:'2-digit',minute:'2-digit',timeZone:'UTC',hour12:false});
let mode = 'bands';

try {
  const response = await fetch('frames/ian_compare/manifest.json');
  if (!response.ok) throw new Error(`Manifest HTTP ${response.status}`);
  const scenes = await response.json();
  const track = await d3.csv('ian-track.csv');
  for (const side of ['left', 'right']) {
  const button = document.querySelector(`#compare-${side}-map`);

  button.addEventListener('click', () => {
    document.dispatchEvent(new CustomEvent('ian:show-track-date', {
      detail: { date: button.dataset.date }
    }));
  });
}
  for (const el of [leftTime,rightTime]) el.max = scenes.length-1;
  function update() {
    const li=+leftTime.value, ri=mode==='bands'?li:+rightTime.value;
    const ids=[leftBand.value,mode==='bands'?rightBand.value:leftBand.value];
    const indices=[li,ri];
    rightControl.hidden=mode==='bands'; rightBand.hidden=mode==='time'; rightLabel.hidden=mode==='time';
    document.querySelector('#timeline-controls').dataset.mode=mode;
    document.querySelector('#left-time-label').textContent=mode==='bands' ? 'Shared date' : 'Left image';
    document.querySelector('#compare-left-label').textContent=mode==='bands' ? 'Left channel' : 'Channel for both images';
    for (let i=0;i<2;i++) {
      const side=i?'right':'left', scene=scenes[indices[i]], band=ids[i], frame=scene.bands[band];
      const date=format.format(new Date(frame.scanStart))+' UTC';
      const image=document.querySelector(`#compare-${side}-image`);
      image.src=frame.image; image.alt=`GOES-16 ${bands[band].label}, ${date}`;
      document.querySelector(`#${side}-date`).textContent=date;
      const record = track.find(row => row.date === scene.date.replaceAll('-','') && row.time === '1800' && !row.event);
      const mapButton = document.querySelector(`#compare-${side}-map`);
      mapButton.dataset.date = scene.date;
      mapButton.disabled = !record;
      const wind = record ? ` NHC 18:00 UTC estimate: ${record.wind_knots} knots.` : ' No NHC 18:00 track point for this date.';
      document.querySelector(`#compare-${side}-caption`).textContent=`${bands[band].label} · Scan begins ${date} · ${scene.sector}. ${bands[band].description}${wind}`;
      document.querySelector(`#compare-${side}-legend`).textContent = legends[band];
    }
  }
  for (const el of [leftBand,rightBand,leftTime,rightTime]) el.addEventListener('input',update);
  for (const radio of document.querySelectorAll('input[name="comparison-mode"]')) radio.addEventListener('change',()=>{
    mode=radio.value;
    if (mode==='time') leftBand.value='13';
    else if (leftBand.value===rightBand.value) leftBand.value='02';
    update();
  });
  update();
} catch(error) {
  document.querySelector('.compare-grid').textContent='Satellite scenes could not be loaded. Please run the site through a local web server and check that the image files are present.';
  console.error(error);
}
