import { useEffect, useMemo, useRef, useState } from 'react';
import { Yard } from './scene/Yard.js';
import { GARMENTS, SPIN, simulate, constantWeather, forecastWeather, FORECAST_FIELDS } from './model/drying.js';
import { sunPosition } from './model/sun.js';
import { garmentPoints } from './model/shade.js';
import './App.css';

const DAY = 86400000;
const HOME = { name: 'Abu Dhabi', country: 'United Arab Emirates', lat: 24.4539, lon: 54.3773 };

const STARTER = [
  { id: 1, type: 'tree', x: 3.6, z: 3.2, h: 5.5, r: 1.8, w: 3.6, d: 3.6, rot: 0 },
  { id: 2, type: 'wall', x: -4.4, z: 0.4, h: 2.2, w: 6, d: 0.25, rot: 90 },
  { id: 3, type: 'house', x: -9.5, z: -6, h: 3.4, w: 8, d: 6, rot: 0 },
];

const KINDS = {
  tree: { label: 'Tree', make: { h: 5, r: 1.6, w: 3.2, d: 3.2 } },
  wall: { label: 'Wall', make: { h: 2, w: 4, d: 0.25 } },
  fence: { label: 'Fence', make: { h: 1.8, w: 4, d: 0.06 } },
  sail: { label: 'Shade sail', make: { h: 2.6, w: 3.5, d: 3.5 } },
  house: { label: 'House', make: { h: 3.2, w: 8, d: 5 } },
};

const SHELTER = { open: { label: 'Open', v: 1 }, garden: { label: 'Garden', v: 0.7 }, yard: { label: 'Courtyard', v: 0.45 } };
const SPINS = [0, 800, 1000, 1200, 1400, 1600];

const pad = (n) => String(n).padStart(2, '0');
function clock(t, off) {
  const d = new Date(t + off * 1000);
  return `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`;
}
function span(ms) {
  const m = Math.round(ms / 60000);
  if (m < 60) return `${m} min`;
  return `${Math.floor(m / 60)} h ${pad(m % 60)}`;
}
function dayLabel(t, off, now) {
  const a = Math.floor((t + off * 1000) / DAY), b = Math.floor((now + off * 1000) / DAY);
  if (a === b) return 'today';
  if (a === b + 1) return 'tomorrow';
  return new Date(t + off * 1000).toLocaleDateString('en-GB', { weekday: 'long', timeZone: 'UTC' });
}

async function fetchForecast(lat, lon) {
  const q = new URLSearchParams({
    latitude: lat.toFixed(4), longitude: lon.toFixed(4), hourly: FORECAST_FIELDS.join(','),
    wind_speed_unit: 'ms', timezone: 'auto', timeformat: 'unixtime', forecast_days: '3',
  });
  const r = await fetch(`https://api.open-meteo.com/v1/forecast?${q}`);
  if (!r.ok) throw new Error(`forecast ${r.status}`);
  const j = await r.json();
  return { hourly: { ...j.hourly, time: j.hourly.time.map((s) => s * 1000) }, offset: j.utc_offset_seconds };
}

