import { useState, useEffect } from 'react';

export function useDrawing({ canvas, onAddDrawing }) {
  const [isDrawMode, setIsDrawMode] = useState(false);
  const [penColor, setPenColor] = useState('#2563eb');
  const [penWidth, setPenWidth] = useState(4);
  const [currentStroke, setCurrentStroke] = useState(null);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setIsDrawMode(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const toCanvasPoint = (clientX, clientY) => ({
    x: (clientX - canvas.pan.x) / canvas.scale,
    y: (clientY - canvas.pan.y) / canvas.scale,
  });

  const handleMouseDown = (e) => {
    if (isDrawMode) {
      if (e.button !== 0) return;
      const pt = toCanvasPoint(e.clientX, e.clientY);
      setCurrentStroke({ id: Date.now().toString(), color: penColor, width: penWidth, points: [pt] });
      return;
    }
    canvas.handleMouseDown(e);
  };

  const handleMouseMove = (e) => {
    if (isDrawMode && currentStroke) {
      const pt = toCanvasPoint(e.clientX, e.clientY);
      setCurrentStroke((prev) => (prev ? { ...prev, points: [...prev.points, pt] } : null));
    }
  };

  const finishStroke = () => {
    if (currentStroke) {
      onAddDrawing(currentStroke);
      setCurrentStroke(null);
    }
  };

  const handleTouchStart = (e) => {
    if (isDrawMode && e.touches.length === 1) {
      const t = e.touches[0];
      const pt = toCanvasPoint(t.clientX, t.clientY);
      setCurrentStroke({ id: Date.now().toString(), color: penColor, width: penWidth, points: [pt] });
      return;
    }
    canvas.handleTouchStart(e);
  };

  const handleTouchMove = (e) => {
    if (isDrawMode && currentStroke && e.touches.length === 1) {
      const t = e.touches[0];
      const pt = toCanvasPoint(t.clientX, t.clientY);
      setCurrentStroke((prev) => (prev ? { ...prev, points: [...prev.points, pt] } : null));
      return;
    }
    canvas.handleTouchMove(e);
  };

  const handleTouchEnd = (e) => {
    if (isDrawMode && currentStroke) {
      finishStroke();
      return;
    }
    canvas.handleTouchEnd(e);
  };

  return {
    isDrawMode,
    setIsDrawMode,
    penColor,
    setPenColor,
    penWidth,
    setPenWidth,
    currentStroke,
    handleMouseDown,
    handleMouseMove,
    finishStroke,
    handleTouchStart,
    handleTouchMove,
    handleTouchEnd,
  };
}