import { useState, useEffect, useRef, useCallback } from 'react';
import { Cloud, CloudOff, Eraser, X } from 'lucide-react';
import { toPng } from 'html-to-image';
import BoardItem from './components/BoardItem';
import ConnectionsLayer from './components/ConnectionsLayer';
import DrawingLayer from './components/DrawingLayer';
import ConnectionBar from './components/ConnectionBar';
import SelectionBar from './components/SelectionBar';
import SearchModal from './components/SearchModal';
import AuthModal from './components/AuthModal';
import Toolbar from './components/Toolbar';
import ZoomBar from './components/ZoomBar';
import TrashModal from './components/TrashModal';
import ProjectBar from './components/ProjectBar';
import StatsPanel from './components/StatsPanel';
import { useCanvas } from './hooks/useCanvas';
import { useBoardData } from './hooks/useBoardData';
import { useAudioRecorder } from './hooks/useAudioRecorder';
import { supabase } from './utils/supabase';
import { pushBoardToCloud, syncAllBoards, uploadMediaToStorage } from './utils/cloudSync';

const PEN_COLORS = ['#2563eb', '#ef4444', '#16a34a', '#eab308', '#111827', '#ffffff'];

export default function App() {
  const [isTrashOpen, setIsTrashOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isAudioMenuOpen, setIsAudioMenuOpen] = useState(false);
  const [connectingFromId, setConnectingFromId] = useState(null);
  const [selectedConnId, setSelectedConnId] = useState(null);
  const [isSelectMode, setIsSelectMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState([]);
  const [activeItemId, setActiveItemId] = useState(null);
  const [darkMode, setDarkMode] = useState(() => localStorage.getItem('quadro_dark_mode') === 'true');

  // Estado da Caneta
  const [isDrawMode, setIsDrawMode] = useState(false);
  const [penColor, setPenColor] = useState('#2563eb');
  const [penWidth, setPenWidth] = useState(4);
  const [currentStroke, setCurrentStroke] = useState(null);

  const [user, setUser] = useState(null);
  const [isAuthOpen, setIsAuthOpen] = useState(false);
  const [syncStatus, setSyncStatus] = useState('Local');

  const boardRef = useRef(null);
  const fileInputRef = useRef(null);
  const audioInputRef = useRef(null);
  const videoInputRef = useRef(null);
  const isFirstSyncRef = useRef(true);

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
    onEscape: () => {
      clearSelections();
      setIsDrawMode(false);
    },
  });

  const board = useBoardData({
    pan: canvas.pan,
    scale: canvas.scale,
    setPan: canvas.setPan,
    setScale: canvas.setScale,
  });

  const saveMediaFile = useCallback(
    async (type, fileOrDataUrl) => {
      if (user && navigator.onLine) {
        setSyncStatus('A enviar...');
        const publicUrl = await uploadMediaToStorage(user.id, fileOrDataUrl, type);
        if (publicUrl) {
          board.addItem(type, publicUrl);
          return;
        }
      }

      if (typeof fileOrDataUrl === 'string') {
        board.addItem(type, fileOrDataUrl);
      } else {
        const reader = new FileReader();
        reader.onload = (e) => board.addItem(type, e.target.result);
        reader.readAsDataURL(fileOrDataUrl);
      }
    },
    [user, board]
  );

  const { isRecording, startRecording, stopRecording } = useAudioRecorder((audioBase64) => {
    saveMediaFile('audio', audioBase64);
  });

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => setUser(data.session?.user ?? null));
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
    });
    return () => subscription.unsubscribe();
  }, []);

  const handleSyncNow = useCallback(async () => {
    if (!user) return;
    setSyncStatus('Sincronizando...');
    const synced = await syncAllBoards(user.id);
    if (synced) {
      setSyncStatus('Sincronizado');
      window.location.reload();
    } else {
      setSyncStatus('Offline / Erro');
    }
  }, [user]);

  useEffect(() => {
    if (!user || !board.activeProjectId) return;
    if (isFirstSyncRef.current) {
      isFirstSyncRef.current = false;
      return;
    }

    const activeProj = board.projects.find((p) => p.id === board.activeProjectId);
    if (!activeProj) return;

    setSyncStatus('Salvando...');
    const timer = setTimeout(async () => {
      const ok = await pushBoardToCloud(user.id, {
        id: activeProj.id,
        name: activeProj.name,
        organization: activeProj.organization || 'Geral',
        items: board.items,
        trashItems: board.trashItems,
        connections: board.connections,
        drawings: board.drawings,
        view: { pan: canvas.pan, scale: canvas.scale },
      });
      setSyncStatus(ok ? 'Sincronizado' : 'Offline');
    }, 1500);

    return () => clearTimeout(timer);
  }, [
    user,
    board.activeProjectId,
    board.projects,
    board.items,
    board.trashItems,
    board.connections,
    board.drawings,
    canvas.pan,
    canvas.scale,
  ]);

  useEffect(() => {
    const handlePaste = (e) => {
      const clipboardItems = e.clipboardData?.items;
      if (!clipboardItems) return;
      for (const item of clipboardItems) {
        if (item.type.startsWith('image/')) {
          e.preventDefault();
          const file = item.getAsFile();
          if (file) {
            saveMediaFile('image', file);
          }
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
  }, [board, saveMediaFile]);

  // Handlers de Desenho Livre
  const toCanvasPoint = (clientX, clientY) => ({
    x: (clientX - canvas.pan.x) / canvas.scale,
    y: (clientY - canvas.pan.y) / canvas.scale,
  });

  const handleBoardMouseDown = (e) => {
    if (isDrawMode) {
      if (e.button !== 0) return;
      const pt = toCanvasPoint(e.clientX, e.clientY);
      setCurrentStroke({ id: Date.now().toString(), color: penColor, width: penWidth, points: [pt] });
      return;
    }
    canvas.handleMouseDown(e);
  };

  const handleBoardMouseMove = (e) => {
    if (isDrawMode && currentStroke) {
      const pt = toCanvasPoint(e.clientX, e.clientY);
      setCurrentStroke((prev) => (prev ? { ...prev, points: [...prev.points, pt] } : null));
    }
  };

  const finishStroke = () => {
    if (currentStroke) {
      board.addDrawing(currentStroke);
      setCurrentStroke(null);
    }
  };

  const handleBoardTouchStart = (e) => {
    if (isDrawMode && e.touches.length === 1) {
      const t = e.touches[0];
      const pt = toCanvasPoint(t.clientX, t.clientY);
      setCurrentStroke({ id: Date.now().toString(), color: penColor, width: penWidth, points: [pt] });
      return;
    }
    canvas.handleTouchStart(e);
  };

  const handleBoardTouchMove = (e) => {
    if (isDrawMode && currentStroke && e.touches.length === 1) {
      const t = e.touches[0];
      const pt = toCanvasPoint(t.clientX, t.clientY);
      setCurrentStroke((prev) => (prev ? { ...prev, points: [...prev.points, pt] } : null));
      return;
    }
    canvas.handleTouchMove(e);
  };

  const handleBoardTouchEnd = (e) => {
    if (isDrawMode && currentStroke) {
      finishStroke();
      return;
    }
    canvas.handleTouchEnd(e);
  };

  // Exportar quadro como PNG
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
    if (file) {
      saveMediaFile(type, file);
    }
    event.target.value = null;
    if (type === 'audio') setIsAudioMenuOpen(false);
  };

  const handleStartOrFinishConnect = (itemId) => {
    setIsSelectMode(false);
    setIsDrawMode(false);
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
        cursor: isDrawMode ? 'crosshair' : canvas.isPanning ? 'grabbing' : 'grab',
      }}
      onMouseDown={handleBoardMouseDown}
      onMouseMove={handleBoardMouseMove}
      onMouseUp={finishStroke}
      onMouseLeave={finishStroke}
      onTouchStart={handleBoardTouchStart}
      onTouchMove={handleBoardTouchMove}
      onTouchEnd={handleBoardTouchEnd}
    >
      {/* Elementos de interface ignorados na exportação PNG */}
      <div data-export-ignore="true">
        <ProjectBar
          projects={board.projects}
          activeProjectId={board.activeProjectId}
          onSelectProject={(id) => {
            clearSelections();
            setIsTrashOpen(false);
            setIsDrawMode(false);
            board.setActiveProjectId(id);
          }}
          onCreateProject={board.createProject}
          onCreateOrganization={board.createOrganization}
          onRenameOrganization={board.renameOrganization}
          onChangeOrganization={board.changeProjectOrganization}
          onRenameProject={board.renameProject}
          onDeleteProject={board.deleteProject}
          onExportProject={board.exportProject}
          onImportProject={board.importProject}
        />

        <button
          onClick={() => setIsAuthOpen(true)}
          onMouseDown={(e) => e.stopPropagation()}
          onTouchStart={(e) => e.stopPropagation()}
          className={`fixed top-16 right-3 z-40 flex items-center gap-1.5 px-3 py-2 rounded-xl shadow-md border text-xs font-medium transition ${
            user
              ? 'bg-blue-50 text-blue-600 border-blue-200 hover:bg-blue-100'
              : darkMode
              ? 'bg-gray-900/90 text-gray-200 border-gray-700 hover:bg-gray-800'
              : 'bg-white/90 text-gray-600 border-gray-100 hover:bg-gray-50'
          }`}
          title="Sincronização na nuvem"
        >
          {user ? <Cloud size={16} /> : <CloudOff size={16} />}
          <span className="hidden md:inline">{user ? syncStatus : 'Entrar'}</span>
        </button>

        <StatsPanel
          items={board.items}
          trashItems={board.trashItems}
          connections={board.connections}
        />

        {isDrawMode && (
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
              onClick={board.clearDrawings}
              className="p-1.5 text-gray-500 hover:text-red-500 rounded-lg transition"
              title="Limpar desenhos"
            >
              <Eraser size={16} />
            </button>
            <button
              onClick={() => setIsDrawMode(false)}
              className="p-1.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition"
              title="Sair do modo caneta"
            >
              <X size={16} />
            </button>
          </div>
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

      {/* Área do Quadro (exportada no PNG) */}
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

        <DrawingLayer drawings={board.drawings} currentStroke={currentStroke} />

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
          isDrawMode={isDrawMode}
          onToggleDrawMode={() => {
            clearSelections();
            setIsDrawMode((prev) => !prev);
          }}
          onExportPng={handleExportPng}
          isSelectMode={isSelectMode}
          onToggleSelectMode={() => {
            setIsDrawMode(false);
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
          user={user}
          syncStatus={syncStatus}
          onSyncNow={handleSyncNow}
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