export default function App() {
  const canvasRef = useRef(null);
  const yardRef = useRef(null);
  const [now] = useState(() => Date.now());

  const [place, setPlace] = useState(HOME);
  const [query, setQuery] = useState('');
  const [hits, setHits] = useState([]);
  const [forecast, setForecast] = useState(null);
  const [fcState, setFcState] = useState('loading');
  const [mode, setMode] = useState('forecast');
  const [manual, setManual] = useState({ temp: 27, rh: 0.5, wind: 3, cloud: 0.1, rain: 0 });

  const [garment, setGarment] = useState('tee');
  const [count, setCount] = useState(4);
  const [spin, setSpin] = useState(1200);
  const [colour, setColour] = useState('mid');
  const [shelter, setShelter] = useState('garden');
  const [line, setLine] = useState({ x: 0, z: 0, rot: 0, height: 1.8 });
  const [obstacles, setObstacles] = useState(STARTER);
  const [selected, setSelected] = useState(null);
  const [panel, setPanel] = useState('load');

  const offset = forecast?.offset ?? Math.round(place.lon / 15) * 3600;
  const localMidnight = (t) => Math.floor((t + offset * 1000) / DAY) * DAY - offset * 1000;

  // Hang time: now if there is daylight left, else nine tomorrow.
  const [hang, setHang] = useState(null);
  const start = useMemo(() => {
    if (hang != null) return hang;
    const m = localMidnight(now);
    const minutes = Math.round((now - m) / 60000);
    const daylightLeft = sunPosition(new Date(now), place.lat, place.lon).alt > 0
      && sunPosition(new Date(now + 2 * 3600000), place.lat, place.lon).alt > 5;
    return daylightLeft ? m + Math.ceil(minutes / 15) * 15 * 60000 : m + (minutes > 720 ? DAY : 0) + 9 * 3600000;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hang, now, offset, place]);

  const [view, setView] = useState(null);
  const [playing, setPlaying] = useState(false);

  // Scene.
  useEffect(() => {
    const yard = new Yard(canvasRef.current, {
      onSelect: (id) => { setSelected(id); if (id) setPanel('shade'); },
      onMove: (id, x, z) => setObstacles((list) => list.map((o) => (o.id === id ? { ...o, x, z } : o))),
    });
    yardRef.current = yard;
    window.__yard = yard;
    return () => yard.dispose();
  }, []);

  // Forecast for the place.
  useEffect(() => {
    let live = true;
    setFcState('loading');
    fetchForecast(place.lat, place.lon)
      .then((f) => { if (live) { setForecast(f); setFcState('ok'); } })
      .catch(() => { if (live) { setForecast(null); setFcState('failed'); setMode('manual'); } });
    return () => { live = false; };
  }, [place]);

  // City search.
  useEffect(() => {
    if (query.trim().length < 2) { setHits([]); return; }
    const id = setTimeout(async () => {
      try {
        const r = await fetch(`https://geocoding-api.open-meteo.com/v1/search?count=5&language=en&name=${encodeURIComponent(query.trim())}`);
        const j = await r.json();
        setHits((j.results || []).map((x) => ({ name: x.name, country: x.country, admin: x.admin1, lat: x.latitude, lon: x.longitude })));
      } catch { setHits([]); }
    }, 250);
    return () => clearTimeout(id);
  }, [query]);

  const weatherAt = useMemo(() => {
    if (mode === 'forecast' && forecast) return forecastWeather(forecast.hourly);
    return constantWeather(manual);
  }, [mode, forecast, manual]);

  const g = GARMENTS[garment];
  const points = useMemo(() => garmentPoints(line, g, count), [line, g, count]);

  const result = useMemo(() => simulate({
    start: new Date(start), lat: place.lat, lon: place.lon, weatherAt, garment, count, spin, colour,
    line, obstacles, points, shelter: SHELTER[shelter].v, hours: 36,
  }), [start, place, weatherAt, garment, count, spin, colour, line, obstacles, points, shelter]);

  const end = result.doneAt ? result.doneAt.getTime() : start + 36 * 3600000;
  const viewT = view != null && view >= start && view <= end ? view : start;
  const atView = result.series.reduce((best, s) => (Math.abs(s.t - viewT) < Math.abs(best.t - viewT) ? s : best), result.series[0]);

  // Scene sync.
  useEffect(() => { yardRef.current?.frameFor(place.lat); }, [place.lat]);
  useEffect(() => { yardRef.current?.setLine(line, garment, g, count, colour); }, [line, garment, g, count, colour]);
  useEffect(() => { yardRef.current?.setObstacles(obstacles, selected); }, [obstacles, selected]);
  useEffect(() => {
    yardRef.current?.setSun(sunPosition(new Date(viewT), place.lat, place.lon));
    yardRef.current?.setWind(weatherAt(new Date(viewT)).wind * SHELTER[shelter].v);
    yardRef.current?.setWet(1 - (atView?.pct ?? 0) / 100);
  }, [viewT, place, weatherAt, shelter, atView]);
  useEffect(() => {
    const m = localMidnight(start);
    const samples = [];
    for (let k = 0; k <= 24 * 4; k++) {
      const t = m + k * 15 * 60000;
      samples.push({ t, onHour: k % 8 === 0, ...sunPosition(new Date(t), place.lat, place.lon) });
    }
    yardRef.current?.setSunPath(samples, (t) => clock(t, offset).slice(0, 2));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [place, offset, Math.floor((start + offset * 1000) / DAY)]);

  // Play the drying through.
  useEffect(() => {
    if (!playing) return;
    let raf, last = performance.now(), t = viewT >= end ? start : viewT;
    const step = (ts) => {
      t += ((ts - last) / 1000) * ((end - start) / 7);
      last = ts;
      if (t >= end) { setView(end); setPlaying(false); return; }
      setView(t);
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing]);

  const nowW = weatherAt(new Date(start));
  const sel = obstacles.find((o) => o.id === selected);
  const updateSel = (patch) => setObstacles((l) => l.map((o) => (o.id === selected ? { ...o, ...patch } : o)));
  const addObstacle = (type) => {
    const id = Math.max(0, ...obstacles.map((o) => o.id)) + 1;
    const o = { id, type, x: 2.5, z: 2.5, rot: 0, ...KINDS[type].make };
    setObstacles([...obstacles, o]);
    setSelected(id);
  };

  const hangMinutes = Math.round((start - localMidnight(start)) / 60000);
  const hangDay = Math.round((localMidnight(start) - localMidnight(now)) / DAY);
  const setHangParts = (day, minutes) => { setHang(localMidnight(now) + day * DAY + minutes * 60000); setView(null); };

  const verdict = result.doneAt
    ? { big: clock(end, offset), small: `${dayLabel(end, offset, now)} · ${span(end - start)} on the line` }
    : { big: 'Not today', small: 'Still damp after 36 hours. Bring it in.' };

  const open = (k) => {
    setPanel(panel === k ? null : k);
    requestAnimationFrame(() => document.getElementById(`row-${k}`)?.scrollIntoView({ block: 'nearest' }));
  };
  const one = count === 1;
  const garmentWords = `${count} ${{ tee: one ? 'T-shirt' : 'T-shirts', jeans: one ? 'pair of jeans' : 'pairs of jeans', towel: one ? 'towel' : 'towels', sheet: one ? 'bed sheet' : 'bed sheets' }[garment]}`;
  const maxCount = garment === 'sheet' ? 2 : 8;
  const light = atView?.alt > 0 ? (atView.lit > 0.66 ? 'in full sun' : atView.lit > 0.2 ? 'in part shade' : 'in shade') : 'after dark';
  const viewW = weatherAt(new Date(viewT));

  return (
    <div className="app">
      <canvas ref={canvasRef} className="scene" />

      <aside className="label" aria-label="Your washing">
        <header className="label-head">
          <h1>sundry</h1>
          <div className="where">
            <span>drying in</span>
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={place.name}
              aria-label="Search a town or city"
            />
            {hits.length > 0 && (
              <ul className="hits">
                {hits.map((h) => (
                  <li key={`${h.lat},${h.lon}`}>
                    <button onClick={() => { setPlace(h); setQuery(''); setHits([]); setHang(null); setView(null); }}>
                      <b>{h.name}</b> {[h.admin, h.country].filter(Boolean).join(', ')}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </header>

        <Row id="load" icon="tub" value={garmentWords} panel={panel} open={open}>
          <Choices value={garment} onPick={(k) => { setGarment(k); if (k === 'sheet') setCount(Math.min(count, 2)); }}
            options={Object.entries(GARMENTS).map(([k, v]) => [k, v.label])} />
          <div className="stepper">
            <button onClick={() => setCount(Math.max(1, count - 1))} disabled={count <= 1} aria-label="One fewer">−</button>
            <output>{count}</output>
            <button onClick={() => setCount(Math.min(maxCount, count + 1))} disabled={count >= maxCount} aria-label="One more">+</button>
            <span>on the line</span>
          </div>
        </Row>

        <Row id="spin" icon="spin" value={spin ? `Spun at ${spin} rpm` : 'Wrung by hand'} panel={panel} open={open}>
          <Choices value={spin} onPick={setSpin} options={SPINS.map((s) => [s, s || 'By hand'])} />
          <p className="hint">Leaves {Math.round(SPIN[spin] * 100)}% of the fabric's own weight in water.</p>
        </Row>

        <Row id="colour" icon="triangle" value={{ light: 'Light colours', mid: 'Mid colours', dark: 'Dark colours' }[colour]} panel={panel} open={open}>
          <Choices value={colour} onPick={setColour} options={[['light', 'Light'], ['mid', 'Mid'], ['dark', 'Dark']]} />
          <p className="hint">Dark cloth soaks up more sun, so it dries faster.</p>
        </Row>

        <Row id="hang" icon="peg" value={`Hung out at ${clock(start, offset)} ${dayLabel(start, offset, now)}`} panel={panel} open={open}>
          <Choices value={hangDay} onPick={(d) => setHangParts(d, hangMinutes)} options={[0, 1, 2].map((d) => [d,
            d === 0 ? 'Today' : dayLabel(localMidnight(now) + d * DAY + 43200000, offset, now).replace(/^./, (c) => c.toUpperCase())])} />
          <Ruler label="Time" value={hangMinutes} shown={clock(start, offset)} min={300} max={1260} step={15} onChange={(v) => setHangParts(hangDay, v)} />
        </Row>

        <Row id="line" icon="line" value={lineWords(line.rot)} panel={panel} open={open}>
          <Ruler label="Turn the line" value={(((line.rot % 180) + 180) % 180)} shown={`${(((line.rot % 180) + 180) % 180)}°`} min={0} max={180} step={5} onChange={(v) => setLine({ ...line, rot: v })} />
          <p className="hint">{lineHint(line.rot)}</p>
          <p className="ask">How open is it to the wind?</p>
          <Choices value={shelter} onPick={setShelter} options={Object.entries(SHELTER).map(([k, v]) => [k, v.label])} />
        </Row>

        <Row id="shade" icon="shade" value={obstacles.length ? `${obstacles.length} thing${obstacles.length > 1 ? 's' : ''} casting shade` : 'Nothing in the way'} panel={panel} open={open}>
          <ul className="things">
            {obstacles.map((o) => (
              <li key={o.id} className={o.id === selected ? 'on' : ''}>
                <button onClick={() => setSelected(o.id === selected ? null : o.id)} aria-expanded={o.id === selected}>{KINDS[o.type].label}<span>{o.h.toFixed(1)} m tall</span></button>
                {o.id === selected && sel && (
                  <div className="thing">
                    <Ruler label="Height" value={sel.h} shown={`${sel.h.toFixed(1)} m`} min={0.5} max={sel.type === 'tree' ? 14 : 8} step={0.1} onChange={(v) => updateSel({ h: v })} />
                    {sel.type === 'tree' ? (
                      <Ruler label="Canopy" value={sel.r} shown={`${sel.r.toFixed(1)} m`} min={0.5} max={4} step={0.1} onChange={(v) => updateSel({ r: v, h: Math.max(sel.h, v * 2 + 0.6) })} />
                    ) : (
                      <>
                        <Ruler label="Length" value={sel.w} shown={`${sel.w.toFixed(1)} m`} min={0.5} max={14} step={0.1} onChange={(v) => updateSel({ w: v })} />
                        <Ruler label="Turn" value={sel.rot} shown={`${sel.rot}°`} min={0} max={180} step={5} onChange={(v) => updateSel({ rot: v })} />
                      </>
                    )}
                    <button className="link" onClick={() => { setObstacles(obstacles.filter((x) => x.id !== sel.id)); setSelected(null); }}>Take it away</button>
                  </div>
                )}
              </li>
            ))}
          </ul>
          <p className="ask">Add something</p>
          <Choices onPick={addObstacle} options={Object.entries(KINDS).map(([k, v]) => [k, v.label])} />
          <p className="hint">Drag things around the garden to place them.</p>
        </Row>

        <Row id="weather" icon="sun" value={`${Math.round(nowW.temp)}°, ${Math.round(nowW.rh * 100)}% humid, ${Math.round(nowW.wind * 3.6)} km/h`} panel={panel} open={open}>
          <Choices value={mode} onPick={setMode} options={[['forecast', 'Forecast', !forecast], ['manual', 'Set it myself']]} />
          {fcState === 'failed' && <p className="warn">Couldn't reach the forecast, so these are your own numbers.</p>}
          {mode === 'forecast' && forecast && <Hours forecast={forecast} start={start} end={end} offset={offset} />}
          {mode === 'manual' && (
            <>
              <Ruler label="Air" value={manual.temp} shown={`${manual.temp} °C`} min={-5} max={45} step={1} onChange={(v) => setManual({ ...manual, temp: v })} />
              <Ruler label="Humidity" value={manual.rh} shown={`${Math.round(manual.rh * 100)}%`} min={0.1} max={0.98} step={0.01} onChange={(v) => setManual({ ...manual, rh: v })} />
              <Ruler label="Wind" value={manual.wind} shown={`${Math.round(manual.wind * 3.6)} km/h`} min={0} max={14} step={0.5} onChange={(v) => setManual({ ...manual, wind: v })} />
              <Ruler label="Cloud" value={manual.cloud} shown={`${Math.round(manual.cloud * 100)}%`} min={0} max={1} step={0.05} onChange={(v) => setManual({ ...manual, cloud: v })} />
              <Ruler label="Rain" value={manual.rain} shown={manual.rain ? `${manual.rain} mm/h` : 'none'} min={0} max={6} step={0.2} onChange={(v) => setManual({ ...manual, rain: v })} />
            </>
          )}
        </Row>
      </aside>

      <section className="strip" aria-label="Drying time">
        <div className="verdict">
          <p className="dry-by">{result.doneAt && <small>Dry by</small>}{verdict.big}</p>
          <p>{verdict.small}</p>
        </div>
        <button className="play" onClick={() => setPlaying(!playing)} aria-label={playing ? 'Pause' : 'Play the drying'}>
          {playing ? <svg viewBox="0 0 16 16"><rect x="3" y="2" width="3.5" height="12" /><rect x="9.5" y="2" width="3.5" height="12" /></svg>
            : <svg viewBox="0 0 16 16"><path d="M3 1.5l11 6.5-11 6.5z" /></svg>}
        </button>
        <Curve result={result} start={start} end={end} offset={offset} viewT={viewT} onScrub={(t) => { setPlaying(false); setView(t); }} />
        <div className="moment">
          <p><b>{clock(viewT, offset)}</b> {light}, {Math.round(viewW.temp)}°, {Math.round(viewW.wind * 3.6)} km/h wind. <b>{Math.round(atView?.pct ?? 0)}% dry.</b></p>
          <p>The sun does {Math.round(result.sunShare * 100)}% of the work, moving air the rest. {span(result.sunMinutes * 60000)} in direct sun.</p>
          {result.rained && <p className="warn">Rain falls on it. Under cover: {(() => {
            const c = simulate({ start: new Date(start), lat: place.lat, lon: place.lon, weatherAt, garment, count, spin, colour, line, obstacles, points, shelter: SHELTER[shelter].v, hours: 36, covered: true });
            return c.doneAt ? `dry by ${clock(c.doneAt.getTime(), offset)} ${dayLabel(c.doneAt.getTime(), offset, now)}` : 'still not dry in 36 hours';
          })()}.</p>}
        </div>
      </section>
    </div>
  );
}

function lineWords(rot) {
  const r = ((rot % 180) + 180) % 180;
  if (r < 20 || r > 160) return 'Line runs east to west';
  if (r > 70 && r < 110) return 'Line runs north to south';
  return 'Line runs on a diagonal';
}

/** One line of the care label: a symbol and a fact. Press it to change the fact. */
function Row({ id, icon, value, panel, open, children }) {
  const on = panel === id;
  return (
    <section className={`row${on ? ' on' : ''}`}>
      <h2>
        <button onClick={() => open(id)} aria-expanded={on} aria-controls={`row-${id}`}>
          <CareIcon kind={icon} /><span>{value}</span><i aria-hidden>{on ? 'done' : 'change'}</i>
        </button>
      </h2>
      {on && <div className="row-body" id={`row-${id}`}>{children}</div>}
    </section>
  );
}

function Choices({ options, value, onPick }) {
  return (
    <div className="choices">
      {options.map(([k, label, disabled]) => (
        <button key={k} disabled={disabled} aria-pressed={value === undefined ? undefined : value === k} onClick={() => onPick(k)}>{label}</button>
      ))}
    </div>
  );
}

function Ruler({ label, shown, value, onChange, ...range }) {
  return (
    <label className="ruler">
      <span>{label}</span><b>{shown}</b>
      <input type="range" value={value} {...range} aria-valuetext={String(shown)} onChange={(e) => onChange(+e.target.value)} />
    </label>
  );
}

/** Drawn after the symbols on a real care label. */
function CareIcon({ kind }) {
  const d = {
    tub: 'M2 7l2.5 13h15L22 7M2 7c2 2 3.500 2 5 0s3.500-2 5 0 3.500 2 5 0 3.500-2 5 0',
    spin: 'M3 3h18v18H3zM12 6.500a5.500 5.500 0 1 0 5.500 5.500M12 6.500l-2.500-2M12 6.500l-2.500 2',
    triangle: 'M12 3l10 18H2zM8.500 21l6-11',
    peg: 'M8 2h3v20H8zM13 2h3v20h-3zM8 9h8',
    line: 'M3 3h18v18H3zM3 6c5 5 13 5 18 0',
    shade: 'M3 3h18v18H3zM3 10l7-7M3 16L16 3',
    sun: 'M12 7.500a4.500 4.500 0 1 0 0 9 4.500 4.500 0 0 0 0-9zM12 1.500v3M12 19.500v3M1.500 12h3M19.500 12h3M4.600 4.600l2.100 2.100M17.300 17.300l2.100 2.100M4.600 19.400l2.100-2.100M17.300 6.700l2.100-2.100',
  }[kind];
  return <svg viewBox="0 0 24 24" className="care" aria-hidden><path d={d} /></svg>;
}

function lineHint(rot) {
  const r = ((rot % 180) + 180) % 180;
  if (r < 20 || r > 160) return 'Runs east–west: the clothes face north and south, so the midday sun lands square on one side.';
  if (r > 70 && r < 110) return 'Runs north–south: the clothes face east and west, catching morning and evening sun head-on.';
  return 'Runs on a diagonal: a compromise between morning and midday sun.';
}

/** Water left over time. Also the scrubber: drag it or use the arrow keys. */
function Curve({ result, start, end, offset, viewT, onScrub }) {
  const W = 1000, H = 100, top = 6, bottom = 86;
  const x = (t) => ((t - start) / Math.max(1, end - start)) * W;
  const y = (pct) => top + (pct / 100) * (bottom - top);
  const s = result.series.filter((p) => p.t.getTime() <= end + 1);
  const path = s.map((p, i) => `${i ? 'L' : 'M'}${x(p.t.getTime()).toFixed(1)},${y(p.pct).toFixed(1)}`).join('');
  const bands = [];
  for (let i = 0; i < s.length - 1; i++) {
    const p = s[i];
    const kind = p.raining ? 'rain' : p.alt <= 0 ? 'night' : p.lit > 0.66 ? 'sun' : p.lit > 0.2 ? 'part' : 'shade';
    const last = bands[bands.length - 1];
    if (last && last.kind === kind) last.b = s[i + 1].t.getTime();
    else bands.push({ kind, a: p.t.getTime(), b: s[i + 1].t.getTime() });
  }
  const NAMES = { sun: 'sun', part: 'part shade', shade: 'shade', night: 'night', rain: 'rain' };
  const hours = (end - start) / 3600000;
  const stepH = hours > 20 ? 6 : hours > 10 ? 3 : hours > 4 ? 1 : 0.5;
  const firstTick = Math.ceil((start + offset * 1000) / (stepH * 3600000)) * stepH * 3600000 - offset * 1000;
  const ticks = [];
  for (let t = firstTick; t < end; t += stepH * 3600000) if (x(t) > 30 && x(t) < W - 30) ticks.push(t);
  const ref = useRef(null);
  const clamp = (t) => Math.max(start, Math.min(end, t));
  const scrub = (e) => {
    const r = ref.current.getBoundingClientRect();
    onScrub(clamp(start + ((e.clientX - r.left) / r.width) * (end - start)));
  };
  const onKey = (e) => {
    const d = { ArrowRight: 5, ArrowUp: 5, ArrowLeft: -5, ArrowDown: -5, PageUp: 60, PageDown: -60 }[e.key];
    if (d) { e.preventDefault(); onScrub(clamp(viewT + d * 60000)); }
    if (e.key === 'Home') { e.preventDefault(); onScrub(start); }
    if (e.key === 'End') { e.preventDefault(); onScrub(end); }
  };
  return (
    <div className="curve" ref={ref} role="slider" tabIndex={0} aria-label="Time on the line"
      aria-valuemin={start} aria-valuemax={end} aria-valuenow={Math.round(viewT)} aria-valuetext={clock(viewT, offset)}
      onKeyDown={onKey}
      onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); scrub(e); }}
      onPointerMove={(e) => { if (e.buttons) scrub(e); }}>
      <span className="curve-title">water left in the cloth</span>
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden>
        {ticks.map((t) => <line key={t} x1={x(t)} x2={x(t)} y1={top} y2={bottom} className="grid" vectorEffect="non-scaling-stroke" />)}
        <path d={`${path}L${x(s[s.length - 1].t.getTime())},${bottom}L0,${bottom}Z`} className="water" />
        <path d={path} className="line" vectorEffect="non-scaling-stroke" />
        {bands.map((b) => <rect key={b.a} className={`band ${b.kind}`} x={x(b.a)} y={bottom} width={Math.max(0.5, x(b.b) - x(b.a))} height={H - bottom} />)}
      </svg>
      <div className="band-names" aria-hidden>
        {bands.filter((b) => x(b.b) - x(b.a) > 90).map((b) => <span key={b.a} className={b.kind} style={{ left: `${x(b.a) / 10}%` }}>{NAMES[b.kind]}</span>)}
      </div>
      <i className="cursor" style={{ left: `${x(viewT) / 10}%` }} aria-hidden />
      <div className="curve-axis" aria-hidden>
        <span style={{ left: 0 }} className="first">{clock(start, offset)}</span>
        {ticks.filter((t) => x(t) > 90 && x(t) < W - 110).map((t) => <span key={t} style={{ left: `${x(t) / 10}%` }}>{clock(t, offset)}</span>)}
        <span className="last">{clock(end, offset)}</span>
      </div>
    </div>
  );
}

/** The forecast hours the washing is out for. */
function Hours({ forecast, start, end, offset }) {
  const h = forecast.hourly;
  const rows = [];
  for (let i = 0; i < h.time.length; i++) {
    const t = h.time[i];
    if (t < start - 3600000 || t > end + 3600000) continue;
    rows.push({ t, temp: h.temperature_2m[i], rh: h.relative_humidity_2m[i], wind: h.wind_speed_10m[i], cloud: h.cloud_cover[i], rain: h.precipitation[i], sun: h.direct_normal_irradiance[i] });
    if (rows.length >= 14) break;
  }
  const maxSun = Math.max(400, ...rows.map((r) => r.sun));
  return (
    <table className="hours">
      <thead><tr><th>hour</th><th>sun</th><th>°C</th><th>RH</th><th>km/h</th><th>rain</th></tr></thead>
      <tbody>
        {rows.map((r) => (
          <tr key={r.t}>
            <td>{clock(r.t - 3600000, offset)}</td>
            <td><i className="sunbar" style={{ width: `${(r.sun / maxSun) * 100}%` }} /></td>
            <td>{Math.round(r.temp)}</td>
            <td>{Math.round(r.rh)}%</td>
            <td>{Math.round(r.wind * 3.6)}</td>
            <td>{r.rain ? r.rain.toFixed(1) : '·'}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
