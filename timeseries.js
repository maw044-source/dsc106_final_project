import * as d3 from 'https://cdn.jsdelivr.net/npm/d3@7.9.0/+esm';

const GOES_CSV = 'ian_goes_stats.csv';
const TRACK_CSV = 'ian-track.csv';
const YEAR = 2022;
const FIRST_DAY = 262;
const IMAGE_HOUR = 14;
const INCLUDE_WIND = true;

const W = 860, PH = 88, GAP = 28;
const M = { top: 22, right: 96, bottom: 30, left: 60 };

const PANELS = [
  { id: 'SST',  short: 'Sea surface temp', title: 'Sea surface temperature (°C)', unit: '°C', color: '#d1603d', fmt: d3.format('.1f'),
    series: [{ field: 'mean', label: 'Mean' }] },
  { id: 'ACHT', short: 'Cloud-top temp', title: 'Cloud-top temperature (°C)', unit: '°C', color: '#5b4b8a', fmt: d3.format('.1f'),
    series: [{ field: 'mean', label: 'Mean' }, { field: 'min', label: 'Coldest', dashed: true }] },
  { id: 'TPW',  short: 'Precipitable water', title: 'Total precipitable water (mm)', unit: 'mm', color: '#168a81', fmt: d3.format('.1f'),
    series: [{ field: 'mean', label: 'Mean' }, { field: 'max', label: 'Max', dashed: true }] },
  { id: 'WIND', short: 'Max wind', title: 'Ian max sustained wind (knots)', unit: 'kt', color: '#8e344f', fmt: d3.format('.0f'),
    series: [{ field: 'mean', label: 'Wind' }] }
];

const parseGoes = d3.utcParse('%Y-%m-%d %H:%M:%S');
const parseTrack = d3.utcParse('%Y%m%d%H%M');
const fmtTime = d3.utcFormat('%b %d · %H:%M UTC');
const fmtShort = d3.utcFormat('%b %d %H:%M');
const num = v => (v === '' || v == null ? NaN : +v);
const bisectData = d3.bisector(d => d.t).center;
const bisectDate = d3.bisector(d => d).center;
const HOUR = 36e5;

const root = d3.select('#ts-vis');
const details = d3.select('#ts-details');
if (root.empty()) throw new Error('timeseries.js: #ts-vis not found');

