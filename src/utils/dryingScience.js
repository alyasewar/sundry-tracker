// Drying model calculations based on environmental factors

const BASE_DRYING_MINUTES = { light: 60, mixed: 120, heavy: 240, delicate: 90 };

/**
 * Calculate drying rate factor based on environmental conditions
 * @param {Object} conditions
 * @returns {number} - Drying rate multiplier (0-3)
 */
export function calculateDryingRate(conditions) {
  const {
    temperature = 25,    // °C
    humidity = 50,       // %
    uvIndex = 5,         // 0-11
    windSpeed = 1,       // 0=calm, 1=light, 2=moderate, 3=strong
    inDirectSun = true,  // Is receiving direct sunlight
  } = conditions;

  // Base rate at "ideal" conditions (25°C, 50% humidity, UV 5, light wind, direct sun)
  let rate = 1.0;

  // Temperature factor (higher temp = faster drying)
  // Optimal around 30°C, reduced below 15°C or above 40°C
  if (temperature < 15) {
    rate *= 0.5 + (temperature / 30);
  } else if (temperature > 40) {
    rate *= 1.3 - ((temperature - 40) * 0.05);
  } else {
    rate *= 0.8 + (temperature / 50);
  }

  // Humidity factor (lower humidity = faster drying)
  // Exponential reduction at high humidity
  const humidityFactor = Math.max(0.2, 1 - (humidity / 100) * 0.8);
  rate *= humidityFactor;

  // UV factor (more UV = faster drying + disinfecting)
  const uvFactor = 0.7 + (uvIndex / 11) * 0.5;
  rate *= uvFactor;

  // Wind factor (wind significantly speeds up drying)
  const windFactors = [0.6, 1.0, 1.5, 2.0];
  rate *= windFactors[windSpeed] || 1.0;

  // Direct sun bonus
  if (!inDirectSun) {
    rate *= 0.4; // Shade dramatically reduces drying
  }

  return Math.max(0.1, Math.min(3.0, rate));
}

/**
 * Estimate total drying time based on fabric type and conditions
 * @param {string} fabricType - Type of fabric
 * @param {Object} conditions - Environmental conditions
 * @returns {number} - Estimated drying time in minutes
 */
export function estimateDryingTime(fabricType = 'mixed', conditions) {
  // Base drying times in ideal conditions (minutes)
  const baseTime = BASE_DRYING_MINUTES[fabricType] || BASE_DRYING_MINUTES.mixed;
  const dryingRate = calculateDryingRate(conditions);

  return Math.round(baseTime / dryingRate);
}

/**
 * Calculate current drying progress
 * @param {number} effectiveSunMinutes - Minutes of effective sun exposure
 * @param {string} fabricType - Fabric whose baseline time is used
 * @returns {number} - Progress percentage (0-100)
 */
export function calculateDryingProgress(effectiveSunMinutes, fabricType = 'mixed') {
  // Effective minutes already include weather. Using the weather-adjusted
  // estimate here would apply the multiplier a second time.
  const baseTime = BASE_DRYING_MINUTES[fabricType] || BASE_DRYING_MINUTES.mixed;
  return Math.max(0, Math.min(100, (effectiveSunMinutes / baseTime) * 100));
}

/**
 * Determine the current status based on drying state
 * @param {Object} state
 * @returns {string} - Status code
 */
export function determineStatus(state) {
  const {
    dryProgress = 0,
    totalSunMinutes = 0,
    inDirectSun = true,
    maxRecommendedMinutes = 360, // 6 hours default max
  } = state;

  // Over-exposure check (too long in direct sun - fading risk)
  if (totalSunMinutes > maxRecommendedMinutes && inDirectSun) {
    return 'overExposure';
  }

  // Drying progress states
  if (dryProgress >= 100) {
    return 'done';
  }

  // A finished load stays finished even when the sun moves into shade.
  if (!inDirectSun) {
    return 'noSun';
  }

  if (dryProgress >= 70) {
    return 'almostDone';
  }

  return 'drying';
}

/**
 * Get fabric-specific recommendations
 * @param {string} fabricType
 * @returns {Object} - Recommendations
 */
export function getFabricRecommendations(fabricType = 'mixed') {
  const recommendations = {
    light: {
      maxSunHours: 4,
      turnReminder: false,
      fadeRisk: 'low',
    },
    mixed: {
      maxSunHours: 5,
      turnReminder: true,
      fadeRisk: 'medium',
    },
    heavy: {
      maxSunHours: 8,
      turnReminder: true,
      fadeRisk: 'low',
    },
    delicate: {
      maxSunHours: 2,
      turnReminder: false,
      fadeRisk: 'high',
    },
  };

  return recommendations[fabricType] || recommendations.mixed;
}

/**
 * Calculate effective sun minutes accounting for conditions
 * @param {number} actualMinutes - Actual minutes elapsed
 * @param {Object} conditions - Environmental conditions
 * @returns {number} - Effective sun minutes
 */
export function calculateEffectiveSunMinutes(actualMinutes, conditions) {
  const rate = calculateDryingRate(conditions);
  return actualMinutes * rate;
}
