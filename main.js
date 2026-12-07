import * as d3 from 'https://cdn.jsdelivr.net/npm/d3@7.9.0/+esm';

const container = d3.select('#vis');
const slider = document.querySelector('#time-slider');
const label = document.querySelector('#time-label');
const play = document.querySelector('#play');
const parse = d3.utcParse('%Y%m%d%H%M');
const format = d3.utcFormat('%b %d, %Y · %H:%M UTC');
let timer = null;

try {
  const [rows, world] = await Promise.all([
    d3.csv('ian-track.csv'),
    d3.json('https://cdn.jsdelivr.net/npm/world-atlas@2/countries-110m.json')
  ]);
  const data = rows.map(d => ({ ...d, date: parse(d.date + d.time.padStart(4, '0')), lat: parseFloat(d.lat), lon: -parseFloat(d.lon), wind: +d.wind_knots, pressure: +d.pressure_mb }));
  const width = 820, cropLeft = 100, visibleWidth = 600, mapHeight = 465;
  const projection = d3.geoMercator().fitExtent([[20, 10], [width - 20, mapHeight - 10]], {type:'MultiPoint', coordinates:[[-93, 11], [-63, 38]]});
  const path = d3.geoPath(projection);
  const svg = container.append('svg').attr('viewBox', `${cropLeft} 0 ${visibleWidth} ${mapHeight}`).attr('role','img').attr('aria-label','Map of Hurricane Ian’s path linked to the conditions charts. Florida landfall: September 28 at 19:05 UTC. Enters the Atlantic around September 29 at 12:00 UTC. South Carolina landfall: September 30 at 18:05 UTC.');
  svg.append('defs').append('clipPath').attr('id', 'track-map-clip')
    .append('rect').attr('x', cropLeft).attr('width', visibleWidth).attr('height', mapHeight);
  const map = svg.append('g').attr('clip-path', 'url(#track-map-clip)');
  map.append('rect').attr('width',width).attr('height',mapHeight).attr('fill','#e8f2f4');
  map.append('g').selectAll('path').data(topojson.feature(world, world.objects.countries).features).join('path').attr('d',path).attr('fill','#d7e2d7').attr('stroke','#fff');
  const color = d3.scaleThreshold().domain([34,64,96,113,137]).range(['#86a5ae','#e8c46a','#f2a65a','#df704f','#c44743','#8e344f']);
  map.append('path').datum(data).attr('fill','none').attr('stroke','#596b74').attr('stroke-width',2).attr('d',d3.line().x(d=>projection([d.lon,d.lat])[0]).y(d=>projection([d.lon,d.lat])[1]));
  const points=map.selectAll('.track-point').data(data).join('circle').attr('class','track-point').attr('cx',d=>projection([d.lon,d.lat])[0]).attr('cy',d=>projection([d.lon,d.lat])[1]).attr('r',5).attr('fill',d=>color(d.wind)).attr('stroke','white').attr('tabindex',0).attr('role','button').attr('aria-label',d=>`${format(d.date)}, ${d.wind} knots`).on('click',(_,d)=>update(data.indexOf(d))).on('keydown',(e,d)=>{if(e.key==='Enter'||e.key===' ') {e.preventDefault();update(data.indexOf(d));}});
  const events = [
    { time: '202209301805', title: 'South Carolina landfall', date: 'Sep 30 · 18:05 UTC', dx: 30, dy: -8, anchor: 'start' },
    { time: '202209291200', title: 'Enters the Atlantic', date: 'Sep 29 · around 12:00 UTC', dx: 30, dy: -8, anchor: 'start' },
    { time: '202209281905', title: 'Florida landfall', date: 'Sep 28 · 19:05 UTC', dx: -30, dy: -8, anchor: 'end' }
  ].map(event => {
    const point = data.find(d => +d.date === +parse(event.time));
    if (!point) return null;
    const [px, py] = projection([point.lon, point.lat]);
    return { ...event, px, py, x: px + event.dx, y: py + event.dy };
  }).filter(Boolean);
  const annotations = map.append('g').attr('class', 'map-annotations').attr('pointer-events', 'none')
    .selectAll('g').data(events).join('g');
  annotations.append('line')
    .attr('x1', d => d.x + (d.anchor === 'end' ? 5 : -5)).attr('y1', d => d.py)
    .attr('x2', d => d.px + (d.anchor === 'end' ? -8 : 8)).attr('y2', d => d.py)
    .attr('stroke', '#526b78').attr('stroke-width', 1).attr('stroke-dasharray', '3 3');
  annotations.append('text').attr('x', d => d.x).attr('y', d => d.y).attr('text-anchor', d => d.anchor)
    .attr('class', 'map-annotation-title').text(d => d.title);
  annotations.append('text').attr('x', d => d.x).attr('y', d => d.y + 16).attr('text-anchor', d => d.anchor)
    .attr('class', 'map-annotation-date').text(d => d.date);
  slider.max=data.length-1;
  function update(i) {
    const d=data[i]; slider.value=i; label.textContent=format(d.date);
    points.attr('r',(_,j)=>j===i?9:5).attr('stroke-width',(_,j)=>j===i?3:1);
  }
  slider.addEventListener('input',()=>update(+slider.value));
  document.addEventListener('ian:show-track-date', ({ detail }) => {
  const target = parse(detail.date.replaceAll('-', '') + '1800');
  if (!target) return;

  const index = data.findIndex(
    point => !point.event && point.date.getTime() === target.getTime()
  );
  if (index === -1) return;

  pausePlayback();
  update(index);
  slider.scrollIntoView({ block: 'center' });
  slider.focus({ preventScroll: true });
});

  const speeds = [0.5, 0.75, 1, 1.5, 2, 3];
  let speedIndex = speeds.indexOf(1);
  const slower = document.querySelector('#slower');
  const faster = document.querySelector('#faster');
  const speedLabel = document.querySelector('#playback-speed');

  function pausePlayback() {
    clearInterval(timer);
    timer = null;
    play.textContent = '▶ Play';
  }

  function startPlayback() {
    clearInterval(timer);
    play.textContent = '❚❚ Pause';
    timer = setInterval(() => {
      const next = Number(slider.value) + 1;
      if (next < data.length) update(next);
      if (next >= data.length - 1) pausePlayback();
    }, 550 / speeds[speedIndex]);
  }

  function changeSpeed(direction) {
    speedIndex = Math.max(0, Math.min(speeds.length - 1, speedIndex + direction));
    speedLabel.textContent = speeds[speedIndex] + '×';
    slower.disabled = speedIndex === 0;
    faster.disabled = speedIndex === speeds.length - 1;
    if (timer !== null) startPlayback();
  }

  slower.addEventListener('click', () => changeSpeed(-1));
  faster.addEventListener('click', () => changeSpeed(1));
  play.addEventListener('click', () => {
    if (timer !== null) return pausePlayback();
    if (Number(slider.value) === data.length - 1) update(0);
    startPlayback();
  });
  changeSpeed(0);
  update(0);
} catch (error) {
  container.append('p').text('The visualization could not load. Please check your internet connection and run this page from a web server.');
  console.error(error);
}
