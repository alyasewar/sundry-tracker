import { useState } from 'react';
import './ObstaclePanel.css';

const DIRECTIONS = [
  { value: 0, label: 'North', icon: '↑' },
  { value: 45, label: 'NE', icon: '↗' },
  { value: 90, label: 'East', icon: '→' },
  { value: 135, label: 'SE', icon: '↘' },
  { value: 180, label: 'South', icon: '↓' },
  { value: 225, label: 'SW', icon: '↙' },
  { value: 270, label: 'West', icon: '←' },
  { value: 315, label: 'NW', icon: '↖' },
];

export default function ObstaclePanel({ obstacles, onChange }) {
  const [expandedId, setExpandedId] = useState(null);

  const updateObstacle = (id, field, value) => {
    const updated = obstacles.map(o => 
      o.id === id ? { ...o, [field]: typeof value === 'string' && !isNaN(value) ? parseFloat(value) : value } : o
    );
    onChange(updated);
  };

  const removeObstacle = (id) => {
    onChange(obstacles.filter(o => o.id !== id));
    if (expandedId === id) setExpandedId(null);
  };

  const addObstacle = () => {
    const newObstacle = {
      id: `obstacle-${Date.now()}`,
      name: 'New Wall',
      height: 2.0,
      distance: 1.0,
      direction: 0,
      width: 3,
      color: '#' + Math.floor(Math.random()*16777215).toString(16).padStart(6, '0'),
    };
    onChange([...obstacles, newObstacle]);
    setExpandedId(newObstacle.id);
  };

  return (
    <div className="obstacle-panel">
      <div className="panel-header">
        <h3>Obstacles</h3>
        <button className="add-btn" onClick={addObstacle}>+ Add</button>
      </div>

      <div className="obstacle-list">
        {obstacles.map(obstacle => (
          <div 
            key={obstacle.id}
            className={`obstacle-card ${expandedId === obstacle.id ? 'expanded' : ''}`}
          >
            <div 
              className="obstacle-header"
              onClick={() => setExpandedId(expandedId === obstacle.id ? null : obstacle.id)}
            >
              <div 
                className="obstacle-color"
                style={{ backgroundColor: obstacle.color }}
              />
              <div className="obstacle-info">
                <span className="obstacle-name">{obstacle.name}</span>
                <span className="obstacle-meta">
                  {obstacle.height}m tall · {obstacle.distance}m away · {DIRECTIONS.find(d => d.value === obstacle.direction)?.label}
                </span>
              </div>
              <button 
                className="delete-btn"
                onClick={(e) => { e.stopPropagation(); removeObstacle(obstacle.id); }}
              >
                ×
              </button>
            </div>

            {expandedId === obstacle.id && (
              <div className="obstacle-details">
                <div className="detail-row">
                  <label>Name</label>
                  <input
                    type="text"
                    value={obstacle.name}
                    onChange={(e) => updateObstacle(obstacle.id, 'name', e.target.value)}
                  />
                </div>

                <div className="detail-row">
                  <label>Height (m)</label>
                  <input
                    type="number"
                    step="0.1"
                    min="0.1"
                    value={obstacle.height}
                    onChange={(e) => updateObstacle(obstacle.id, 'height', e.target.value)}
                  />
                </div>

                <div className="detail-row">
                  <label>Distance (m)</label>
                  <input
                    type="number"
                    step="0.1"
                    min="0.1"
                    value={obstacle.distance}
                    onChange={(e) => updateObstacle(obstacle.id, 'distance', e.target.value)}
                  />
                </div>

                <div className="detail-row direction-row">
                  <label>Direction from hanger</label>
                  <div className="direction-grid">
                    {DIRECTIONS.map(dir => (
                      <button
                        key={dir.value}
                        className={`direction-btn ${obstacle.direction === dir.value ? 'active' : ''}`}
                        onClick={() => updateObstacle(obstacle.id, 'direction', dir.value)}
                        title={dir.label}
                      >
                        {dir.icon}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="detail-row">
                  <label>Color</label>
                  <input
                    type="color"
                    value={obstacle.color}
                    onChange={(e) => updateObstacle(obstacle.id, 'color', e.target.value)}
                    className="color-input"
                  />
                </div>
              </div>
            )}
          </div>
        ))}
      </div>

      {obstacles.length === 0 && (
        <div className="empty-state">
          No obstacles defined. Add walls or buildings that may block sunlight.
        </div>
      )}
    </div>
  );
}
