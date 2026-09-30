import { useState } from "react";
import Icon from "../Icon";
import "./ObstaclePanel.css";

const DIRECTIONS = [
  { value: 0, label: "North" },
  { value: 45, label: "North east" },
  { value: 90, label: "East" },
  { value: 135, label: "South east" },
  { value: 180, label: "South" },
  { value: 225, label: "South west" },
  { value: 270, label: "West" },
  { value: 315, label: "North west" },
];
export default function ObstaclePanel({ obstacles, onChange }) {
  const [expanded, setExpanded] = useState(null);
  const update = (id, field, value) =>
    onChange(
      obstacles.map((item) =>
        item.id === id ? { ...item, [field]: value } : item,
      ),
    );
  const add = () => {
    const id = `obstacle-${Date.now()}`;
    onChange([
      ...obstacles,
      {
        id,
        name: "Garden wall",
        height: 2,
        distance: 1,
        direction: 180,
        width: 3,
        color: "#b6ad92",
      },
    ]);
    setExpanded(id);
  };
  return (
    <section className="obstacle-panel">
      <div className="panel-header">
        <h3>Around your clothesline</h3>
        <button className="add-obstacle" onClick={add}>
          <Icon name="plus" size={13} />
          Add obstacle
        </button>
      </div>
      <div className="obstacle-list">
        {obstacles.map((item) => (
          <div className="obstacle-card" key={item.id}>
            <div className="obstacle-header">
              <button
                className="obstacle-expander"
                aria-expanded={expanded === item.id}
                onClick={() =>
                  setExpanded(expanded === item.id ? null : item.id)
                }
              >
                <span
                  className="obstacle-color"
                  style={{ background: item.color }}
                />
                <span className="obstacle-info">
                  <strong>{item.name}</strong>
                  <small>
                    {item.height} m tall · {item.distance} m away ·{" "}
                    {
                      DIRECTIONS.find(
                        (direction) => direction.value === item.direction,
                      )?.label
                    }
                  </small>
                </span>
                <span className="expand-mark">
                  {expanded === item.id ? "−" : "+"}
                </span>
              </button>
              <button
                className="delete-obstacle"
                onClick={() =>
                  onChange(
                    obstacles.filter((obstacle) => obstacle.id !== item.id),
                  )
                }
                aria-label={`Remove ${item.name}`}
              >
                <Icon name="close" size={13} />
              </button>
            </div>
            {expanded === item.id && (
              <div className="obstacle-details">
                <label>
                  Name
                  <input
                    value={item.name}
                    onChange={(event) =>
                      update(item.id, "name", event.target.value)
                    }
                  />
                </label>
                {[
                  { field: "height", label: "Height (m)" },
                  { field: "distance", label: "Distance (m)" },
                  { field: "width", label: "Width (m)" },
                ].map(({ field, label }) => (
                  <label key={field}>
                    {label}
                    <input
                      type="number"
                      min=".1"
                      max="30"
                      step=".1"
                      value={item[field]}
                      onChange={(event) => {
                        const value = event.target.valueAsNumber;
                        if (Number.isFinite(value))
                          update(
                            item.id,
                            field,
                            Math.max(0.1, Math.min(30, value)),
                          );
                      }}
                    />
                  </label>
                ))}
                <label>
                  Direction
                  <select
                    value={item.direction}
                    onChange={(event) =>
                      update(item.id, "direction", Number(event.target.value))
                    }
                  >
                    {DIRECTIONS.map((direction) => (
                      <option key={direction.value} value={direction.value}>
                        {direction.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Color
                  <input
                    type="color"
                    value={item.color}
                    onChange={(event) =>
                      update(item.id, "color", event.target.value)
                    }
                  />
                </label>
              </div>
            )}
          </div>
        ))}
      </div>
      {!obstacles.length && (
        <p className="empty-obstacles">
          Open sky, all around. Add a wall or building to explore its shade.
        </p>
      )}
    </section>
  );
}
