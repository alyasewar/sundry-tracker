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
      onSelect: (id) => { setSelected(id); if (id) setPanel('garden'); },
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

  return (
    <div className="app">
      <canvas ref={canvasRef} className="scene" />

      <header className="top">
        <div className="brand">
          <span className="mark" aria-hidden />
          <b>sundry</b>
          <i>how long will my washing take?</i>
        </div>
        <div className="where">
          <svg viewBox="0 0 16 16" aria-hidden><path d="M8 15s5-4.6 5-8.5A5 5 0 0 0 3 6.5C3 10.4 8 15 8 15Z" /><circle cx="8" cy="6.5" r="1.8" /></svg>
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={`${place.name}, ${place.country}`}
            aria-label="Search a town or city"
          />
          {hits.length > 0 && (
            <ul className="hits">
              {hits.map((h) => (
                <li key={`${h.lat},${h.lon}`}>
                  <button onClick={() => { setPlace(h); setQuery(''); setHits([]); setHang(null); setView(null); }}>
                    <b>{h.name}</b> <span>{[h.admin, h.country].filter(Boolean).join(', ')}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </header>

      <section className="card verdict">
        <p className="eyebrow">{g.label.toLowerCase()} · hung out {clock(start, offset)} {dayLabel(start, offset, now)}</p>
        <p className="dry-by">{result.doneAt && <small>Dry by</small>}{verdict.big}</p>
        <p className="sub">{verdict.small}</p>
        <Curve result={result} start={start} end={end} offset={offset} viewT={viewT} onScrub={(t) => { setPlaying(false); setView(t); }} />
        <div className="split">
          <div>
            <span className="label">Sun did</span>
            <b>{Math.round(result.sunShare * 100)}%</b>
          </div>
          <div>
            <span className="label">Air and wind</span>
            <b>{Math.round(result.airShare * 100)}%</b>
          </div>
          <div>
            <span className="label">In direct sun</span>
            <b>{span(result.sunMinutes * 60000)}</b>
          </div>
        </div>
        <div className="bar" aria-hidden>
          <i style={{ width: `${result.sunShare * 100}%` }} />
        </div>
        {result.rained && <p className="warn">Rain falls on it in this window. Under cover it would dry by {(() => {
          const c = simulate({ start: new Date(start), lat: place.lat, lon: place.lon, weatherAt, garment, count, spin, colour, line, obstacles, points, shelter: SHELTER[shelter].v, hours: 36, covered: true });
          return c.doneAt ? clock(c.doneAt.getTime(), offset) : 'tomorrow';
        })()}.</p>}
      </section>

      <aside className="card side">
        <nav className="tabs">
          {[['load', 'Load'], ['garden', 'Garden'], ['weather', 'Weather']].map(([k, l]) => (
            <button key={k} className={panel === k ? 'on' : ''} onClick={() => setPanel(k)}>{l}</button>
          ))}
        </nav>

        {panel === 'load' && (
          <div className="pane">
            <Field label="What's on the line">
              <div className="garments">
                {Object.entries(GARMENTS).map(([k, v]) => (
                  <button key={k} className={garment === k ? 'on' : ''} onClick={() => { setGarment(k); if (k === 'sheet') setCount(Math.min(count, 2)); }}>
                    <GarmentIcon kind={k} />
                    <span>{v.label}</span>
                  </button>
                ))}
              </div>
            </Field>
            <Field label="How many" value={count}>
              <input type="range" min="1" max={garment === 'sheet' ? 2 : 8} value={count} onChange={(e) => setCount(+e.target.value)} />
            </Field>
            <Field label="Spin speed" value={spin ? `${spin} rpm` : 'hand wrung'}>
              <div className="seg">
                {SPINS.map((s) => (
                  <button key={s} className={spin === s ? 'on' : ''} onClick={() => setSpin(s)}>{s || 'hand'}</button>
                ))}
              </div>
              <p className="hint">Leaves {Math.round(SPIN[spin] * 100)}% of the fabric's weight in water.</p>
            </Field>
            <Field label="Colour">
              <div className="seg swatches">
                {[['light', 'Light', '#efe9dd'], ['mid', 'Mid', '#7b9bbb'], ['dark', 'Dark', '#2a344a']].map(([k, l, c]) => (
                  <button key={k} className={colour === k ? 'on' : ''} onClick={() => setColour(k)}>
                    <i style={{ background: c }} />{l}
                  </button>
                ))}
              </div>
            </Field>
            <Field label="Hang out" value={`${clock(start, offset)} ${dayLabel(start, offset, now)}`}>
              <div className="seg">
                {[0, 1, 2].map((d) => (
                  <button key={d} className={hangDay === d ? 'on' : ''} onClick={() => setHangParts(d, hangMinutes)}>
                    {d === 0 ? 'Today' : dayLabel(localMidnight(now) + d * DAY + 43200000, offset, now).replace(/^./, (c) => c.toUpperCase())}
                  </button>
                ))}
              </div>
              <input type="range" min="300" max="1260" step="15" value={hangMinutes} onChange={(e) => setHangParts(hangDay, +e.target.value)} />
            </Field>
          </div>
        )}

        {panel === 'garden' && (
          <div className="pane">
            <Field label="Line direction" value={`${(((line.rot % 180) + 180) % 180)}°`}>
              <input type="range" min="0" max="180" step="5" value={line.rot} onChange={(e) => setLine({ ...line, rot: +e.target.value })} />
              <p className="hint">{lineHint(line.rot)}</p>
            </Field>
            <Field label="Exposure">
              <div className="seg">
                {Object.entries(SHELTER).map(([k, v]) => (
                  <button key={k} className={shelter === k ? 'on' : ''} onClick={() => setShelter(k)}>{v.label}</button>
                ))}
              </div>
              <p className="hint">How much of the open-field wind reaches the line.</p>
            </Field>
            <Field label="Add something that casts shade">
              <div className="seg wrap">
                {Object.entries(KINDS).map(([k, v]) => (
                  <button key={k} onClick={() => addObstacle(k)}>+ {v.label}</button>
                ))}
              </div>
              <p className="hint">Drag things around the garden. Click one to size it.</p>
            </Field>
            {sel && (
              <div className="selected">
                <div className="sel-head">
                  <b>{KINDS[sel.type].label}</b>
                  <button className="ghost" onClick={() => { setObstacles(obstacles.filter((o) => o.id !== sel.id)); setSelected(null); }}>Remove</button>
                </div>
                <Field label="Height" value={`${sel.h.toFixed(1)} m`}>
                  <input type="range" min="0.5" max={sel.type === 'tree' ? 14 : 8} step="0.1" value={sel.h} onChange={(e) => updateSel({ h: +e.target.value })} />
                </Field>
                {sel.type === 'tree' ? (
                  <Field label="Canopy radius" value={`${sel.r.toFixed(1)} m`}>
                    <input type="range" min="0.5" max="4" step="0.1" value={sel.r} onChange={(e) => updateSel({ r: +e.target.value, h: Math.max(sel.h, +e.target.value * 2 + 0.6) })} />
                  </Field>
                ) : (
                  <>
                    <Field label="Length" value={`${sel.w.toFixed(1)} m`}>
                      <input type="range" min="0.5" max="14" step="0.1" value={sel.w} onChange={(e) => updateSel({ w: +e.target.value })} />
                    </Field>
                    <Field label="Turn" value={`${sel.rot}°`}>
                      <input type="range" min="0" max="180" step="5" value={sel.rot} onChange={(e) => updateSel({ rot: +e.target.value })} />
                    </Field>
                  </>
                )}
              </div>
            )}
          </div>
        )}

        {panel === 'weather' && (
          <div className="pane">
            <div className="seg">
              <button className={mode === 'forecast' ? 'on' : ''} disabled={!forecast} onClick={() => setMode('forecast')}>Forecast</button>
              <button className={mode === 'manual' ? 'on' : ''} onClick={() => setMode('manual')}>Set it myself</button>
            </div>
            {mode === 'forecast' && forecast && (
              <>
                <p className="hint">Hourly forecast for {place.name} from Open-Meteo, including measured-style sunshine (direct and diffuse) rather than a guess from cloud cover.</p>
                <Hours forecast={forecast} start={start} end={end} offset={offset} />
              </>
            )}
            {fcState === 'failed' && <p className="warn">Couldn't reach the forecast. Using your own numbers.</p>}
            {mode === 'manual' && (
              <>
                <Field label="Air temperature" value={`${manual.temp} °C`}>
                  <input type="range" min="-5" max="45" value={manual.temp} onChange={(e) => setManual({ ...manual, temp: +e.target.value })} />
                </Field>
                <Field label="Humidity" value={`${Math.round(manual.rh * 100)}%`}>
                  <input type="range" min="0.1" max="0.98" step="0.01" value={manual.rh} onChange={(e) => setManual({ ...manual, rh: +e.target.value })} />
                </Field>
                <Field label="Wind" value={`${manual.wind} m/s · ${Math.round(manual.wind * 3.6)} km/h`}>
                  <input type="range" min="0" max="14" step="0.5" value={manual.wind} onChange={(e) => setManual({ ...manual, wind: +e.target.value })} />
                </Field>
                <Field label="Cloud" value={`${Math.round(manual.cloud * 100)}%`}>
                  <input type="range" min="0" max="1" step="0.05" value={manual.cloud} onChange={(e) => setManual({ ...manual, cloud: +e.target.value })} />
                </Field>
                <Field label="Rain" value={manual.rain ? `${manual.rain} mm/h` : 'none'}>
                  <input type="range" min="0" max="6" step="0.2" value={manual.rain} onChange={(e) => setManual({ ...manual, rain: +e.target.value })} />
                </Field>
              </>
            )}
          </div>
        )}
      </aside>

      <footer className="dock">
        <button className="play" onClick={() => setPlaying(!playing)} aria-label={playing ? 'Pause' : 'Play the drying'}>
          {playing ? <svg viewBox="0 0 16 16"><rect x="4" y="3" width="3" height="10" /><rect x="9" y="3" width="3" height="10" /></svg>
            : <svg viewBox="0 0 16 16"><path d="M5 3l8 5-8 5z" /></svg>}
        </button>
        <div className="scrub">
          <input type="range" min={start} max={end} step={60000} value={viewT} onChange={(e) => { setPlaying(false); setView(+e.target.value); }} aria-label="Time" />
          <div className="ticks"><span>{clock(start, offset)}</span><span>{clock(end, offset)}</span></div>
        </div>
        <div className="readout">
          <b>{clock(viewT, offset)}</b>
          <span>{Math.round(atView?.pct ?? 0)}% dry · {atView?.alt > 0 ? (atView.lit > 0.66 ? 'in sun' : atView.lit > 0.2 ? 'part shade' : 'in shade') : 'sun down'}</span>
        </div>
        <div className="conds">
          <span><em>{Math.round(nowW.temp)}°</em> air</span>
          <span><em>{Math.round(nowW.rh * 100)}%</em> humid</span>
          <span><em>{(nowW.wind * 3.6).toFixed(0)}</em> km/h</span>
          <span><em>{Math.round(nowW.cloud * 100)}%</em> cloud</span>
        </div>
      </footer>
    </div>
  );
}

function lineHint(rot) {
  const r = ((rot % 180) + 180) % 180;
  if (r < 20 || r > 160) return 'Runs east–west: the clothes face north and south, so the midday sun lands square on one side.';
  if (r > 70 && r < 110) return 'Runs north–south: the clothes face east and west, catching morning and evening sun head-on.';
  return 'Runs on a diagonal: a compromise between morning and midday sun.';
}

function Field({ label, value, children }) {
  return (
    <div className="field">
      <div className="field-head"><span>{label}</span>{value != null && <b>{value}</b>}</div>
      {children}
    </div>
  );
}

function GarmentIcon({ kind }) {
  const d = {
    tee: 'M9 4l3-2h6l3 2 5 3-3 5-3-2v16H10V10l-3 2-3-5z',
    jeans: 'M9 3h12l2 24h-6l-2-15-2 15H7z',
    towel: 'M7 4h16v22H7zM7 21h16',
    sheet: 'M3 5h24v16H3zM3 9h24',
  }[kind];
  return <svg viewBox="0 0 30 30" className="gicon"><path d={d} /></svg>;
}

/** Moisture left over time, with the sun, shade, night and rain behind it. */
function Curve({ result, start, end, offset, viewT, onScrub }) {
  const W = 320, H = 112, top = 8, bottom = 92;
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
  const ticks = [];
  const stepH = end - start > 10 * 3600000 ? 3 : end - start > 4 * 3600000 ? 1 : 0.5;
  const firstTick = Math.ceil((start + offset * 1000) / (stepH * 3600000)) * stepH * 3600000 - offset * 1000;
  for (let t = firstTick; t < end; t += stepH * 3600000) ticks.push(t);
  const ref = useRef(null);
  const scrub = (e) => {
    const r = ref.current.getBoundingClientRect();
    onScrub(start + Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * (end - start));
  };
  return (
    <div className="curve">
      <svg ref={ref} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none"
        onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); scrub(e); }}
        onPointerMove={(e) => { if (e.buttons) scrub(e); }}>
        <defs>
          <linearGradient id="wet" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#3f7fb8" stopOpacity="0.28" />
            <stop offset="1" stopColor="#3f7fb8" stopOpacity="0" />
          </linearGradient>
          <pattern id="hatch" width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <line x1="0" y1="0" x2="0" y2="4" stroke="#7b8794" strokeWidth="1" strokeOpacity="0.35" />
          </pattern>
        </defs>
        {bands.map((b, i) => (
          <rect key={i} className={`band ${b.kind}`} x={x(b.a)} y={bottom + 4} width={Math.max(0.5, x(b.b) - x(b.a))} height="6" rx="1" />
        ))}
        {bands.filter((b) => b.kind === 'shade' || b.kind === 'part').map((b, i) => (
          <rect key={`h${i}`} x={x(b.a)} y={top} width={x(b.b) - x(b.a)} height={bottom - top} fill="url(#hatch)" />
        ))}
        {ticks.map((t) => (
          <g key={t}>
            <line x1={x(t)} x2={x(t)} y1={top} y2={bottom} className="grid" />
          </g>
        ))}
        <path d={`${path}L${x(s[s.length - 1].t.getTime())},${top}L0,${top}Z`} fill="url(#wet)" transform={`translate(0,0)`} />
        <path d={path} className="line" vectorEffect="non-scaling-stroke" />
        <line x1={x(viewT)} x2={x(viewT)} y1={top - 4} y2={bottom + 10} className="cursor" vectorEffect="non-scaling-stroke" />
      </svg>
      <div className="curve-axis">
        {ticks.map((t) => <span key={t} style={{ left: `${(x(t) / W) * 100}%` }}>{clock(t, offset)}</span>)}
      </div>
      <div className="legend">
        <span><i className="sun" />sun</span><span><i className="part" />part shade</span><span><i className="shade" />shade</span><span><i className="night" />night</span>{result.rained && <span><i className="rain" />rain</span>}
        <span className="axis-note">water left ↓</span>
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
