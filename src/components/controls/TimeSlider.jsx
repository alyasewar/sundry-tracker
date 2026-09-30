import './TimeSlider.css';

export default function TimeSlider({ 
  value = 12, 
  onChange, 
  sunrise = 6, 
  sunset = 18,
  showDaylight = true,
}) {
  const formatTime = (hour) => {
    const h = Math.floor(hour);
    const m = Math.round((hour - h) * 60);
    const period = h >= 12 ? 'PM' : 'AM';
    const displayHour = h > 12 ? h - 12 : h === 0 ? 12 : h;
    return `${displayHour}:${m.toString().padStart(2, '0')} ${period}`;
  };

  const daylightStart = ((sunrise / 24) * 100).toFixed(1);
  const daylightEnd = ((sunset / 24) * 100).toFixed(1);

  return (
    <div className="time-slider">
      <div className="time-header">
        <span className="current-time">{formatTime(value)}</span>
        {showDaylight && <span className="daylight-info">
          Sunrise: {formatTime(sunrise)} | Sunset: {formatTime(sunset)}
        </span>}
      </div>
      
      <div className="slider-container">
        {showDaylight && <div
          className="daylight-bar"
          style={{
            left: `${daylightStart}%`,
            width: `${daylightEnd - daylightStart}%`,
          }}
        />}
        <input
          type="range"
          min={0}
          max={24}
          step={0.1}
          value={value}
          onChange={(e) => onChange?.(parseFloat(e.target.value))}
          className="time-input"
        />
        <div className="time-marks">
          <span>12AM</span>
          <span>6AM</span>
          <span>12PM</span>
          <span>6PM</span>
          <span>12AM</span>
        </div>
      </div>
    </div>
  );
}
