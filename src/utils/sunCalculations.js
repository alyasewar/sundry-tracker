// Sun position calculations based on time and date
// Uses simplified solar position algorithm

/**
 * Calculate sun position (altitude and azimuth) for a given time
 * @param {number} hour - Hour of day (0-24, decimal)
 * @param {number} dayOfYear - Day of year (1-365)
 * @param {number} latitude - Latitude in degrees (default: 25° - typical for subtropical)
 * @returns {{ altitude: number, azimuth: number }} - Angles in degrees
 */
export function calculateSunPosition(hour, dayOfYear = 180, latitude = 25) {
  // Solar declination (simplified)
  const declination = 23.45 * Math.sin((360 / 365) * (dayOfYear - 81) * (Math.PI / 180));
  
  // Hour angle (15° per hour from solar noon at 12:00)
  const hourAngle = (hour - 12) * 15;
  
  // Convert to radians
  const latRad = latitude * (Math.PI / 180);
  const decRad = declination * (Math.PI / 180);
  const haRad = hourAngle * (Math.PI / 180);
  
  // Solar altitude (elevation angle)
  const sinAlt = Math.sin(latRad) * Math.sin(decRad) + 
                 Math.cos(latRad) * Math.cos(decRad) * Math.cos(haRad);
  const altitude = Math.asin(sinAlt) * (180 / Math.PI);
  
  // Solar azimuth (0° = North, 90° = East, 180° = South, 270° = West)
  const cosAz = (Math.sin(decRad) - Math.sin(latRad) * sinAlt) / 
                (Math.cos(latRad) * Math.cos(altitude * (Math.PI / 180)));
  let azimuth = Math.acos(Math.max(-1, Math.min(1, cosAz))) * (180 / Math.PI);
  
  // Adjust azimuth for afternoon
  if (hour > 12) {
    azimuth = 360 - azimuth;
  }
  
  return {
    altitude: Math.max(0, altitude), // Sun below horizon = 0
    azimuth,
  };
}

/**
 * Calculate UV index based on sun altitude and cloud cover
 * @param {number} altitude - Sun altitude in degrees
 * @param {number} cloudCover - Cloud cover 0-1
 * @returns {number} - UV index (0-11+)
 */
export function calculateUVIndex(altitude, cloudCover = 0) {
  if (altitude <= 0) return 0;
  
  // UV index roughly proportional to sin(altitude)
  const baseUV = 11 * Math.sin(altitude * (Math.PI / 180));
  
  // Reduce by cloud cover (clouds block ~75% of UV at full cover)
  const cloudFactor = 1 - (cloudCover * 0.75);
  
  return Math.round(Math.max(0, baseUV * cloudFactor));
}

/**
 * Calculate shadow length from an obstacle
 * @param {number} obstacleHeight - Height of obstacle in meters
 * @param {number} sunAltitude - Sun altitude in degrees
 * @returns {number} - Shadow length in meters
 */
export function calculateShadowLength(obstacleHeight, sunAltitude) {
  if (sunAltitude <= 0) return Infinity; // No sun = infinite shadow
  if (sunAltitude >= 90) return 0; // Sun directly overhead = no shadow
  
  return obstacleHeight / Math.tan(sunAltitude * (Math.PI / 180));
}

/**
 * Check if a point is in shadow from an obstacle
 * @param {Object} point - { x, y } position of point (y = distance from obstacle)
 * @param {Object} obstacle - { height, distance, direction } 
 * @param {Object} sun - { altitude, azimuth }
 * @returns {boolean} - True if point is in shadow
 */
export function isInShadow(point, obstacle, sun) {
  if (sun.altitude <= 0) return true; // Night time
  
  // Calculate if the sun is on the same side as the obstacle
  const obstacleAzimuth = obstacle.direction; // Direction obstacle is facing (e.g., North = 0)
  
  // Check if sun is behind the obstacle (within 90° arc)
  const angleDiff = Math.abs(sun.azimuth - obstacleAzimuth);
  const normalizedDiff = angleDiff > 180 ? 360 - angleDiff : angleDiff;
  
  if (normalizedDiff > 90) {
    // Sun is on the opposite side of the obstacle - no shadow from this obstacle
    return false;
  }
  
  // Calculate shadow reach
  const shadowLength = calculateShadowLength(obstacle.height, sun.altitude);
  
  // Check if the point is within shadow reach
  return obstacle.distance + shadowLength >= point.y && point.y >= obstacle.distance;
}

/**
 * Get sunrise and sunset times (simplified)
 * @param {number} dayOfYear - Day of year
 * @param {number} latitude - Latitude
 * @returns {{ sunrise: number, sunset: number }} - Hours (decimal)
 */
export function getDaylightHours(dayOfYear = 180, latitude = 25) {
  const declination = 23.45 * Math.sin((360 / 365) * (dayOfYear - 81) * (Math.PI / 180));
  const latRad = latitude * (Math.PI / 180);
  const decRad = declination * (Math.PI / 180);
  
  // Hour angle at sunrise/sunset
  const cosHa = -Math.tan(latRad) * Math.tan(decRad);
  const ha = Math.acos(Math.max(-1, Math.min(1, cosHa))) * (180 / Math.PI);
  
  const sunrise = 12 - (ha / 15);
  const sunset = 12 + (ha / 15);
  
  return { sunrise, sunset };
}

/**
 * Format decimal hour to time string
 * @param {number} hour - Decimal hour
 * @returns {string} - Formatted time (HH:MM)
 */
export function formatTime(hour) {
  const minutes = Math.round(hour * 60);
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}`;
}
