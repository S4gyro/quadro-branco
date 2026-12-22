import { useState, useEffect, useRef, useCallback } from 'react';
import { Cloud, CloudOff } from 'lucide-react';
import { toPng } from 'html-to-image';
import BoardItem from './components/BoardItem';
import ConnectionsLayer from './components/ConnectionsLayer';
import DrawingLayer from './components/DrawingLayer';
import DrawingBar from './components/DrawingBar';
import ConnectionBar from './components/ConnectionBar';
import SelectionBar from './components/SelectionBar';
import SearchModal from './components/SearchModal';
import AuthModal from './components/AuthModal';
import Toolbar from './components/Toolbar';
import ZoomBar from './components/ZoomBar';
import TrashModal from './components/TrashModal';
import ProjectBar from './components/ProjectBar';
import StatsPanel from './components/StatsPanel';
import InstallPwaButton from './components/InstallPwaButton';
import { useCanvas } from './hooks/useCanvas';
import { useBoardData } from './hooks/useBoardData';
import { useDrawing } from './hooks/useDrawing';
import { useCloudSync } from './hooks/useCloudSync';
import { useAudioRecorder } from './hooks/useAudioRecorder';

export default function App() {
  const [isTrashOpen, setIsTrashOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isAuthOpen, setIsAuthOpen] = useState(false);
  const [isAudioMenuOpen, setIsAudioMenuOpen] = useState(false);
  const [connectingFromId, setConnectingFromId] = useState(null);
  const [selectedConnId, setSelectedConnId] = useState(null);
  const [isSelectMode, setIsSelectMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState([]);
  const [activeItemId, setActiveItemId] = useState(null);
  const [darkMode, setDarkMode] = useState(() => localStorage.getItem('quadro_dark_mode') === 'true');

  const boardRef = useRef(null);
  const fileInputRef = useRef(null);
  const audioInputRef = useRef(null);
  const videoInputRef = useRef(null);

  useEffect(() => {
    localStorage.setItem('quadro_dark_mode', String(darkMode));
  }, [darkMode]);

  const clearSelections = useCallback(() => {
    setIsAudioMenuOpen(false);
    setConnectingFromId(null);
    setSelectedConnId(null);
    setSelectedIds([]);
    setIsSelectMode(false);
    setIsSearchOpen(false);
  }, []);

  const canvas = useCanvas({
    onBackgroundClick: clearSelections,
    onEscape: clearSelections,
  });

  const board = useBoardData({
    pan: canvas.pan,
    scale: canvas.scale,
    setPan: canvas.setPan,
    setScale: canvas.setScale,
  });

  const drawing = useDrawing({
    canvas,
    onAddDrawing: board.addDrawing,
  });

  const cloud = useCloudSync({ board, canvas });

  const { isRecording, startRecording, stopRecording } = useAudioRecorder((audioBase64) => {
    cloud.saveMediaFile('audio', audioBase64);
  });

  useEffect(() => {
    const handlePaste = (e) => {
      const clipboardItems = e.clipboardData?.items;
      if (!clipboardItems) return;
      for (const item of clipboardItems) {
        if (item.type.startsWith('image/')) {
          e.preventDefault();
          const file = item.getAsFile();
          if (file) cloud.saveMediaFile('image', file);
          break;
        }
      }
    };

    const handleKeyDown = (e) => {
      const isTyping = ['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName);
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !isTyping) {
        e.preventDefault();
        board.undo();
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsSearchOpen((prev) => !prev);
      }
    };

    window.addEventListener('paste', handlePaste);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('paste', handlePaste);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [board, cloud]);

  const handleExportPng = async () => {
    if (!boardRef.current) return;
    try {
      const activeProj = board.projects.find((p) => p.id === board.activeProjectId);
      const dataUrl = await toPng(boardRef.current, {
        cacheBust: true,
        pixelRatio: 2,
        filter: (node) => !node?.dataset?.exportIgnore,
      });
      const link = document.createElement('a');
      link.download = `${(activeProj?.name || 'quadro').replace(/\s+/g, '_')}.png`;
      link.href = dataUrl;
      link.click();
    } catch {
      alert('Não foi possível exportar a imagem deste quadro.');
    }
  };

  const handleFileUpload = (type) => (event) => {
    const file = event.target.files[0];
    if (file) cloud.saveMediaFile(type, file);
    event.target.value = null;
    if (type === 'audio') setIsAudioMenuOpen(false);
  };

  const handleStartOrFinishConnect = (itemId) => {
    setIsSelectMode(false);
    drawing.setIsDrawMode(false);
    setSelectedIds([]);
    if (!connectingFromId) {
      setConnectingFromId(itemId);
      setSelectedConnId(null);
      return;
    }
    if (connectingFromId === itemId) {
      setConnectingFromId(null);
      return;
    }
    const newId = board.addConnection(connectingFromId, itemId);
    if (newId) setSelectedConnId(newId);
    setConnectingFromId(null);
  };

  const toggleSelectItem = (id) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]));
  };

  const handleFocusItem = (item) => {
    const w = parseInt(item.width, 10) || 250;
    const h = parseInt(item.height, 10) || 200;
    setActiveItemId(item.id);
    canvas.setScale(1);
    canvas.setPan({
      x: window.innerWidth / 2 - (item.x + w / 2),
      y: window.innerHeight / 2 - (item.y + h / 2),
    });
  };

  const handleCenterView = () => {
    if (board.items.length === 0) {
      canvas.setPan({ x: 0, y: 0 });
      canvas.setScale(1);
      return;
    }
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    board.items.forEach((item) => {
      const w = parseInt(item.width, 10) || 250;
      const h = parseInt(item.height, 10) || 200;
      if (item.x < minX) minX = item.x;
      if (item.y < minY) minY = item.y;
      if (item.x + w > maxX) maxX = item.x + w;
      if (item.y + h > maxY) maxY = item.y + h;
    });
    canvas.setScale(1);
    canvas.setPan({
      x: window.innerWidth / 2 - (minX + maxX) / 2,
      y: window.innerHeight / 2 - (minY + maxY) / 2,
    });
  };

  const selectedConn = board.connections.find((c) => c.id === selectedConnId);

  return (
    <div
      ref={boardRef}
      className={`fixed inset-0 overflow-hidden select-none touch-none transition-colors ${
        darkMode ? 'bg-gray-950' : 'bg-gray-50'
      }`}
      style={{
        backgroundImage: `radial-gradient(${darkMode ? '#334155' : '#c1c1c1'} ${1.5 * canvas.scale}px, transparent ${1.5 * canvas.scale}px)`,
        backgroundSize: `${20 * canvas.scale}px ${20 * canvas.scale}px`,
        backgroundPosition: `${canvas.pan.x}px ${canvas.pan.y}px`,
        cursor: drawing.isDrawMode ? 'crosshair' : canvas.isPanning ? 'grabbing' : 'grab',
      }}
      onMouseDown={drawing.handleMouseDown}
      onMouseMove={drawing.handleMouseMove}
      onMouseUp={drawing.finishStroke}
      onMouseLeave={drawing.finishStroke}
      onTouchStart={drawing.handleTouchStart}
      onTouchMove={drawing.handleTouchMove}
      onTouchEnd={drawing.handleTouchEnd}
    >
      {/* Interface ignorada na exportação PNG */}
      <div data-export-ignore="true">
        <ProjectBar
          projects={board.projects}
          activeProjectId={board.activeProjectId}
          onSelectProject={(id) => {
            clearSelections();
            setIsTrashOpen(false);
            drawing.setIsDrawMode(false);
            board.setActiveProjectId(id);
          }}
          onCreateProject={board.createProject}
          onCreateOrganization={board.createOrganization}
          onRenameOrganization={board.renameOrganization}
          onChangeOrganization={board.changeProjectOrganization}
          onRenameProject={board.renameProject}
          onDeleteProject={async (id) => {
            if (await board.deleteProject(id)) {
              cloud.deleteCloudBoard(id);
            }
          }}
          onExportProject={board.exportProject}
          onImportProject={board.importProject}
        />

        <div
          className="fixed top-3 right-3 md:top-4 md:right-6 z-50 flex items-center gap-1.5"
          onMouseDown={(e) => e.stopPropagation()}
          onTouchStart={(e) => e.stopPropagation()}
        >
          <InstallPwaButton darkMode={darkMode} />
          <StatsPanel
            items={board.items}
            trashItems={board.trashItems}
            connections={board.connections}
          />
        </div>

        <button
          onClick={() => setIsAuthOpen(true)}
          onMouseDown={(e) => e.stopPropagation()}
          onTouchStart={(e) => e.stopPropagation()}
          className={`fixed top-16 right-3 md:right-6 z-40 flex items-center gap-1.5 px-3 py-2 rounded-xl shadow-md border text-xs font-medium transition ${
            cloud.user
              ? 'bg-blue-50 text-blue-600 border-blue-200 hover:bg-blue-100'
              : darkMode
              ? 'bg-gray-900/90 text-gray-200 border-gray-700 hover:bg-gray-800'
              : 'bg-white/90 text-gray-600 border-gray-100 hover:bg-gray-50'
          }`}
          title="Sincronização na nuvem"
        >
          {cloud.user ? <Cloud size={16} /> : <CloudOff size={16} />}
          <span className="hidden md:inline">{cloud.user ? cloud.syncStatus : 'Entrar'}</span>
        </button>

        {drawing.isDrawMode && (
          <DrawingBar
            penColor={drawing.penColor}
            setPenColor={drawing.setPenColor}
            penWidth={drawing.penWidth}
            setPenWidth={drawing.setPenWidth}
            onClear={board.clearDrawings}
            onClose={() => drawing.setIsDrawMode(false)}
          />
        )}

        {connectingFromId && (
          <div
            onClick={() => setConnectingFromId(null)}
            className="absolute top-16 md:top-4 left-1/2 -translate-x-1/2 z-50 bg-blue-600 text-white text-xs md:text-sm font-medium px-4 py-2 rounded-full shadow-lg cursor-pointer whitespace-nowrap"
          >
            Toque no item de destino para ligar (ou aqui para cancelar)
          </div>
        )}

        {isSelectMode && selectedIds.length === 0 && (
          <div
            onClick={() => setIsSelectMode(false)}
            className="absolute top-16 md:top-4 left-1/2 -translate-x-1/2 z-50 bg-blue-600 text-white text-xs md:text-sm font-medium px-4 py-2 rounded-full shadow-lg cursor-pointer whitespace-nowrap"
          >
            Modo seleção: toque nos itens (ou aqui para sair)
          </div>
        )}

        <SelectionBar
          selectedCount={selectedIds.length}
          projects={board.projects}
          activeProjectId={board.activeProjectId}
          onMoveToProject={async (targetId) => {
            if (await board.transferItemsToProject(selectedIds, targetId)) {
              setSelectedIds([]);
              setIsSelectMode(false);
            }
          }}
          onDeleteSelected={() => {
            if (board.deleteMultipleItems(selectedIds)) {
              setSelectedIds([]);
              setIsSelectMode(false);
            }
          }}
          onClear={() => {
            setSelectedIds([]);
            setIsSelectMode(false);
          }}
        />

        <ConnectionBar
          connection={selectedConn}
          onUpdate={board.updateConnection}
          onDelete={(id) => {
            if (board.deleteConnection(id)) setSelectedConnId(null);
          }}
          onClose={() => setSelectedConnId(null)}
        />
      </div>

      {/* Área do Quadro */}
      <div
        className="pointer-events-none"
        style={{
          transform: `translate(${canvas.pan.x}px, ${canvas.pan.y}px) scale(${canvas.scale})`,
          transformOrigin: '0 0',
        }}
      >
        <ConnectionsLayer
          items={board.items}
          connections={board.connections}
          selectedConnId={selectedConnId}
          onSelectConnection={setSelectedConnId}
        />

        <DrawingLayer drawings={board.drawings} currentStroke={drawing.currentStroke} />

        {board.items.map((item) => (
          <BoardItem
            key={item.id}
            item={item}
            scale={canvas.scale}
            darkMode={darkMode}
            isActive={activeItemId === item.id}
            onFocus={() => setActiveItemId(item.id)}
            onUpdate={board.updateItem}
            onDelete={board.deleteItem}
            onActionStart={board.pushHistory}
            isConnectingSource={connectingFromId === item.id}
            isConnectingMode={Boolean(connectingFromId)}
            onStartOrFinishConnect={handleStartOrFinishConnect}
            isSelectMode={isSelectMode}
            isSelected={selectedIds.includes(item.id)}
            onToggleSelect={toggleSelectItem}
            onMoveSelected={(dx, dy) => board.moveItems(selectedIds, dx, dy)}
          />
        ))}
      </div>

      <input type="file" accept="image/*" ref={fileInputRef} onChange={handleFileUpload('image')} className="hidden" />
      <input type="file" accept="video/*" ref={videoInputRef} onChange={handleFileUpload('video')} className="hidden" />
      <input type="file" accept="audio/*" ref={audioInputRef} onChange={handleFileUpload('audio')} className="hidden" />

      <div data-export-ignore="true">
        <Toolbar
          onAddText={() => board.addItem('text')}
          onAddChecklist={() => board.addItem('checklist', [])}
          onTriggerImage={() => fileInputRef.current.click()}
          onTriggerVideo={() => videoInputRef.current.click()}
          onTriggerAudio={() => audioInputRef.current.click()}
          isRecording={isRecording}
          onStartRecording={async () => {
            if (await startRecording()) setIsAudioMenuOpen(false);
          }}
          onStopRecording={stopRecording}
          isAudioMenuOpen={isAudioMenuOpen}
          setIsAudioMenuOpen={setIsAudioMenuOpen}
          isDrawMode={drawing.isDrawMode}
          onToggleDrawMode={() => {
            clearSelections();
            drawing.setIsDrawMode((prev) => !prev);
          }}
          onExportPng={handleExportPng}
          isSelectMode={isSelectMode}
          onToggleSelectMode={() => {
            drawing.setIsDrawMode(false);
            setConnectingFromId(null);
            setSelectedConnId(null);
            setIsSelectMode((prev) => {
              if (prev) setSelectedIds([]);
              return !prev;
            });
          }}
          onOpenSearch={() => setIsSearchOpen(true)}
          onUndo={board.undo}
          canUndo={board.canUndo}
          trashCount={board.trashItems.length}
          onOpenTrash={() => setIsTrashOpen(true)}
          darkMode={darkMode}
          onToggleDarkMode={() => setDarkMode((prev) => !prev)}
        />

        <ZoomBar scale={canvas.scale} onZoom={canvas.handleZoom} onCenter={handleCenterView} />

        <SearchModal
          isOpen={isSearchOpen}
          onClose={() => setIsSearchOpen(false)}
          items={board.items}
          onSelectItem={handleFocusItem}
        />

        <AuthModal
          isOpen={isAuthOpen}
          onClose={() => setIsAuthOpen(false)}
          user={cloud.user}
          syncStatus={cloud.syncStatus}
          onSyncNow={cloud.handleSyncNow}
        />

        <TrashModal
          isOpen={isTrashOpen}
          onClose={() => setIsTrashOpen(false)}
          trashItems={board.trashItems}
          onRestore={board.restoreItem}
          onEmptyTrash={() => {
            if (board.emptyTrash()) setIsTrashOpen(false);
          }}
        />
      </div>
    </div>
  );
}