import { useRef, useEffect, useMemo } from 'react';
import { calculateShadowLength } from '../../utils/sunCalculations';
import './SceneView.css';

// Your actual measurements
const DEFAULT_CONFIG = {
  hanger: { x: 0, y: 0, height: 1.7 }, // Hanger position and height
  obstacles: [
    {
      id: 'house',
      name: 'House',
      height: 9.03,      // 9030mm = 9.03m
      distance: 1.0,     // 1 meter from hanger
      direction: 270,    // West (where sun sets)
      width: 8,          // Visual width in meters
      color: '#5a4a3a',
    },
    {
      id: 'wall', 
      name: 'Wall',
      height: 2.35,      // 2350mm = 2.35m
      distance: 0.5,     // 50cm from hanger
      direction: 180,    // South
      width: 4,          // Visual width
      color: '#6a6a7a',
    },
  ],
};

export default function SceneView({ 
  config = DEFAULT_CONFIG,
  sunPosition = { altitude: 45, azimuth: 180 },
  onConfigChange,
}) {
  const canvasRef = useRef(null);
  const animationRef = useRef(null);

  // Calculate if hanger is in shadow
  const shadowInfo = useMemo(() => {
    return calculateShadowInfo(config.obstacles, sunPosition);
  }, [config.obstacles, sunPosition]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    const width = canvas.width;
    const height = canvas.height;

    // Animation loop for smooth rendering
    const render = () => {
      drawScene(ctx, width, height, config, sunPosition, shadowInfo);
      animationRef.current = requestAnimationFrame(render);
    };

    render();

    return () => {
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
      }
    };
  }, [config, sunPosition, shadowInfo]);

  return (
    <div className="scene-view">
      <canvas
        ref={canvasRef}
        width={600}
        height={350}
        className="scene-canvas"
      />
      <div className="scene-info">
        <div className={`sun-status ${shadowInfo.inShadow ? 'shadow' : 'sunny'}`}>
          {shadowInfo.inShadow ? 'IN SHADOW' : 'DIRECT SUNLIGHT'}
        </div>
        <div className="sun-data">
          <span>Altitude: {sunPosition.altitude.toFixed(1)}°</span>
          <span>Azimuth: {sunPosition.azimuth.toFixed(1)}°</span>
        </div>
        {shadowInfo.blockingObstacle && (
          <div className="blocking-info">
            Blocked by: {shadowInfo.blockingObstacle}
          </div>
        )}
      </div>
    </div>
  );
}

function calculateShadowInfo(obstacles, sun) {
  if (sun.altitude <= 0) {
    return { inShadow: true, reason: 'night', blockingObstacle: null };
  }

  for (const obstacle of obstacles) {
    // Convert directions to radians for calculation
    const obstacleAngle = obstacle.direction * (Math.PI / 180);
    const sunAngle = sun.azimuth * (Math.PI / 180);
    
    // Calculate the angle difference
    // Sun must be on the opposite side of the obstacle to cast shadow on hanger
    let angleDiff = sunAngle - obstacleAngle;
    
    // Normalize to -PI to PI
    while (angleDiff > Math.PI) angleDiff -= 2 * Math.PI;
    while (angleDiff < -Math.PI) angleDiff += 2 * Math.PI;
    
    // If sun is roughly behind the obstacle (within 90° arc on either side)
    if (Math.abs(angleDiff) < Math.PI / 2) {
      // Calculate shadow length based on sun altitude
      const shadowLength = calculateShadowLength(obstacle.height, sun.altitude);
      
      // If shadow reaches the hanger
      if (shadowLength >= obstacle.distance) {
        return { 
          inShadow: true, 
          reason: 'obstacle',
          blockingObstacle: obstacle.name,
          shadowLength,
        };
      }
    }
  }

  return { inShadow: false, reason: null, blockingObstacle: null };
}

