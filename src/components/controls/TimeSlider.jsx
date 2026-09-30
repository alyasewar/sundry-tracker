import Icon from "../Icon";
import { formatTime } from "../../utils/sunCalculations";
import "./TimeSlider.css";

export default function TimeSlider({
  value = 12,
  onChange,
  sunrise = 6,
  sunset = 18,
}) {
  return (
    <div className="time-slider">
      <div className="time-header">
        <div>
          <span className="timeline-label">FOLLOW THE SUN</span>
          <span className="current-time">
            {formatTime(value)}
            <small>solar time</small>
          </span>
        </div>
        <div className="daylight-info">
          <Icon name="sun" size={15} />
          <span>
            {formatTime(sunrise)} — {formatTime(sunset)}
            <small>sunrise to sunset</small>
          </span>
        </div>
      </div>
      <div className="slider-container">
        <div
          className="daylight-bar"
          style={{
            left: `${(sunrise / 24) * 100}%`,
            width: `${((sunset - sunrise) / 24) * 100}%`,
          }}
        />
        <input
          aria-label="Time of day"
          type="range"
          min={0}
          max={24}
          step={0.1}
          value={value}
          onChange={(event) => onChange(Number(event.target.value))}
          className="time-input"
        />
        <div className="time-marks">
          <span>00:00</span>
          <span>06:00</span>
          <span>12:00</span>
          <span>18:00</span>
          <span>24:00</span>
        </div>
      </div>
    </div>
  );
}
