import './ProgressBar.css';

export default function ProgressBar({ value = 0, max = 100, color = '#00ff00', width = 120, height = 16 }) {
  const percentage = Math.min(100, Math.max(0, (value / max) * 100));
  const segments = 10;
  const filledSegments = Math.round((percentage / 100) * segments);
  const segmentWidth = (width - (segments + 1) * 2) / segments;

  return (
    <div 
      className="progress-bar" 
      style={{ 
        width, 
        height,
        backgroundColor: '#1a1a2e',
        border: `2px solid ${color}40`,
      }}
    >
      <div className="progress-segments">
        {Array.from({ length: segments }).map((_, i) => (
          <div
            key={i}
            className="progress-segment"
            style={{
              width: segmentWidth,
              height: height - 6,
              backgroundColor: i < filledSegments ? color : '#1a1a2e',
              boxShadow: i < filledSegments ? `0 0 4px ${color}` : 'none',
            }}
          />
        ))}
      </div>
    </div>
  );
}
