export default function DrawingLayer({ drawings = [], currentStroke }) {
  const buildPath = (points) => {
    if (!points || points.length === 0) return '';
    return points
      .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
      .join(' ');
  };

  return (
    <svg className="absolute top-0 left-0 overflow-visible pointer-events-none z-20" width="1" height="1">
      {drawings.map((stroke) => (
        <path
          key={stroke.id}
          d={buildPath(stroke.points)}
          stroke={stroke.color}
          strokeWidth={stroke.width}
          fill="none"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ))}
      {currentStroke && (
        <path
          d={buildPath(currentStroke.points)}
          stroke={currentStroke.color}
          strokeWidth={currentStroke.width}
          fill="none"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
    </svg>
  );
}