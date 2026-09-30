import Icon from "../Icon";
import "./WeatherControls.css";

export default function WeatherControls({ weather, onChange }) {
  const presets = {
    Sunny: { temperature: 30, humidity: 40, windSpeed: 1, cloudCover: 5 },
    Breezy: { temperature: 25, humidity: 45, windSpeed: 3, cloudCover: 20 },
    Overcast: { temperature: 20, humidity: 80, windSpeed: 0, cloudCover: 90 },
  };
  return (
    <section className="weather-controls" aria-label="Weather conditions">
      <div className="weather-heading">
        <h3>A forecast of your own</h3>
        <Icon name="sun" size={17} />
      </div>
      <div className="weather-presets">
        {Object.entries(presets).map(([name, values]) => (
          <button
            key={name}
            aria-pressed={Object.entries(values).every(
              ([key, value]) => weather[key] === value,
            )}
            onClick={() => onChange(values)}
          >
            {name}
          </button>
        ))}
      </div>
      {[
        {
          key: "temperature",
          label: "Temperature",
          icon: "thermometer",
          min: 10,
          max: 45,
          unit: "°C",
        },
        {
          key: "humidity",
          label: "Humidity",
          icon: "drop",
          min: 20,
          max: 100,
          unit: "%",
        },
        {
          key: "cloudCover",
          label: "Cloud cover",
          icon: "cloud",
          min: 0,
          max: 100,
          unit: "%",
        },
      ].map((item) => (
        <label className="weather-field" key={item.key}>
          <span>
            <Icon name={item.icon} size={15} />
            {item.label}
            <output>
              {weather[item.key]}
              {item.unit}
            </output>
          </span>
          <input
            aria-label={item.label}
            type="range"
            min={item.min}
            max={item.max}
            value={weather[item.key]}
            onChange={(event) =>
              onChange({ ...weather, [item.key]: Number(event.target.value) })
            }
          />
        </label>
      ))}
      <label className="wind-field">
        <span>
          <Icon name="wind" size={16} />
          Wind
        </span>
        <select
          value={weather.windSpeed}
          onChange={(event) =>
            onChange({ ...weather, windSpeed: Number(event.target.value) })
          }
        >
          <option value={0}>Still air</option>
          <option value={1}>Light breeze</option>
          <option value={2}>Moderate breeze</option>
          <option value={3}>Strong breeze</option>
        </select>
      </label>
    </section>
  );
}
