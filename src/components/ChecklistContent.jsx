import { useState } from 'react';
import { Plus, X, Check } from 'lucide-react';

export default function ChecklistContent({ items = [], onChange, locked, darkMode }) {
  const [newText, setNewText] = useState('');
  const list = Array.isArray(items) ? items : [];

  const addTask = () => {
    if (!newText.trim() || locked) return;
    onChange([...list, { id: Date.now().toString(), text: newText.trim(), done: false }]);
    setNewText('');
  };

  const toggleTask = (id) => {
    if (locked) return;
    onChange(list.map((t) => (t.id === id ? { ...t, done: !t.done } : t)));
  };

  const removeTask = (id) => {
    if (locked) return;
    onChange(list.filter((t) => t.id !== id));
  };

  const updateTaskText = (id, text) => {
    if (locked) return;
    onChange(list.map((t) => (t.id === id ? { ...t, text } : t)));
  };

  return (
    <div
      className="flex flex-col flex-1 overflow-hidden px-3 pb-3 pt-1 gap-2"
      onMouseDown={(e) => e.stopPropagation()}
      onTouchStart={(e) => e.stopPropagation()}
    >
      <div className="flex-1 overflow-y-auto flex flex-col gap-1.5 pr-1">
        {list.map((task) => (
          <div key={task.id} className="flex items-center gap-2 group/task">
            <button
              type="button"
              onClick={() => toggleTask(task.id)}
              disabled={locked}
              className={`w-4 h-4 rounded flex items-center justify-center border flex-shrink-0 transition ${
                task.done
                  ? 'bg-blue-500 border-blue-500 text-white'
                  : darkMode
                  ? 'border-gray-500 hover:border-blue-400'
                  : 'border-gray-400 hover:border-blue-500'
              }`}
            >
              {task.done && <Check size={12} strokeWidth={3} />}
            </button>

            <input
              value={task.text}
              readOnly={locked}
              onChange={(e) => updateTaskText(task.id, e.target.value)}
              className={`flex-1 bg-transparent text-sm outline-none min-w-0 ${
                task.done
                  ? 'line-through opacity-50'
                  : darkMode
                  ? 'text-gray-100'
                  : 'text-gray-800'
              }`}
            />

            {!locked && (
              <button
                type="button"
                onClick={() => removeTask(task.id)}
                className="opacity-0 group-hover/task:opacity-100 text-gray-400 hover:text-red-500 p-0.5 transition"
              >
                <X size={14} />
              </button>
            )}
          </div>
        ))}
      </div>

      {!locked && (
        <div className="flex items-center gap-1.5 pt-1 pr-8 border-t border-black/10">
          <input
            value={newText}
            onChange={(e) => setNewText(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && addTask()}
            placeholder="Nova tarefa..."
            className={`flex-1 bg-transparent text-sm outline-none min-w-0 ${
              darkMode ? 'text-gray-100 placeholder-gray-400' : 'text-gray-800 placeholder-gray-500/70'
            }`}
          />
          <button
            type="button"
            onClick={addTask}
            className="p-1 rounded-lg bg-blue-500 text-white hover:bg-blue-600 transition"
            title="Adicionar tarefa"
          >
            <Plus size={14} />
          </button>
        </div>
      )}
    </div>
  );
}