function drawScene(ctx, width, height, config, sun, shadowInfo) {
  // Clear
  ctx.clearRect(0, 0, width, height);

  // Sky gradient based on sun position
  const skyGradient = ctx.createLinearGradient(0, 0, 0, height * 0.6);
  if (sun.altitude <= 0) {
    skyGradient.addColorStop(0, '#0a0a1a');
    skyGradient.addColorStop(1, '#1a1a2e');
  } else if (sun.altitude < 15) {
    skyGradient.addColorStop(0, '#1a1020');
    skyGradient.addColorStop(0.5, '#4a2040');
    skyGradient.addColorStop(1, '#ff6030');
  } else if (sun.altitude < 30) {
    skyGradient.addColorStop(0, '#2a4080');
    skyGradient.addColorStop(1, '#80b0ff');
  } else {
    skyGradient.addColorStop(0, '#1a60c0');
    skyGradient.addColorStop(1, '#60b0ff');
  }
  ctx.fillStyle = skyGradient;
  ctx.fillRect(0, 0, width, height * 0.6);

  // Ground
  const groundY = height * 0.6;
  const groundGradient = ctx.createLinearGradient(0, groundY, 0, height);
  groundGradient.addColorStop(0, '#3a5a3a');
  groundGradient.addColorStop(0.3, '#2a4a2a');
  groundGradient.addColorStop(1, '#1a3a1a');
  ctx.fillStyle = groundGradient;
  ctx.fillRect(0, groundY, width, height - groundY);

  // Draw sun
  if (sun.altitude > 0) {
    drawSun(ctx, width, height, sun, groundY);
  }

  // Draw ground grid for perspective
  drawGroundGrid(ctx, width, height, groundY);

  // Draw shadows on ground
  drawGroundShadows(ctx, width, height, groundY, config, sun);

  // Draw obstacles (buildings/walls)
  drawObstacles(ctx, width, height, groundY, config, sun);

  // Draw hanger with clothes
  drawHanger(ctx, width, height, groundY, shadowInfo.inShadow, sun);

  // Draw light rays if sunny
  if (!shadowInfo.inShadow && sun.altitude > 0) {
    drawLightRays(ctx, width, height, sun, groundY);
  }

  // Draw compass
  drawCompass(ctx, sun);
}

function drawSun(ctx, width, height, sun, groundY) {
  // Position sun based on azimuth and altitude
  // Azimuth: 90=East, 180=South, 270=West
  const azimuthRad = (sun.azimuth - 180) * (Math.PI / 180);
  const altitudeRad = sun.altitude * (Math.PI / 180);
  
  // Map to screen position
  const sunX = width / 2 + Math.sin(azimuthRad) * (width * 0.4);
  const sunY = groundY - Math.sin(altitudeRad) * (groundY * 0.9);
  
  const sunRadius = 25 + (sun.altitude / 90) * 15;
  
  // Outer glow
  const glowGradient = ctx.createRadialGradient(sunX, sunY, 0, sunX, sunY, sunRadius * 4);
  glowGradient.addColorStop(0, 'rgba(255, 220, 100, 0.4)');
  glowGradient.addColorStop(0.3, 'rgba(255, 180, 50, 0.2)');
  glowGradient.addColorStop(1, 'rgba(255, 150, 0, 0)');
  ctx.fillStyle = glowGradient;
  ctx.beginPath();
  ctx.arc(sunX, sunY, sunRadius * 4, 0, Math.PI * 2);
  ctx.fill();

  // Sun body
  const sunGradient = ctx.createRadialGradient(sunX - 5, sunY - 5, 0, sunX, sunY, sunRadius);
  sunGradient.addColorStop(0, '#fff8e0');
  sunGradient.addColorStop(0.5, '#ffdd00');
  sunGradient.addColorStop(1, '#ffaa00');
  ctx.fillStyle = sunGradient;
  ctx.beginPath();
  ctx.arc(sunX, sunY, sunRadius, 0, Math.PI * 2);
  ctx.fill();
}

