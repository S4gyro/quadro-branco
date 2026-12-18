import {
  Plus,
  ListTodo,
  Image as ImageIcon,
  Mic,
  Square,
  Upload,
  Video,
  Trash2,
  CheckSquare,
  Search,
  Undo2,
  Moon,
  Sun,
  PenTool,
  Camera,
} from 'lucide-react';

export default function Toolbar({
  onAddText,
  onAddChecklist,
  onTriggerImage,
  onTriggerAudio,
  onTriggerVideo,
  isRecording,
  onStartRecording,
  onStopRecording,
  isAudioMenuOpen,
  setIsAudioMenuOpen,
  isDrawMode,
  onToggleDrawMode,
  onExportPng,
  isSelectMode,
  onToggleSelectMode,
  onOpenSearch,
  onUndo,
  canUndo,
  trashCount,
  onOpenTrash,
  darkMode,
  onToggleDarkMode,
}) {
  const btnClass = darkMode
    ? 'bg-gray-800 text-gray-200 border-gray-700 hover:bg-gray-700'
    : 'bg-gray-50 text-gray-700 border-gray-100 hover:bg-gray-100';

  const iconClass = darkMode ? 'text-gray-400' : 'text-gray-500';

  return (
    <div
      className={`absolute left-3 md:left-6 top-1/2 transform -translate-y-1/2 backdrop-blur-md p-2 md:p-3 rounded-2xl shadow-xl flex flex-col gap-1.5 z-40 w-auto md:w-40 border ${
        darkMode ? 'bg-gray-900/90 border-gray-800' : 'bg-white/90 border-gray-100'
      }`}
      onMouseDown={(e) => e.stopPropagation()}
      onTouchStart={(e) => e.stopPropagation()}
    >
      <button onClick={onAddText} className="flex items-center justify-center md:justify-start gap-3 p-2 md:px-4 md:py-2 bg-blue-500 text-white rounded-xl hover:bg-blue-600 transition shadow-sm font-medium w-full" title="Texto">
        <Plus size={19} /> <span className="hidden md:inline text-sm">Texto</span>
      </button>

      <button onClick={onAddChecklist} className={`flex items-center justify-center md:justify-start gap-3 p-2 md:px-4 md:py-2 rounded-xl transition font-medium w-full border ${btnClass}`} title="Checklist">
        <ListTodo size={19} className={iconClass} /> <span className="hidden md:inline text-sm">Checklist</span>
      </button>

      <button onClick={onTriggerImage} className={`flex items-center justify-center md:justify-start gap-3 p-2 md:px-4 md:py-2 rounded-xl transition font-medium w-full border ${btnClass}`} title="Imagem">
        <ImageIcon size={19} className={iconClass} /> <span className="hidden md:inline text-sm">Imagem</span>
      </button>

      <button onClick={onTriggerVideo} className={`flex items-center justify-center md:justify-start gap-3 p-2 md:px-4 md:py-2 rounded-xl transition font-medium w-full border ${btnClass}`} title="Vídeo">
        <Video size={19} className={iconClass} /> <span className="hidden md:inline text-sm">Vídeo</span>
      </button>

      <div className="relative">
        {isRecording ? (
          <button onClick={onStopRecording} className="flex items-center justify-center md:justify-start gap-3 p-2 md:px-4 md:py-2 bg-red-500 text-white rounded-xl hover:bg-red-600 transition font-medium w-full animate-pulse shadow-sm" title="Parar gravação">
            <Square size={17} fill="currentColor" /> <span className="hidden md:inline text-sm">Parar</span>
          </button>
        ) : (
          <button onClick={() => setIsAudioMenuOpen((prev) => !prev)} className={`flex items-center justify-center md:justify-start gap-3 p-2 md:px-4 md:py-2 rounded-xl transition font-medium w-full border ${btnClass}`} title="Áudio">
            <Mic size={19} className={iconClass} /> <span className="hidden md:inline text-sm">Áudio</span>
          </button>
        )}

        {isAudioMenuOpen && !isRecording && (
          <div className={`absolute left-full top-0 ml-2 md:ml-3 p-2 rounded-xl shadow-xl border flex flex-col gap-1 w-40 z-50 ${
            darkMode ? 'bg-gray-900 border-gray-700 text-gray-200' : 'bg-white border-gray-100 text-gray-700'
          }`}>
            <button onClick={onStartRecording} className="flex items-center gap-2 px-3 py-2 text-sm hover:bg-red-50 hover:text-red-600 rounded-lg transition font-medium w-full">
              <Mic size={16} /> Gravar agora
            </button>
            <button onClick={onTriggerAudio} className="flex items-center gap-2 px-3 py-2 text-sm hover:bg-blue-50 hover:text-blue-600 rounded-lg transition font-medium w-full">
              <Upload size={16} /> Enviar arquivo
            </button>
          </div>
        )}
      </div>

      <button
        onClick={onToggleDrawMode}
        className={`flex items-center justify-center md:justify-start gap-3 p-2 md:px-4 md:py-2 rounded-xl transition font-medium w-full border ${
          isDrawMode ? 'bg-blue-50 text-blue-600 border-blue-300 shadow-sm' : btnClass
        }`}
        title="Desenho livre (Caneta)"
      >
        <PenTool size={19} className={isDrawMode ? 'text-blue-600' : iconClass} />
        <span className="hidden md:inline text-sm">Caneta</span>
      </button>

      <div className={`w-full h-px my-0.5 ${darkMode ? 'bg-gray-800' : 'bg-gray-200'}`} />

      <button
        onClick={onToggleSelectMode}
        className={`flex items-center justify-center md:justify-start gap-3 p-2 md:px-4 md:py-2 rounded-xl transition font-medium w-full border ${
          isSelectMode ? 'bg-blue-50 text-blue-600 border-blue-300 shadow-sm' : btnClass
        }`}
        title="Selecionar vários"
      >
        <CheckSquare size={19} className={isSelectMode ? 'text-blue-600' : iconClass} />
        <span className="hidden md:inline text-sm">Selecionar</span>
      </button>

      <button onClick={onOpenSearch} className={`flex items-center justify-center md:justify-start gap-3 p-2 md:px-4 md:py-2 rounded-xl transition font-medium w-full border ${btnClass}`} title="Buscar (Ctrl + K)">
        <Search size={19} className={iconClass} /> <span className="hidden md:inline text-sm">Buscar</span>
      </button>

      <button
        onClick={onUndo}
        disabled={!canUndo}
        className={`flex items-center justify-center md:justify-start gap-3 p-2 md:px-4 md:py-2 rounded-xl transition font-medium w-full border ${
          canUndo ? btnClass : 'opacity-40 border-transparent cursor-not-allowed'
        }`}
        title="Desfazer (Ctrl + Z)"
      >
        <Undo2 size={19} /> <span className="hidden md:inline text-sm">Desfazer</span>
      </button>

      <button onClick={onExportPng} className={`flex items-center justify-center md:justify-start gap-3 p-2 md:px-4 md:py-2 rounded-xl transition font-medium w-full border ${btnClass}`} title="Exportar quadro como PNG">
        <Camera size={19} className={iconClass} /> <span className="hidden md:inline text-sm">Salvar PNG</span>
      </button>

      <button onClick={onToggleDarkMode} className={`flex items-center justify-center md:justify-start gap-3 p-2 md:px-4 md:py-2 rounded-xl transition font-medium w-full border ${btnClass}`} title={darkMode ? 'Modo Claro' : 'Modo Escuro'}>
        {darkMode ? <Sun size={19} className="text-amber-400" /> : <Moon size={19} className={iconClass} />}
        <span className="hidden md:inline text-sm">{darkMode ? 'Claro' : 'Escuro'}</span>
      </button>

      <div className={`w-full h-px my-0.5 ${darkMode ? 'bg-gray-800' : 'bg-gray-200'}`} />

      <button onClick={onOpenTrash} className="flex items-center justify-center md:justify-between p-2 md:px-4 md:py-2 bg-red-50 text-red-600 rounded-xl hover:bg-red-100 transition font-medium w-full relative" title="Lixeira">
        <div className="flex items-center gap-3">
          <Trash2 size={19} /> <span className="hidden md:inline text-sm">Lixeira</span>
        </div>
        {trashCount > 0 && (
          <span className="absolute -top-1.5 -right-1.5 md:static bg-red-500 text-white text-xs font-bold w-5 h-5 flex items-center justify-center rounded-full shadow-sm">
            {trashCount}
          </span>
        )}
      </button>
    </div>
  );
}