try {
  const [goesRows, trackRows] = await Promise.all([d3.csv(GOES_CSV), d3.csv(TRACK_CSV)]);

  const byId = new Map(PANELS.map(p => [p.id, []]));
  for (const r of goesRows) {
    const t = parseGoes(r.time), arr = byId.get(r.product);
    if (t && arr) arr.push({ t, mean: num(r.mean), min: num(r.min), max: num(r.max) });
  }
  const track = trackRows.map(r => ({
    t: parseTrack(r.date + r.time.padStart(4, '0')), wind: +r.wind_knots,
    pos: `${r.lat} ${r.lon}`, event: r.event, date: r.date, time: r.time
  }));
  if (INCLUDE_WIND) byId.set('WIND', track.map(d => ({ t: d.t, mean: d.wind })));
  for (const arr of byId.values()) arr.sort((a, b) => a.t - b.t);
  const panels = PANELS.filter(p => byId.get(p.id).length);

  const allT = panels.flatMap(p => byId.get(p.id).map(d => d.t));
  const stops = [...new Set(allT.map(Number))].sort(d3.ascending).map(v => new Date(v)); // hover snaps here
  const iw = W - M.left - M.right;
  const x = d3.scaleUtc().domain(d3.extent(allT)).range([0, iw]);
  const H = M.top + panels.length * PH + (panels.length - 1) * GAP + M.bottom;
  const plotBottom = H - M.bottom;
  const trackExtent = d3.extent(track, d => d.t);

  const svg = root.append('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('role', 'img')
    .attr('aria-label', 'Line plots of sea surface temperature, cloud-top temperature, precipitable water and Ian wind speed over time, linked to the sliders above');

  panels.forEach((p, i) => {
    p.data = byId.get(p.id);
    p.g = svg.append('g').attr('transform', `translate(${M.left},${M.top + i * (PH + GAP)})`);
    const vals = p.data.flatMap(d => p.series.map(s => d[s.field])).filter(Number.isFinite);
    let [lo, hi] = d3.extent(vals);
    if (lo === undefined) [lo, hi] = [0, 1];
    if (lo === hi) { lo -= 1; hi += 1; }
    const pad = (hi - lo) * 0.08;
    p.y = d3.scaleLinear().domain([lo - pad, hi + pad]).nice().range([PH, 0]);

    p.g.append('rect').attr('class', 'ts-track-band').attr('x', x(trackExtent[0])).attr('width', x(trackExtent[1]) - x(trackExtent[0])).attr('height', PH);
    p.g.append('g').attr('class', 'ts-grid').call(d3.axisLeft(p.y).ticks(3).tickSize(-iw)).call(g => g.select('.domain').remove());
    p.g.append('text').attr('class', 'ts-title').attr('x', 0).attr('y', -6).text(p.title);

    for (const s of p.series) {
      const good = p.data.filter(d => Number.isFinite(d[s.field]));
      p.g.append('path').datum(p.data).attr('class', 'ts-line').attr('fill', 'none').attr('stroke', p.color)
        .attr('stroke-width', 2).attr('stroke-dasharray', s.dashed ? '5 3' : null)
        .attr('d', d3.line().defined(d => Number.isFinite(d[s.field])).x(d => x(d.t)).y(d => p.y(d[s.field])));
      p.g.selectAll(null).data(good).join('circle').attr('class', 'ts-sample').attr('r', 2.5)
        .attr('cx', d => x(d.t)).attr('cy', d => p.y(d[s.field])).attr('fill', p.color);
      const last = good.at(-1);
      if (last) p.g.append('text').attr('class', 'ts-end-label').attr('x', x(last.t) + 8).attr('y', p.y(last[s.field]) + 4)
        .attr('fill', p.color).text(s.label);
    }
  });

  svg.append('g').attr('class', 'ts-axis').attr('transform', `translate(${M.left},${plotBottom + 6})`)
    .call(d3.axisBottom(x).ticks(d3.utcDay.every(2)).tickFormat(d3.utcFormat('%b %d')));

  const cur = svg.append('g').attr('pointer-events', 'none');
  const mkLine = cls => cur.append('line').attr('class', cls).attr('y1', M.top).attr('y2', plotBottom).style('display', 'none');
  const imageLine = mkLine('ts-cursor ts-image'), pathLine = mkLine('ts-cursor ts-path'), hoverLine = mkLine('ts-cursor ts-hover');
  const dots = panels.flatMap(p => p.series.map(s => ({ p, s, el: p.g.append('circle').attr('class', 'ts-dot').attr('r', 5).attr('fill', p.color).style('display', 'none') })));

  const tip = root.append('div').attr('class', 'ts-tooltip').style('display', 'none');
  const overlay = svg.append('rect').attr('class', 'ts-overlay').attr('x', M.left).attr('y', M.top).attr('width', iw).attr('height', plotBottom - M.top);

  const dayTime = i => new Date(Date.UTC(YEAR, 0, FIRST_DAY + i, IMAGE_HOUR)); // Jan 1 + (day-1)
  const state = { path: null, image: null, hover: null, focus: 'path' };

  const sampleAt = (p, t) => p.data[bisectData(p.data, t)];
  function rowFor(p, t) {
    const d = sampleAt(p, t), multi = p.series.length > 1;
    const vals = p.series.map(s => {
      const v = d[s.field], name = multi ? s.label + ' ' : '';
      return Number.isFinite(v) ? `${name}${p.fmt(v)} ${p.unit}` : `${name}no data`;
    });
    const off = Math.abs(d.t - t) > 1.5 * HOUR ? ` (sample ${fmtShort(d.t)})` : '';
    return { p, text: vals.join(', ') + off };
  }
  const trackAt = t => { const d = track[bisectData(track, t)]; return d && Math.abs(d.t - t) <= 3 * HOUR ? d : null; };

  function placeLine(line, t) {
    const [a, b] = x.domain();
    if (!t || t < a || t > b) return line.style('display', 'none');
    line.style('display', null).attr('x1', M.left + x(t)).attr('x2', M.left + x(t));
  }

  function render() {
    placeLine(pathLine, state.path); 
    placeLine(hoverLine, state.hover);
    const focusT = state.focus === 'image' ? state.image : state.path;
    const t = state.hover ?? focusT;
    for (const { p, s, el } of dots) {
      const d = t && sampleAt(p, t);
      el.style('display', d && Number.isFinite(d[s.field]) && Math.abs(d.t - t) <= 12 * HOUR ? null : 'none');
      if (d) el.attr('cx', x(d.t)).attr('cy', p.y(d[s.field]) || 0);
    }
    if (focusT) {
      const who = state.focus === 'image' ? 'Satellite image' : 'Path slider';
      const ian = trackAt(focusT);
      const heading = details.selectAll('.ts-summary-heading').data([null]).join('div').attr('class', 'ts-summary-heading');
      heading.selectAll('.ts-summary-title').data([null]).join('strong').attr('class', 'ts-summary-title').text('Conditions at a glance');
      heading.selectAll('.ts-summary-time').data([null]).join('span').attr('class', 'ts-summary-time')
        .text(`${who} · ${fmtTime(focusT)}${ian ? ` · Ian ${ian.pos}` : ''}`);
      const entries = panels.filter(p => p.id !== 'WIND').map(p => ({ label: p.short, value: rowFor(p, focusT).text }));
      if (INCLUDE_WIND && ian) entries.push({ label: 'Max sustained wind', value: `${ian.wind} kt` });
      const grid = details.selectAll('.ts-summary-grid').data([null]).join('dl').attr('class', 'ts-summary-grid');
      const item = grid.selectAll('.ts-summary-item').data(entries, d => d.label).join('div').attr('class', 'ts-summary-item');
      item.selectAll('dt').data(d => [d]).join('dt').text(d => d.label);
      item.selectAll('dd').data(d => [d]).join('dd').text(d => d.value);
    }
  }

  function follow(sliderSel, labelSel, apply) {
    const slider = document.querySelector(sliderSel), label = document.querySelector(labelSel);
    if (!slider) return;
    const run = (isInit) => { apply(+slider.value); if (!isInit) render(); };
    slider.addEventListener('input', () => run(false));
    if (label) new MutationObserver(() => run(false)).observe(label, { childList: true, characterData: true, subtree: true });
    run(true);
  }
  follow('#time-slider', '#time-label', i => { if (track[i]) { state.path = track[i].t; state.focus = 'path'; } });
  follow('#day-slider', '#day-label', i => { state.image = dayTime(i); state.focus = 'image'; });
  state.focus = 'path';
  render();

  function placeTip(event) {
    const r = root.node().getBoundingClientRect(), w = tip.node().offsetWidth;
    let left = event.clientX - r.left + 14;
    if (left + w > r.width) left = event.clientX - r.left - w - 14;
    tip.style('left', Math.max(0, left) + 'px').style('top', event.clientY - r.top + 14 + 'px');
  }
  overlay
    .on('pointermove', event => {
      const [px] = d3.pointer(event, svg.node());
      state.hover = stops[bisectDate(stops, x.invert(px - M.left))];
      const rows = panels.map(p => rowFor(p, state.hover));
      tip.style('display', 'block').html(`<strong>${fmtTime(state.hover)}</strong>` +
        rows.map(r => `<div><i style="background:${r.p.color}"></i>${r.p.short}: ${r.text}</div>`).join(''));
      placeTip(event); render();
    })
    .on('pointerleave', () => { state.hover = null; tip.style('display', 'none'); render(); })
    .on('click', () => {
      const t = state.hover; if (!t) return;
      const send = (sel, i) => { const el = document.querySelector(sel); if (!el) return; el.value = Math.max(+el.min, Math.min(+el.max, i)); el.dispatchEvent(new Event('input', { bubbles: true })); };
      if (t >= trackExtent[0] && t <= trackExtent[1]) send('#time-slider', bisectData(track, t));
    });
} catch (error) {
  root.append('p').text('The time-series plots could not load. Check that ian_goes_stats.csv is next to index.html and run the page from a web server.');
  console.error(error);
}
