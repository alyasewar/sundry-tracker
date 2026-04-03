import { useState, useEffect } from 'react';
import PixelFace from './PixelFace';
import ProgressBar from './ProgressBar';
import './LCDScreen.css';

const STATUS_CONFIG = {
  drying: {
    color: '#00ff00',
    mood: 'happy',
    label: 'DRYING',
  },
  almostDone: {
    color: '#ffff00',
    mood: 'happy',
    label: 'ALMOST DONE',
  },
  done: {
    color: '#00ff00',
    mood: 'happy',
    label: 'BRING IN!',
    flash: true,
  },
  overExposure: {
    color: '#ff0000',
    mood: 'worried',
    label: 'FADING RISK!',
    flash: true,
  },
  noSun: {
    color: '#ffaa00',
    mood: 'sad',
    label: 'NO SUN',
  },
};

export default function LCDScreen({ 
  status = 'drying', 
  dryProgress = 0, 
  sunExposureMinutes = 0,
  temperature = 25,
  time = '12:00',
  uvIndex = 5,
}) {
  const [blinking, setBlinking] = useState(false);
  const [flashOn, setFlashOn] = useState(true);
  
  const config = STATUS_CONFIG[status] || STATUS_CONFIG.drying;
  
  // Blink animation
  useEffect(() => {
    const blinkInterval = setInterval(() => {
      setBlinking(true);
      setTimeout(() => setBlinking(false), 150);
    }, 3000);
    return () => clearInterval(blinkInterval);
  }, []);

  // Flash animation for alerts
  useEffect(() => {
    if (config.flash) {
      const flashInterval = setInterval(() => {
        setFlashOn(prev => !prev);
      }, 500);
      return () => clearInterval(flashInterval);
    } else {
      setFlashOn(true);
    }
  }, [config.flash]);

  const displayColor = config.flash && !flashOn ? '#1A1A2E' : config.color;
  const hours = Math.floor(sunExposureMinutes / 60);
  const mins = sunExposureMinutes % 60;
  const exposureText = `${hours}h ${mins}m`;

  return (
    <div className="lcd-screen">
      <div className="lcd-inner" style={{ borderColor: displayColor }}>
        {/* Header */}
        <div className="lcd-header">
          <span className="lcd-time" style={{ color: displayColor }}>{time}</span>
          <span className="lcd-temp" style={{ color: displayColor }}>{temperature}°C</span>
        </div>

        {/* Main content */}
        <div className="lcd-main">
          <div className="lcd-face-container">
            <PixelFace 
              mood={config.mood} 
              color={displayColor} 
              size={80} 
              blinking={blinking}
            />
          </div>
          
          <div className="lcd-stats">
            <div className="lcd-label" style={{ color: displayColor }}>
              {config.label}
            </div>
            <ProgressBar 
              value={dryProgress} 
              max={100} 
              color={displayColor}
              width={100}
              height={12}
            />
            <div className="lcd-percentage" style={{ color: displayColor }}>
              {Math.round(dryProgress)}% DRY
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="lcd-footer">
          <div className="lcd-stat" style={{ color: displayColor }}>
            <span className="lcd-icon">SUN</span>
            <span>{exposureText}</span>
          </div>
          <div className="lcd-stat" style={{ color: displayColor }}>
            <span className="lcd-icon">UV</span>
            <span>{uvIndex}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
