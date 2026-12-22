import { Eraser, X } from 'lucide-react';

const PEN_COLORS = ['#2563eb', '#ef4444', '#16a34a', '#eab308', '#111827', '#ffffff'];

export default function DrawingBar({ penColor, setPenColor, penWidth, setPenWidth, onClear, onClose }) {
  return (
    <div
      onMouseDown={(e) => e.stopPropagation()}
      onTouchStart={(e) => e.stopPropagation()}
      className="absolute top-16 md:top-4 left-1/2 -translate-x-1/2 z-50 bg-white/95 backdrop-blur-md px-3 py-2 rounded-2xl shadow-xl border border-gray-200 flex items-center gap-2.5"
    >
      <div className="flex items-center gap-1.5">
        {PEN_COLORS.map((color) => (
          <button
            key={color}
            onClick={() => setPenColor(color)}
            className={`w-5 h-5 rounded-full border border-gray-300 transition-transform ${
              penColor === color ? 'scale-125 ring-2 ring-blue-500' : ''
            }`}
            style={{ backgroundColor: color }}
            title="Cor da caneta"
          />
        ))}
      </div>
      <div className="w-px h-5 bg-gray-200" />
      <input
        type="range"
        min="2"
        max="14"
        value={penWidth}
        onChange={(e) => setPenWidth(Number(e.target.value))}
        className="w-16 accent-blue-600"
        title="Espessura"
      />
      <button
        onClick={onClear}
        className="p-1.5 text-gray-500 hover:text-red-500 rounded-lg transition"
        title="Limpar desenhos"
      >
        <Eraser size={16} />
      </button>
      <button
        onClick={onClose}
        className="p-1.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition"
        title="Sair do modo caneta"
      >
        <X size={16} />
      </button>
    </div>
  );
}