import { useState, useEffect, useRef } from "react";
import SceneView from "./components/simulation/SceneView";
import Icon from "./components/Icon";
import { DEFAULT_CONFIG, calculateShadowInfo } from "./utils/sceneModel";
import ObstaclePanel from "./components/simulation/ObstaclePanel";
import TimeSlider from "./components/controls/TimeSlider";
import WeatherControls from "./components/controls/WeatherControls";
import useAudio from "./hooks/useAudio";
import {
  calculateSunPosition,
  calculateUVIndex,
  getDaylightHours,
} from "./utils/sunCalculations";
import {
  calculateDryingRate,
  calculateDryingProgress,
  determineStatus,
  estimateDryingTime,
  getFabricRecommendations,
} from "./utils/dryingScience";
import "./App.css";

const DEFAULT_WEATHER = {
  temperature: 28,
  humidity: 60,
  windSpeed: 1,
  cloudCover: 10,
};
const FABRICS = {
  mixed: "Everyday mix",
  light: "Light cotton",
  heavy: "Towels & denim",
  delicate: "Delicates",
};

export default function App() {
  const [currentHour, setCurrentHour] = useState(8);
  const [dayOfYear, setDayOfYear] = useState(180);
  const [weather, setWeather] = useState(DEFAULT_WEATHER);
  const [obstacles, setObstacles] = useState(DEFAULT_CONFIG.obstacles);
  const [startHour, setStartHour] = useState(8);
  const [fabric, setFabric] = useState("mixed");
  const [effectiveSunMinutes, setEffectiveSunMinutes] = useState(0);
  const [totalSunMinutes, setTotalSunMinutes] = useState(0);
  const [isSimulating, setIsSimulating] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(false);
  const [speed, setSpeed] = useState(30);
  const [showHelp, setShowHelp] = useState(false);
  const helpRef = useRef(null);
  const { playSingleBeep, playAlertBeep, playSuccessSound, setEnabled } =
    useAudio();
  const lastStatusRef = useRef("drying");
  const prevHourRef = useRef(currentHour);

  const sunPosition = calculateSunPosition(currentHour, dayOfYear);
  const { sunrise, sunset } = getDaylightHours(dayOfYear);
  const uvIndex = calculateUVIndex(
    sunPosition.altitude,
    weather.cloudCover / 100,
  );
  const shadowInfo = calculateShadowInfo(obstacles, sunPosition);
  const conditions = { ...weather, uvIndex, inDirectSun: !shadowInfo.inShadow };
  const dryingRate = calculateDryingRate(conditions);
  const estimatedDryTime = estimateDryingTime(fabric, conditions);
  const dryProgress = calculateDryingProgress(effectiveSunMinutes, fabric);
  const status = determineStatus({
    dryProgress,
    totalSunMinutes,
    inDirectSun: !shadowInfo.inShadow,
    maxRecommendedMinutes: getFabricRecommendations(fabric).maxSunHours * 60,
  });
  const night = sunPosition.altitude <= 0;
  const loadTitle =
    dryProgress >= 100
      ? "Fresh & ready."
      : isSimulating
        ? "Let nature do its thing."
        : dryProgress > 0
          ? "Taking a little pause."
          : "Ready when you are.";
  const progressText =
    dryProgress >= 100
      ? "Ready to bring inside"
      : night
        ? "Waiting for daylight"
        : shadowInfo.inShadow
          ? "Drying gently in the shade"
          : "Soaking up the sunshine";

  useEffect(() => {
    setEnabled(soundEnabled);
  }, [soundEnabled, setEnabled]);

  useEffect(() => {
    if (status !== lastStatusRef.current) {
      if (soundEnabled) {
        if (status === "almostDone") playSingleBeep();
        if (status === "done") playSuccessSound();
        if (status === "overExposure") playAlertBeep();
      }
      lastStatusRef.current = status;
    }
  }, [status, soundEnabled, playSingleBeep, playSuccessSound, playAlertBeep]);

  useEffect(() => {
    if (!isSimulating) return;
    const timer = setInterval(() => {
      setCurrentHour((previous) => {
        const next = previous + speed / 600;
        if (next >= sunset + 1) {
          setIsSimulating(false);
          return sunset + 1;
        }
        return next;
      });
    }, 100);
    return () => clearInterval(timer);
  }, [isSimulating, sunset, speed]);

  useEffect(() => {
    const hourDiff = currentHour - prevHourRef.current;
    prevHourRef.current = currentHour;
    if (hourDiff > 0 && hourDiff < 1 && sunPosition.altitude > 0) {
      setEffectiveSunMinutes(
        (previous) => previous + hourDiff * 60 * dryingRate,
      );
      if (!shadowInfo.inShadow)
        setTotalSunMinutes((previous) => previous + hourDiff * 60);
    }
  }, [currentHour, shadowInfo.inShadow, dryingRate, sunPosition.altitude]);

  useEffect(() => {
    if (showHelp) helpRef.current?.showModal();
    else helpRef.current?.close();
  }, [showHelp]);

  const inspectTime = (hour) => {
    setIsSimulating(false);
    prevHourRef.current = hour;
    setCurrentHour(hour);
  };
  const resetSimulation = () => {
    inspectTime(startHour);
    setEffectiveSunMinutes(0);
    setTotalSunMinutes(0);
    lastStatusRef.current = "drying";
  };
  const chooseFabric = (value) => {
    setFabric(value);
    resetSimulation();
  };
  const canRun = currentHour < sunset + 1;
  const remaining = Math.max(
    0,
    Math.round(estimatedDryTime * (1 - dryProgress / 100)),
  );

  return (
    <div className="app">
      <header className="app-header">
        <a className="brand" href="./" aria-label="SunDry home">
          <span className="brand-symbol">
            <Icon name="sun" size={26} />
          </span>
          sun<span className="brand-light">dry</span>
          <span className="brand-period">.</span>
        </a>
        <span className="header-note">
          A little science. A little sunshine.
        </span>
        <button className="text-button" onClick={() => setShowHelp(true)}>
          How it works <Icon name="info" size={16} />
        </button>
      </header>
      <main>
        <div className="intro">
          <div>
            <p className="eyebrow">
              <span className="tiny-sun" /> THE ART OF AIR DRYING
            </p>
            <h1>
              Make it a drying day<span>.</span>
            </h1>
            <p className="intro-copy">
              Find the sweet spot between sunshine, shade, and a little breeze.
            </p>
          </div>
          <div className="model-label">
            <span className="status-dot" /> Interactive simulation
            <span>Explore a day at 25° N</span>
          </div>
        </div>
        <div className="app-main">
          <section className="scene-section" aria-label="Terrace and timeline">
            <div className="section-toolbar">
              <h2>Your outdoor space</h2>
              <div className="segmented">
                <button
                  aria-pressed={obstacles.length === 0}
                  onClick={() => setObstacles([])}
                >
                  Open terrace
                </button>
                <button
                  aria-pressed={obstacles.length > 0}
                  onClick={() => setObstacles(DEFAULT_CONFIG.obstacles)}
                >
                  With obstacles
                </button>
              </div>
            </div>
            <SceneView
              config={{ ...DEFAULT_CONFIG, obstacles }}
              sunPosition={sunPosition}
              windSpeed={weather.windSpeed}
            />
            <div className="timeline-card">
              <TimeSlider
                value={currentHour}
                onChange={inspectTime}
                sunrise={sunrise}
                sunset={sunset}
              />
              <div className="simulation-controls">
                <button
                  className="primary-button"
                  onClick={() => setIsSimulating((previous) => !previous)}
                  disabled={!canRun && !isSimulating}
                >
                  <Icon name={isSimulating ? "pause" : "play"} size={17} />
                  {isSimulating ? "Pause simulation" : "Start simulation"}
                </button>
                <button
                  className="icon-button"
                  onClick={resetSimulation}
                  aria-label="Reset simulation"
                  title="Reset simulation"
                >
                  <Icon name="reset" size={18} />
                </button>
                <label className="speed-select">
                  <span>Speed</span>
                  <select
                    value={speed}
                    onChange={(event) => setSpeed(Number(event.target.value))}
                  >
                    <option value={15}>15 min / sec</option>
                    <option value={30}>30 min / sec</option>
                    <option value={60}>60 min / sec</option>
                  </select>
                </label>
                <span
                  className={`run-indicator ${isSimulating ? "running" : ""}`}
                >
                  <span />
                  {isSimulating ? "Running" : "Paused"}
                </span>
              </div>
            </div>
            <div className="space-settings">
              <ObstaclePanel obstacles={obstacles} onChange={setObstacles} />
              <details className="scenario-settings">
                <summary>
                  Day & start time <span>Adjust scenario</span>
                </summary>
                <div className="scenario-fields">
                  <label>
                    Start hour
                    <input
                      type="number"
                      min="0"
                      max="23"
                      step=".5"
                      value={startHour}
                      onChange={(event) => {
                        const v = event.target.valueAsNumber;
                        if (Number.isFinite(v))
                          setStartHour(Math.max(0, Math.min(23, v)));
                      }}
                    />
                  </label>
                  <label>
                    Day of year
                    <input
                      type="number"
                      min="1"
                      max="365"
                      value={dayOfYear}
                      onChange={(event) => {
                        const v = event.target.valueAsNumber;
                        if (Number.isFinite(v))
                          setDayOfYear(
                            Math.max(1, Math.min(365, Math.round(v))),
                          );
                      }}
                    />
                  </label>
                </div>
                <p>
                  Start time applies when you reset the load. Solar time follows
                  the selected day.
                </p>
              </details>
            </div>
          </section>
          <aside className="side-panel">
            <section className="load-card">
              <div className="card-topline">
                <span>YOUR LAUNDRY</span>
                <button
                  className="sound-button"
                  onClick={() => setSoundEnabled((previous) => !previous)}
                  aria-label={
                    soundEnabled ? "Mute alerts" : "Enable sound alerts"
                  }
                  aria-pressed={soundEnabled}
                  title={soundEnabled ? "Mute alerts" : "Enable sound alerts"}
                >
                  <Icon name={soundEnabled ? "sound" : "mute"} size={17} />
                </button>
              </div>
              <h2>{loadTitle}</h2>
              <label className="fabric-label">
                <Icon name="shirt" size={18} />
                <select
                  aria-label="Fabric type"
                  value={fabric}
                  onChange={(event) => chooseFabric(event.target.value)}
                >
                  {Object.entries(FABRICS).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
              <div className="progress-orbit">
                <svg viewBox="0 0 220 220" aria-hidden="true">
                  <circle className="orbit-track" cx="110" cy="110" r="95" />
                  <circle
                    className="orbit-fill"
                    cx="110"
                    cy="110"
                    r="95"
                    pathLength="100"
                    strokeDasharray={`${dryProgress} 100`}
                    transform="rotate(-90 110 110)"
                  />
                </svg>
                <div className="orbit-content">
                  <Icon name={dryProgress >= 100 ? "check" : "sun"} size={25} />
                  <strong>
                    {Math.round(dryProgress)}
                    <span>%</span>
                  </strong>
                  <span>
                    {dryProgress >= 100
                      ? "ready for the day"
                      : "dry & counting"}
                  </span>
                </div>
              </div>
              <div className="load-status">
                <span className="status-dot" />
                {progressText}
              </div>
              <div className="load-metrics">
                <div>
                  <span>Est. remaining</span>
                  <strong>
                    {night && dryProgress < 100 ? "Daylight" : `${remaining}`}
                    <small>{!night || dryProgress >= 100 ? "min" : ""}</small>
                  </strong>
                </div>
                <div>
                  <span>Direct sunshine</span>
                  <strong>
                    {Math.round(totalSunMinutes)}
                    <small>min</small>
                  </strong>
                </div>
              </div>
              <p className="estimate-note">
                Estimate at current conditions. Weather and shade can change it.
              </p>
              {status === "overExposure" && (
                <p className="exposure-warning">
                  Time to check your load. Extended sun exposure can fade
                  fabric.
                </p>
              )}
            </section>
            <WeatherControls weather={weather} onChange={setWeather} />
            <div className="day-insight">
              <Icon name={shadowInfo.inShadow ? "cloud" : "sun"} size={23} />
              <div>
                <strong>
                  {night
                    ? "A rest for the sun."
                    : shadowInfo.inShadow
                      ? "Shade is still a good place."
                      : "A good moment for sunshine."}
                </strong>
                <p>
                  {night
                    ? "This model pauses drying overnight. Move the clock to daylight to explore."
                    : shadowInfo.inShadow
                      ? "Air and warmth keep the load drying, just at a gentler pace."
                      : "A little airflow goes a long way. Try a stronger breeze."}
                </p>
              </div>
            </div>
          </aside>
        </div>
      </main>
      <footer className="app-footer">
        <span>Made for slower, sunnier days.</span>
        <span>
          Illustrative model · manually set weather{" "}
          <span className="footer-dot">•</span> SunDry 01
        </span>
      </footer>
      <dialog
        ref={helpRef}
        onClose={() => setShowHelp(false)}
        className="help-dialog"
      >
        <button
          className="icon-button help-close"
          onClick={() => setShowHelp(false)}
          aria-label="Close help"
        >
          <Icon name="close" />
        </button>
        <span className="eyebrow">A LITTLE SCIENCE</span>
        <h2>Let the day unfold.</h2>
        <p>
          Choose a fabric and outdoor space, set the weather, then start the
          simulation. SunDry combines temperature, humidity, wind, sunlight, and
          nearby obstacles into a relative drying rate.
        </p>
        <ol>
          <li>Start the simulation to accumulate drying progress.</li>
          <li>
            Scrub the clock to inspect shadows. Scrubbing pauses the load and
            adds no drying time.
          </li>
          <li>Try an open terrace or edit obstacles to compare sunlight.</li>
          <li>
            Reset to begin a fresh load. Changing fabric starts fresh, too.
          </li>
        </ol>
        <p className="help-disclaimer">
          The terrace is an illustration, not a to-scale site plan. The solar
          model uses 25° N and solar noon at 12:00. It is not calibrated against
          real laundry or connected to live weather.
        </p>
        <button className="primary-button" onClick={() => setShowHelp(false)}>
          Let’s try it <Icon name="arrow" size={16} />
        </button>
      </dialog>
    </div>
  );
}
