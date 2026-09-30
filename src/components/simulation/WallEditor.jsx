import { useState, useRef, useEffect } from 'react';
import { calculateShadowLength } from '../../utils/sunCalculations';
import './WallEditor.css';

// Default walls based on user's measurements
const DEFAULT_WALLS = [
  {
    id: 'house',
    name: 'House',
    height: 9.03,      // 9030mm
    distance: 1.0,     // 1 meter from hanger
    direction: 270,    // West side (house is to the west)
    color: '#8b4513',
    editable: true,
  },
  {
    id: 'wall',
    name: 'Wall',
    height: 2.35,      // 2350mm
    distance: 0.5,     // 50cm from hanger
    direction: 180,    // South side
    color: '#696969',
    editable: true,
  },
];

// Scale: 1 meter = 30 pixels (smaller scale for compact view)
const SCALE = 30;
const CANVAS_SIZE = 280;
const CENTER = CANVAS_SIZE / 2;

export default function WallEditor({ 
  walls = DEFAULT_WALLS, 
  onWallsChange, 
  sunPosition = { altitude: 45, azimuth: 180 },
}) {
  const [localWalls, setLocalWalls] = useState(walls);
  const [selectedWall, setSelectedWall] = useState(null);
  const canvasRef = useRef(null);

  useEffect(() => {
    const drawScene = () => {
      const canvas = canvasRef.current;
      if (!canvas) return;

      const ctx = canvas.getContext('2d');
      ctx.clearRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);

      // Draw background with subtle grid
      ctx.fillStyle = '#0d0d1a';
      ctx.fillRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);

      // Draw grid
      ctx.strokeStyle = '#1A1A2E';
      ctx.lineWidth = 1;
      for (let i = 0; i <= CANVAS_SIZE; i += SCALE) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i, CANVAS_SIZE);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, i);
        ctx.lineTo(CANVAS_SIZE, i);
        ctx.stroke();
      }

      // Draw sun rays from edge
      drawSunRays(ctx, sunPosition);

      // Draw gradient shadows
      localWalls.forEach(wall => {
        drawGradientShadow(ctx, wall, sunPosition);
      });

      // Draw light area (where sun hits)
      drawLightArea(ctx, sunPosition);

      // Draw walls
      localWalls.forEach(wall => {
        drawWall(ctx, wall, wall.id === selectedWall);
      });

      // Draw hanger position
      drawHanger(ctx, sunPosition);

      // Draw compass (smaller)
      drawCompass(ctx, sunPosition);

      // Draw sun status
      drawSunStatus(ctx, sunPosition);
    };

    const drawSunRays = (ctx, sun) => {
      if (sun.altitude <= 0) return;

      const sunAngle = (sun.azimuth - 90) * (Math.PI / 180);
      const intensity = Math.min(1, sun.altitude / 60);

      // Calculate sun position at edge of canvas
      const edgeDistance = CANVAS_SIZE * 0.6;
      const sunX = CENTER - Math.cos(sunAngle) * edgeDistance;
      const sunY = CENTER - Math.sin(sunAngle) * edgeDistance;

      // Draw rays
      ctx.save();
      const rayCount = 12;
      for (let i = 0; i < rayCount; i++) {
        const rayAngle = sunAngle + (i - rayCount/2) * 0.15;
        const rayLength = CANVAS_SIZE * 1.5;

        const gradient = ctx.createLinearGradient(
          sunX, sunY,
          sunX + Math.cos(rayAngle) * rayLength,
          sunY + Math.sin(rayAngle) * rayLength
        );
        gradient.addColorStop(0, `rgba(255, 200, 50, ${0.15 * intensity})`);
        gradient.addColorStop(0.3, `rgba(255, 180, 50, ${0.08 * intensity})`);
        gradient.addColorStop(1, 'rgba(255, 180, 50, 0)');

        ctx.strokeStyle = gradient;
        ctx.lineWidth = 8;
        ctx.beginPath();
        ctx.moveTo(sunX, sunY);
        ctx.lineTo(
          sunX + Math.cos(rayAngle) * rayLength,
          sunY + Math.sin(rayAngle) * rayLength
        );
        ctx.stroke();
      }

      // Draw sun glow at edge
      const glowGradient = ctx.createRadialGradient(sunX, sunY, 0, sunX, sunY, 40);
      glowGradient.addColorStop(0, `rgba(255, 220, 100, ${0.6 * intensity})`);
      glowGradient.addColorStop(0.5, `rgba(255, 180, 50, ${0.3 * intensity})`);
      glowGradient.addColorStop(1, 'rgba(255, 150, 50, 0)');

      ctx.fillStyle = glowGradient;
      ctx.beginPath();
      ctx.arc(sunX, sunY, 40, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    };

    const drawLightArea = (ctx, sun) => {
      if (sun.altitude <= 0) return;

      const intensity = Math.min(0.15, (sun.altitude / 90) * 0.2);

      // Subtle warm overlay on non-shadowed areas
      ctx.save();
      ctx.fillStyle = `rgba(255, 200, 100, ${intensity})`;
      ctx.fillRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);
      ctx.restore();
    };

    const drawCompass = (ctx, sun) => {
      const cx = 30;
      const cy = 30;
      const r = 20;

      ctx.save();
      ctx.fillStyle = '#1A1A2E';
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#333';
      ctx.lineWidth = 1;
      ctx.stroke();

      // N/S/E/W labels
      ctx.fillStyle = '#666';
      ctx.font = '8px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('N', cx, cy - r + 6);
      ctx.fillText('S', cx, cy + r - 6);
      ctx.fillText('E', cx + r - 6, cy);
      ctx.fillText('W', cx - r + 6, cy);

      // Sun position indicator
      if (sun.altitude > 0) {
        const angle = (sun.azimuth - 90) * (Math.PI / 180);
        const x = cx + Math.cos(angle) * (r - 6);
        const y = cy + Math.sin(angle) * (r - 6);

        ctx.fillStyle = '#ffcc00';
        ctx.beginPath();
        ctx.arc(x, y, 4, 0, Math.PI * 2);
        ctx.fill();

        ctx.shadowColor = '#ffcc00';
        ctx.shadowBlur = 6;
        ctx.fill();
      }

      ctx.restore();
    };

    const drawWall = (ctx, wall, isSelected) => {
      const angle = (wall.direction - 90) * (Math.PI / 180);
      const distance = wall.distance * SCALE;

      const wx = CENTER + Math.cos(angle) * distance;
      const wy = CENTER + Math.sin(angle) * distance;

      const wallLength = 2.5 * SCALE;
      const perpAngle = angle + Math.PI / 2;

      const x1 = wx + Math.cos(perpAngle) * wallLength / 2;
      const y1 = wy + Math.sin(perpAngle) * wallLength / 2;
      const x2 = wx - Math.cos(perpAngle) * wallLength / 2;
      const y2 = wy - Math.sin(perpAngle) * wallLength / 2;

      ctx.save();

      // Wall shadow/depth
      ctx.strokeStyle = '#000';
      ctx.lineWidth = Math.min(14, wall.height * 1.5) + 2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x1 + 2, y1 + 2);
      ctx.lineTo(x2 + 2, y2 + 2);
      ctx.stroke();

      // Main wall
      ctx.strokeStyle = wall.color;
      ctx.lineWidth = Math.min(14, wall.height * 1.5);

      if (isSelected) {
        ctx.shadowColor = '#00ff00';
        ctx.shadowBlur = 10;
      }

      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();

      // Label
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 9px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`${wall.name}`, wx, wy - 12);
      ctx.font = '8px monospace';
      ctx.fillStyle = '#aaa';
      ctx.fillText(`${wall.height}m`, wx, wy - 3);
      ctx.restore();
    };

    const drawGradientShadow = (ctx, wall, sun) => {
      if (sun.altitude <= 0) return;

      const angle = (wall.direction - 90) * (Math.PI / 180);
      const distance = wall.distance * SCALE;

      const shadowLen = Math.min(calculateShadowLength(wall.height, sun.altitude) * SCALE, CANVAS_SIZE);

      const sunAngle = (sun.azimuth - 90) * (Math.PI / 180);
      const wallAngle = angle;
      const angleDiff = Math.abs(Math.atan2(Math.sin(sunAngle - wallAngle), Math.cos(sunAngle - wallAngle)));

      if (angleDiff > Math.PI / 2) return;

      const wx = CENTER + Math.cos(angle) * distance;
      const wy = CENTER + Math.sin(angle) * distance;
      const wallLength = 2.5 * SCALE;
      const perpAngle = angle + Math.PI / 2;

      const x1 = wx + Math.cos(perpAngle) * wallLength / 2;
      const y1 = wy + Math.sin(perpAngle) * wallLength / 2;
      const x2 = wx - Math.cos(perpAngle) * wallLength / 2;
      const y2 = wy - Math.sin(perpAngle) * wallLength / 2;

      const shadowAngle = angle + Math.PI;
      const sx1 = x1 + Math.cos(shadowAngle) * shadowLen;
      const sy1 = y1 + Math.sin(shadowAngle) * shadowLen;
      const sx2 = x2 + Math.cos(shadowAngle) * shadowLen;
      const sy2 = y2 + Math.sin(shadowAngle) * shadowLen;

      // Create gradient shadow
      ctx.save();

      // Gradient from wall to shadow end
      const gradientX = (x1 + x2) / 2;
      const gradientY = (y1 + y2) / 2;
      const gradientEndX = (sx1 + sx2) / 2;
      const gradientEndY = (sy1 + sy2) / 2;

      const gradient = ctx.createLinearGradient(gradientX, gradientY, gradientEndX, gradientEndY);
      gradient.addColorStop(0, 'rgba(0, 0, 20, 0.7)');
      gradient.addColorStop(0.3, 'rgba(0, 0, 20, 0.5)');
      gradient.addColorStop(0.7, 'rgba(0, 0, 20, 0.2)');
      gradient.addColorStop(1, 'rgba(0, 0, 20, 0)');

      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.lineTo(sx2, sy2);
      ctx.lineTo(sx1, sy1);
      ctx.closePath();
      ctx.fill();

      ctx.restore();
    };

    const drawHanger = (ctx, sun) => {
      const isInShadow = checkIfHangerInShadow(sun);

      ctx.save();

      // Glow effect if in sun
      if (!isInShadow && sun.altitude > 0) {
        ctx.shadowColor = '#ffcc00';
        ctx.shadowBlur = 15;
        ctx.fillStyle = 'rgba(255, 200, 100, 0.3)';
        ctx.beginPath();
        ctx.arc(CENTER, CENTER, 20, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
      }

      // Hanger frame
      ctx.strokeStyle = isInShadow ? '#666' : '#00ff00';
      ctx.lineWidth = 2;

      ctx.beginPath();
      ctx.moveTo(CENTER - 12, CENTER - 4);
      ctx.lineTo(CENTER + 12, CENTER - 4);
      ctx.moveTo(CENTER, CENTER - 4);
      ctx.lineTo(CENTER, CENTER + 12);
      ctx.stroke();

      // Clothes
      ctx.fillStyle = isInShadow ? '#3a5a7f' : '#4a9eff';
      ctx.fillRect(CENTER - 10, CENTER, 6, 10);
      ctx.fillStyle = isInShadow ? '#994444' : '#ff6b6b';
      ctx.fillRect(CENTER - 2, CENTER, 6, 12);
      ctx.fillStyle = isInShadow ? '#557755' : '#98d8aa';
      ctx.fillRect(CENTER + 6, CENTER, 5, 8);

      ctx.restore();
    };

    const drawSunStatus = (ctx, sun) => {
      const isInShadow = checkIfHangerInShadow(sun);

      ctx.save();

      // Status badge
      const badgeX = CANVAS_SIZE - 10;
      const badgeY = 20;

      ctx.fillStyle = isInShadow ? '#ffaa00' : '#00ff00';
      ctx.font = 'bold 10px monospace';
      ctx.textAlign = 'right';
      ctx.fillText(isInShadow ? 'SHADOW' : 'DIRECT SUN', badgeX, badgeY);

      // Sun info
      ctx.fillStyle = '#888';
      ctx.font = '9px monospace';
      ctx.fillText(`Alt ${sun.altitude.toFixed(0)}°`, badgeX, badgeY + 12);
      ctx.fillText(`Az ${sun.azimuth.toFixed(0)}°`, badgeX, badgeY + 22);

      ctx.restore();
    };

    const checkIfHangerInShadow = (sun) => {
      if (sun.altitude <= 0) return true;

      for (const wall of localWalls) {
        const angle = (wall.direction - 90) * (Math.PI / 180);
        const sunAngle = (sun.azimuth - 90) * (Math.PI / 180);

        const angleDiff = Math.abs(Math.atan2(
          Math.sin(sunAngle - angle),
          Math.cos(sunAngle - angle)
        ));

        if (angleDiff > Math.PI / 2) continue;

        const shadowLength = calculateShadowLength(wall.height, sun.altitude);
        if (shadowLength >= wall.distance) {
          return true;
        }
      }

      return false;
    };

    drawScene();
  }, [localWalls, sunPosition, selectedWall]);

  const handleWallChange = (wallId, field, value) => {
    const updated = localWalls.map(w => 
      w.id === wallId ? { ...w, [field]: parseFloat(value) || value } : w
    );
    setLocalWalls(updated);
    onWallsChange?.(updated);
  };

  const addWall = () => {
    const newWall = {
      id: `wall-${Date.now()}`,
      name: 'New Wall',
      height: 2.0,
      distance: 1.0,
      direction: 0,
      color: '#' + Math.floor(Math.random()*16777215).toString(16).padStart(6, '0'),
      editable: true,
    };
    const updated = [...localWalls, newWall];
    setLocalWalls(updated);
    onWallsChange?.(updated);
    setSelectedWall(newWall.id);
  };

  const removeWall = (wallId) => {
    const updated = localWalls.filter(w => w.id !== wallId);
    setLocalWalls(updated);
    onWallsChange?.(updated);
    if (selectedWall === wallId) setSelectedWall(null);
  };

  return (
    <div className="wall-editor">
      <div className="editor-layout">
        <div className="canvas-section">
          <canvas 
            ref={canvasRef}
            width={CANVAS_SIZE}
            height={CANVAS_SIZE}
            className="editor-canvas"
          />
        </div>
        
        <div className="wall-controls">
          <h4>Obstacles</h4>
          
          <div className="wall-list">
            {localWalls.map(wall => (
              <div 
                key={wall.id} 
                className={`wall-item ${selectedWall === wall.id ? 'selected' : ''}`}
                onClick={() => setSelectedWall(selectedWall === wall.id ? null : wall.id)}
              >
                <div className="wall-header">
                  <span className="wall-color" style={{ backgroundColor: wall.color }} />
                  <span className="wall-name">{wall.name}</span>
                  <span className="wall-height">{wall.height}m</span>
                  <button 
                    className="remove-btn"
                    onClick={(e) => { e.stopPropagation(); removeWall(wall.id); }}
                  >
                    x
                  </button>
                </div>
                
                {selectedWall === wall.id && (
                  <div className="wall-details">
                    <label>
                      Name
                      <input
                        type="text"
                        value={wall.name}
                        onChange={(e) => handleWallChange(wall.id, 'name', e.target.value)}
                      />
                    </label>
                    <label>
                      Height (m)
                      <input
                        type="number"
                        step="0.1"
                        value={wall.height}
                        onChange={(e) => handleWallChange(wall.id, 'height', e.target.value)}
                      />
                    </label>
                    <label>
                      Distance (m)
                      <input
                        type="number"
                        step="0.1"
                        value={wall.distance}
                        onChange={(e) => handleWallChange(wall.id, 'distance', e.target.value)}
                      />
                    </label>
                    <label>
                      Direction
                      <select
                        value={wall.direction}
                        onChange={(e) => handleWallChange(wall.id, 'direction', e.target.value)}
                      >
                        <option value={0}>North</option>
                        <option value={45}>NE</option>
                        <option value={90}>East</option>
                        <option value={135}>SE</option>
                        <option value={180}>South</option>
                        <option value={225}>SW</option>
                        <option value={270}>West</option>
                        <option value={315}>NW</option>
                      </select>
                    </label>
                  </div>
                )}
              </div>
            ))}
          </div>
          
          <button className="add-wall-btn" onClick={addWall}>
            + Add Obstacle
          </button>
        </div>
      </div>
    </div>
  );
}

export { DEFAULT_WALLS };