function drawGroundGrid(ctx, width, height, groundY) {
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
  ctx.lineWidth = 1;

  // Horizontal lines (perspective)
  for (let i = 0; i < 10; i++) {
    const y = groundY + (height - groundY) * (i / 10) * (i / 10);
    ctx.globalAlpha = 0.3 - (i * 0.025);
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }

  // Vertical lines converging to horizon
  const vanishX = width / 2;
  const vanishY = groundY;
  ctx.globalAlpha = 0.15;
  for (let i = -10; i <= 10; i++) {
    const bottomX = width / 2 + i * 60;
    ctx.beginPath();
    ctx.moveTo(vanishX, vanishY);
    ctx.lineTo(bottomX, height);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

function drawGroundShadows(ctx, width, height, groundY, config, sun) {
  if (sun.altitude <= 0) return;

  const centerX = width / 2;
  const hangerGroundY = groundY + (height - groundY) * 0.5;

  config.obstacles.forEach(obstacle => {
    const shadowLength = calculateShadowLength(obstacle.height, sun.altitude);
    if (shadowLength <= 0) return;

    // Calculate shadow direction (opposite of sun)
    const sunAzimuthRad = (sun.azimuth - 180) * (Math.PI / 180);
    
    // Obstacle screen position
    const obstacleAngleRad = (obstacle.direction - 180) * (Math.PI / 180);
    const obstacleX = centerX + Math.sin(obstacleAngleRad) * (obstacle.distance * 80);
    const obstacleBaseY = groundY + (height - groundY) * 0.3;

    // Shadow end position
    const shadowEndX = obstacleX - Math.sin(sunAzimuthRad) * shadowLength * 30;
    const shadowEndY = obstacleBaseY + Math.abs(Math.cos(sunAzimuthRad)) * shadowLength * 15;

    // Draw shadow gradient
    const shadowGradient = ctx.createLinearGradient(
      obstacleX, obstacleBaseY,
      shadowEndX, shadowEndY
    );
    shadowGradient.addColorStop(0, 'rgba(0, 0, 20, 0.5)');
    shadowGradient.addColorStop(0.6, 'rgba(0, 0, 20, 0.2)');
    shadowGradient.addColorStop(1, 'rgba(0, 0, 20, 0)');

    ctx.fillStyle = shadowGradient;
    ctx.beginPath();
    
    const obstacleWidth = obstacle.width * 15;
    ctx.moveTo(obstacleX - obstacleWidth/2, obstacleBaseY);
    ctx.lineTo(obstacleX + obstacleWidth/2, obstacleBaseY);
    ctx.lineTo(shadowEndX + obstacleWidth/3, shadowEndY);
    ctx.lineTo(shadowEndX - obstacleWidth/3, shadowEndY);
    ctx.closePath();
    ctx.fill();
  });
}

function drawObstacles(ctx, width, height, groundY, config, sun) {
  const centerX = width / 2;
  
  // Sort by distance (further first)
  const sorted = [...config.obstacles].sort((a, b) => b.distance - a.distance);

  sorted.forEach(obstacle => {
    const angleRad = (obstacle.direction - 180) * (Math.PI / 180);
    const screenX = centerX + Math.sin(angleRad) * (obstacle.distance * 80);
    
    // Scale based on "depth"
    const scale = 1 - (obstacle.distance * 0.1);
    const screenHeight = obstacle.height * 25 * scale;
    const screenWidth = obstacle.width * 15 * scale;
    
    const baseY = groundY + (height - groundY) * 0.3;
    const topY = baseY - screenHeight;

    // Determine if lit or in shadow
    const sunAngleRad = (sun.azimuth - 180) * (Math.PI / 180);
    const facingSun = Math.cos(angleRad - sunAngleRad) < 0;
    
    // Building gradient
    const buildingGradient = ctx.createLinearGradient(
      screenX - screenWidth/2, topY,
      screenX + screenWidth/2, topY
    );
    
    if (sun.altitude > 0 && facingSun) {
      // Lit side
      buildingGradient.addColorStop(0, lightenColor(obstacle.color, 20));
      buildingGradient.addColorStop(0.5, obstacle.color);
      buildingGradient.addColorStop(1, darkenColor(obstacle.color, 30));
    } else {
      // Shadow side
      buildingGradient.addColorStop(0, darkenColor(obstacle.color, 20));
      buildingGradient.addColorStop(1, darkenColor(obstacle.color, 40));
    }

    // Draw building
    ctx.fillStyle = buildingGradient;
    ctx.beginPath();
    ctx.moveTo(screenX - screenWidth/2, baseY);
    ctx.lineTo(screenX - screenWidth/2, topY);
    ctx.lineTo(screenX + screenWidth/2, topY);
    ctx.lineTo(screenX + screenWidth/2, baseY);
    ctx.closePath();
    ctx.fill();

    // Edge highlight
    ctx.strokeStyle = 'rgba(255,255,255,0.2)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(screenX - screenWidth/2, baseY);
    ctx.lineTo(screenX - screenWidth/2, topY);
    ctx.lineTo(screenX + screenWidth/2, topY);
    ctx.stroke();

    // Label
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(obstacle.name, screenX, topY - 8);
    ctx.font = '10px sans-serif';
    ctx.fillStyle = '#aaa';
    ctx.fillText(`${obstacle.height}m tall`, screenX, topY + 15);
  });
}

function drawHanger(ctx, width, height, groundY, inShadow, sun) {
  const centerX = width / 2;
  const hangerY = groundY + (height - groundY) * 0.5;
  const hangerHeight = 60;
  
  // Hanger pole
  ctx.strokeStyle = inShadow ? '#666' : '#888';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(centerX, hangerY);
  ctx.lineTo(centerX, hangerY - hangerHeight);
  ctx.stroke();

  // Crossbar
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(centerX - 40, hangerY - hangerHeight);
  ctx.lineTo(centerX + 40, hangerY - hangerHeight);
  ctx.stroke();

  // Clothes
  const clothes = [
    { x: -30, w: 18, h: 35, color: inShadow ? '#3a5a8a' : '#4a8aff' },
    { x: -10, w: 16, h: 40, color: inShadow ? '#8a4a4a' : '#ff6a6a' },
    { x: 8, w: 20, h: 32, color: inShadow ? '#4a7a5a' : '#6aea8a' },
    { x: 28, w: 14, h: 28, color: inShadow ? '#7a6a4a' : '#eaaa4a' },
  ];

  clothes.forEach(item => {
    // Cloth shadow
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(centerX + item.x, hangerY - hangerHeight + item.h + 5, item.w/2, 4, 0, 0, Math.PI * 2);
    ctx.fill();

    // Cloth body with gradient
    const clothGradient = ctx.createLinearGradient(
      centerX + item.x - item.w/2, 0,
      centerX + item.x + item.w/2, 0
    );
    clothGradient.addColorStop(0, darkenColor(item.color, 15));
    clothGradient.addColorStop(0.3, item.color);
    clothGradient.addColorStop(0.7, item.color);
    clothGradient.addColorStop(1, darkenColor(item.color, 25));

    ctx.fillStyle = clothGradient;
    ctx.beginPath();
    ctx.moveTo(centerX + item.x - item.w/2 + 2, hangerY - hangerHeight + 3);
    ctx.lineTo(centerX + item.x + item.w/2 - 2, hangerY - hangerHeight + 3);
    ctx.lineTo(centerX + item.x + item.w/2, hangerY - hangerHeight + item.h);
    ctx.lineTo(centerX + item.x - item.w/2, hangerY - hangerHeight + item.h);
    ctx.closePath();
    ctx.fill();
  });

  // Glow if in sunlight
  if (!inShadow && sun.altitude > 0) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const glowGradient = ctx.createRadialGradient(
      centerX, hangerY - hangerHeight/2, 0,
      centerX, hangerY - hangerHeight/2, 60
    );
    glowGradient.addColorStop(0, 'rgba(255, 230, 150, 0.2)');
    glowGradient.addColorStop(1, 'rgba(255, 200, 100, 0)');
    ctx.fillStyle = glowGradient;
    ctx.beginPath();
    ctx.arc(centerX, hangerY - hangerHeight/2, 60, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Label
  ctx.fillStyle = inShadow ? '#ffaa00' : '#00ff00';
  ctx.font = 'bold 12px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(inShadow ? 'IN SHADOW' : 'SUNNY', centerX, hangerY + 20);
}

function drawLightRays(ctx, width, height, sun, groundY) {
  if (sun.altitude <= 5) return;

  const azimuthRad = (sun.azimuth - 180) * (Math.PI / 180);
  const sunX = width / 2 + Math.sin(azimuthRad) * (width * 0.4);
  const sunY = groundY - Math.sin(sun.altitude * Math.PI / 180) * (groundY * 0.9);

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  
  const rayCount = 8;
  for (let i = 0; i < rayCount; i++) {
    const angle = (i / rayCount) * Math.PI * 2;
    const rayLength = 150 + Math.random() * 50;
    
    const rayGradient = ctx.createLinearGradient(
      sunX, sunY,
      sunX + Math.cos(angle) * rayLength,
      sunY + Math.sin(angle) * rayLength
    );
    rayGradient.addColorStop(0, 'rgba(255, 240, 200, 0.1)');
    rayGradient.addColorStop(1, 'rgba(255, 200, 100, 0)');
    
    ctx.strokeStyle = rayGradient;
    ctx.lineWidth = 20;
    ctx.beginPath();
    ctx.moveTo(sunX, sunY);
    ctx.lineTo(sunX + Math.cos(angle) * rayLength, sunY + Math.sin(angle) * rayLength);
    ctx.stroke();
  }
  
  ctx.restore();
}

function drawCompass(ctx, sun) {
  const cx = 50;
  const cy = 50;
  const r = 35;

  // Background
  ctx.fillStyle = 'rgba(26, 26, 46, 0.9)';
  ctx.beginPath();
  ctx.arc(cx, cy, r + 5, 0, Math.PI * 2);
  ctx.fill();

  // Compass ring
  ctx.strokeStyle = '#3a3a5e';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();

  // Cardinal directions
  ctx.fillStyle = '#888';
  ctx.font = 'bold 10px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('N', cx, cy - r + 10);
  ctx.fillText('S', cx, cy + r - 10);
  ctx.fillText('E', cx + r - 10, cy);
  ctx.fillText('W', cx - r + 10, cy);

  // Sun position indicator
  if (sun.altitude > 0) {
    const sunAngle = (sun.azimuth - 90) * (Math.PI / 180);
    const sunR = r - 15;
    const sunX = cx + Math.cos(sunAngle) * sunR;
    const sunY = cy + Math.sin(sunAngle) * sunR;

    // Sun marker
    ctx.fillStyle = '#ffcc00';
    ctx.beginPath();
    ctx.arc(sunX, sunY, 8, 0, Math.PI * 2);
    ctx.fill();

    // Glow
    ctx.shadowColor = '#ffcc00';
    ctx.shadowBlur = 10;
    ctx.fill();
    ctx.shadowBlur = 0;
  }
}

// Utility functions
function lightenColor(hex, percent) {
  const num = parseInt(hex.replace('#', ''), 16);
  const r = Math.min(255, (num >> 16) + percent);
  const g = Math.min(255, ((num >> 8) & 0x00FF) + percent);
  const b = Math.min(255, (num & 0x0000FF) + percent);
  return `rgb(${r},${g},${b})`;
}

function darkenColor(hex, percent) {
  const num = parseInt(hex.replace('#', ''), 16);
  const r = Math.max(0, (num >> 16) - percent);
  const g = Math.max(0, ((num >> 8) & 0x00FF) - percent);
  const b = Math.max(0, (num & 0x0000FF) - percent);
  return `rgb(${r},${g},${b})`;
}

export { DEFAULT_CONFIG, calculateShadowInfo };
