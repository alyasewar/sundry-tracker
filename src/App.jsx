import { useState, useEffect, useRef } from 'react';
import LCDScreen from './components/lcd/LCDScreen';
import SceneView from './components/simulation/SceneView';
import { DEFAULT_CONFIG, calculateShadowInfo } from './utils/sceneModel';
import ObstaclePanel from './components/simulation/ObstaclePanel';
import TimeSlider from './components/controls/TimeSlider';
import WeatherControls from './components/controls/WeatherControls';
import useAudio from './hooks/useAudio';
import { 
  calculateSunPosition, 
  calculateUVIndex, 
  getDaylightHours,
  formatTime,
} from './utils/sunCalculations';
import {
  calculateDryingRate,
  calculateDryingProgress,
  determineStatus,
  estimateDryingTime,
} from './utils/dryingScience';
import './App.css';

const DEFAULT_WEATHER = {
  temperature: 28,
  humidity: 60,
  windSpeed: 1,
  cloudCover: 10,
};

export default function App() {
  // Time state
  const [currentHour, setCurrentHour] = useState(10);
  const [dayOfYear, setDayOfYear] = useState(180);
  
  // Weather state
  const [weather, setWeather] = useState(DEFAULT_WEATHER);
  
  // Scene config state
  const [obstacles, setObstacles] = useState(DEFAULT_CONFIG.obstacles);
  
  // Simulation state
  const [startHour, setStartHour] = useState(8);
  const [effectiveSunMinutes, setEffectiveSunMinutes] = useState(0);
  const [totalSunMinutes, setTotalSunMinutes] = useState(0);
  const [isSimulating, setIsSimulating] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  
  // Audio
  const { playSingleBeep, playAlertBeep, playSuccessSound, setEnabled } = useAudio();
  
  // Refs for tracking
  const lastStatusRef = useRef('drying');
  const simulationRef = useRef(null);
  const prevHourRef = useRef(currentHour);

  // Calculate sun position
  const sunPosition = calculateSunPosition(currentHour, dayOfYear);
  const { sunrise, sunset } = getDaylightHours(dayOfYear);
  const uvIndex = calculateUVIndex(sunPosition.altitude, weather.cloudCover / 100);

  // Check shadow using the new calculation
  const shadowInfo = calculateShadowInfo(obstacles, sunPosition);
  const inShadow = shadowInfo.inShadow;

  // Calculate drying progress
  const dryingRate = calculateDryingRate({
    temperature: weather.temperature,
    humidity: weather.humidity,
    uvIndex,
    windSpeed: weather.windSpeed,
    inDirectSun: !inShadow,
  });

  const estimatedDryTime = estimateDryingTime('mixed', {
    temperature: weather.temperature,
    humidity: weather.humidity,
    uvIndex,
    windSpeed: weather.windSpeed,
    inDirectSun: !inShadow,
  });

  const dryProgress = calculateDryingProgress(effectiveSunMinutes, 'mixed');
  
  const status = determineStatus({
    dryProgress,
    totalSunMinutes,
    inDirectSun: !inShadow,
    maxRecommendedMinutes: 300,
  });

  // Handle status changes and play sounds
  useEffect(() => {
    if (!soundEnabled) return;
    
    if (status !== lastStatusRef.current) {
      switch (status) {
        case 'almostDone':
          playSingleBeep();
          break;
        case 'done':
          playSuccessSound();
          break;
        case 'overExposure':
          playAlertBeep();
          break;
      }
      lastStatusRef.current = status;
    }
  }, [status, soundEnabled, playSingleBeep, playSuccessSound, playAlertBeep]);

  // Update audio enabled state
  useEffect(() => {
    setEnabled(soundEnabled);
  }, [soundEnabled, setEnabled]);

  // Simulation loop
  useEffect(() => {
    if (isSimulating) {
      simulationRef.current = setInterval(() => {
        setCurrentHour(prev => {
          const next = prev + 0.05;
          if (next >= sunset + 1) {
            setIsSimulating(false);
            return sunset + 1;
          }
          return next;
        });
      }, 100);
    } else {
      clearInterval(simulationRef.current);
    }
    
    return () => clearInterval(simulationRef.current);
  }, [isSimulating, sunset]);

  // Update sun exposure tracking when time changes
  useEffect(() => {
    const hourDiff = currentHour - prevHourRef.current;
    prevHourRef.current = currentHour;
    
    if (hourDiff > 0 && hourDiff < 1 && sunPosition.altitude > 0) {
      const minutesDiff = hourDiff * 60;
      setEffectiveSunMinutes(prev => prev + minutesDiff * dryingRate);
      
      if (!inShadow) {
        setTotalSunMinutes(prev => prev + minutesDiff);
      }
    }
  }, [currentHour, inShadow, dryingRate, sunPosition.altitude]);

  // Reset simulation
  const resetSimulation = () => {
    setCurrentHour(startHour);
    setEffectiveSunMinutes(0);
    setTotalSunMinutes(0);
    setIsSimulating(false);
    lastStatusRef.current = 'drying';
    prevHourRef.current = startHour;
  };

  const config = { ...DEFAULT_CONFIG, obstacles };

  return (
    <div className="app">
      <header className="app-header">
        <h1>SunDry Tracker</h1>
        <p>Clothes drying sun exposure simulator</p>
      </header>

      <main className="app-main">
        {/* Main Scene View */}
        <div className="scene-section">
          <SceneView
            config={config}
            sunPosition={sunPosition}
          />
          
          <div className="time-control-section">
            <TimeSlider
              value={currentHour}
              onChange={(h) => {
                // Inspecting a time of day must not add drying exposure.
                setIsSimulating(false);
                prevHourRef.current = h;
                setCurrentHour(h);
              }}
              sunrise={sunrise}
              sunset={sunset}
            />
            
            <div className="simulation-controls">
              <button 
                className={`sim-btn ${isSimulating ? 'stop' : 'start'}`}
                onClick={() => setIsSimulating(!isSimulating)}
              >
                {isSimulating ? 'Pause' : 'Simulate'}
              </button>
              <button className="sim-btn reset" onClick={resetSimulation}>
                Reset
              </button>
              <label className="sound-toggle">
                <input
                  type="checkbox"
                  checked={soundEnabled}
                  onChange={(e) => setSoundEnabled(e.target.checked)}
                />
                Sound
              </label>
            </div>
          </div>
        </div>

        {/* Side Panel */}
        <div className="side-panel">
          {/* LCD Display */}
          <div className="panel-section lcd-section">
            <LCDScreen
              status={status}
              dryProgress={dryProgress}
              sunExposureMinutes={Math.round(totalSunMinutes)}
              temperature={weather.temperature}
              time={formatTime(currentHour)}
              uvIndex={uvIndex}
            />
            
            <div className="lcd-stats">
              <div className="stat-item">
                <span className="stat-label">Drying Rate</span>
                <span className="stat-value">{dryingRate.toFixed(2)}x</span>
              </div>
              <div className="stat-item">
                <span className="stat-label">Est. Time</span>
                <span className="stat-value">{Math.round(estimatedDryTime)}min</span>
              </div>
              <div className="stat-item">
                <span className="stat-label">Effective</span>
                <span className="stat-value">{Math.round(effectiveSunMinutes)}min</span>
              </div>
            </div>
          </div>

          {/* Obstacle Panel */}
          <ObstaclePanel
            obstacles={obstacles}
            onChange={setObstacles}
          />

          {/* Weather Controls */}
          <div className="panel-section">
            <WeatherControls
              weather={weather}
              onChange={setWeather}
            />
          </div>

          {/* Settings */}
          <div className="panel-section settings-section">
            <div className="settings-row">
              <label>
                <span>Start Hour</span>
                <input
                  type="number"
                  min={0}
                  max={12}
                  step={0.5}
                  value={startHour}
                  onChange={(e) => setStartHour(parseFloat(e.target.value))}
                />
              </label>
              <label>
                <span>Day of Year</span>
                <input
                  type="number"
                  min={1}
                  max={365}
                  value={dayOfYear}
                  onChange={(e) => setDayOfYear(parseInt(e.target.value))}
                />
              </label>
            </div>
          </div>
        </div>
      </main>

      <footer className="app-footer">
        <p>Raspberry Pi Sun Exposure Tracker Prototype</p>
      </footer>
    </div>
  );
}
