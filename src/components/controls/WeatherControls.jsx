import './WeatherControls.css';

export default function WeatherControls({ 
  weather, 
  onChange,
}) {
  const handleChange = (field, value) => {
    onChange?.({ ...weather, [field]: value });
  };

  return (
    <div className="weather-controls">
      <h3>Weather Conditions</h3>
      
      <div className="control-grid">
        <div className="control-item">
          <label>
            <span className="control-icon">🌡️</span>
            Temperature
          </label>
          <div className="control-value">
            <input
              type="range"
              min={10}
              max={45}
              value={weather.temperature}
              onChange={(e) => handleChange('temperature', parseInt(e.target.value))}
            />
            <span className="value-display">{weather.temperature}°C</span>
          </div>
        </div>

        <div className="control-item">
          <label>
            <span className="control-icon">💧</span>
            Humidity
          </label>
          <div className="control-value">
            <input
              type="range"
              min={20}
              max={100}
              value={weather.humidity}
              onChange={(e) => handleChange('humidity', parseInt(e.target.value))}
            />
            <span className="value-display">{weather.humidity}%</span>
          </div>
        </div>

        <div className="control-item">
          <label>
            <span className="control-icon">💨</span>
            Wind
          </label>
          <div className="control-value">
            <select
              value={weather.windSpeed}
              onChange={(e) => handleChange('windSpeed', parseInt(e.target.value))}
            >
              <option value={0}>Calm</option>
              <option value={1}>Light breeze</option>
              <option value={2}>Moderate</option>
              <option value={3}>Strong</option>
            </select>
          </div>
        </div>

        <div className="control-item">
          <label>
            <span className="control-icon">☁️</span>
            Cloud Cover
          </label>
          <div className="control-value">
            <input
              type="range"
              min={0}
              max={100}
              value={weather.cloudCover}
              onChange={(e) => handleChange('cloudCover', parseInt(e.target.value))}
            />
            <span className="value-display">{weather.cloudCover}%</span>
          </div>
        </div>
      </div>

      <div className="weather-summary">
        <div className="summary-item">
          <span>Drying Conditions:</span>
          <span className={`condition-badge ${getDryingConditionClass(weather)}`}>
            {getDryingConditionText(weather)}
          </span>
        </div>
      </div>
    </div>
  );
}

function getDryingConditionClass(weather) {
  const score = calculateDryingScore(weather);
  if (score >= 70) return 'excellent';
  if (score >= 50) return 'good';
  if (score >= 30) return 'fair';
  return 'poor';
}

function getDryingConditionText(weather) {
  const score = calculateDryingScore(weather);
  if (score >= 70) return 'Excellent';
  if (score >= 50) return 'Good';
  if (score >= 30) return 'Fair';
  return 'Poor';
}

function calculateDryingScore(weather) {
  let score = 50;
  
  // Temperature contribution (optimal around 30°C)
  if (weather.temperature >= 25 && weather.temperature <= 35) {
    score += 20;
  } else if (weather.temperature >= 20 || weather.temperature <= 40) {
    score += 10;
  }
  
  // Humidity contribution (lower is better)
  score += (100 - weather.humidity) * 0.2;
  
  // Wind contribution
  score += weather.windSpeed * 10;
  
  // Cloud cover (less is better)
  score -= weather.cloudCover * 0.15;
  
  return Math.max(0, Math.min(100, score));
}
