import { calculateShadowLength } from './sunCalculations.js';

// Your actual measurements
export const DEFAULT_CONFIG = {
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

export function calculateShadowInfo(obstacles, sun) {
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

