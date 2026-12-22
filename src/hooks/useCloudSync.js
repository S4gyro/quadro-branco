import { useState, useEffect, useRef, useCallback } from 'react';
import { supabase } from '../utils/supabase';
import {
  pushBoardToCloud,
  syncAllBoards,
  uploadMediaToStorage,
  deleteBoardFromCloud,
} from '../utils/cloudSync';

export function useCloudSync({ board, canvas }) {
  const [user, setUser] = useState(null);
  const [syncStatus, setSyncStatus] = useState('Local');
  const [isInitialSyncDone, setIsInitialSyncDone] = useState(false);

  const lastPushRef = useRef(0);
  const lastSyncedVersionRef = useRef(0);
  const isPullingRef = useRef(false);

  const canvasRef = useRef(canvas);
  canvasRef.current = canvas;

  const reloadFromLocalRef = useRef(board.reloadFromLocal);
  reloadFromLocalRef.current = board.reloadFromLocal;

  // Monitora login/logout
  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => setUser(data.session?.user ?? null));
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      const nextUser = session?.user ?? null;
      setUser(nextUser);
      if (!nextUser) {
        setIsInitialSyncDone(false);
        setSyncStatus('Local');
      }
    });
    return () => subscription.unsubscribe();
  }, []);

  // Baixa novidades da nuvem e atualiza a tela em memória (sem reload)
  const pullFromCloud = useCallback(async (targetUser, { forceReload = false } = {}) => {
    if (!targetUser || isPullingRef.current) return false;
    if (!navigator.onLine) {
      setSyncStatus('Offline');
      return false;
    }

    isPullingRef.current = true;
    setSyncStatus('Sincronizando...');
    try {
      const result = await syncAllBoards(targetUser.id);
      if (result) {
        if (result.hasChanges || forceReload) {
          await reloadFromLocalRef.current();
        }
        setSyncStatus('Sincronizado');
        return true;
      }
      setSyncStatus('Offline / Erro');
      return false;
    } finally {
      isPullingRef.current = false;
    }
  }, []);

  // Pull inicial ao abrir/logar antes de liberar envios automáticos
  useEffect(() => {
    if (!user) return;
    let active = true;

    async function runInitialSync() {
      setIsInitialSyncDone(false);
      await pullFromCloud(user, { forceReload: true });
      if (active) setIsInitialSyncDone(true);
    }

    runInitialSync();
    return () => { active = false; };
  }, [user, pullFromCloud]);

  // Sincronização manual (botão no modal)
  const handleSyncNow = useCallback(async () => {
    if (!user) return;
    await pullFromCloud(user, { forceReload: true });
  }, [user, pullFromCloud]);

  // Puxa novidades ao voltar para a aba ou reconectar na internet
  useEffect(() => {
    if (!user) return;

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        pullFromCloud(user);
      }
    };

    const handleOnline = () => {
      pullFromCloud(user);
    };

    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('online', handleOnline);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('online', handleOnline);
    };
  }, [user, pullFromCloud]);

  // Escuta alterações de outros dispositivos (Supabase Realtime)
  useEffect(() => {
    if (!supabase || !user) return;

    const channel = supabase
      .channel(`boards-sync-${user.id}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'boards', filter: `user_id=eq.${user.id}` },
        async () => {
          if (Date.now() - lastPushRef.current < 3500) return;
          await pullFromCloud(user);
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user, pullFromCloud]);

  // Envio automático para a nuvem SOMENTE após edição real do usuário
  useEffect(() => {
    if (
      !user ||
      !isInitialSyncDone ||
      !board.activeProjectId ||
      board.loadedProjectId !== board.activeProjectId
    ) {
      return;
    }

    if (board.changeVersion <= lastSyncedVersionRef.current) return;

    const activeProj = board.projects.find((p) => p.id === board.activeProjectId);
    if (!activeProj) return;

    const versionToSync = board.changeVersion;
    setSyncStatus('Salvando...');

    const timer = setTimeout(async () => {
      lastPushRef.current = Date.now();
      const ok = await pushBoardToCloud(user.id, {
        id: activeProj.id,
        name: activeProj.name,
        organization: activeProj.organization || 'Geral',
        items: board.items,
        trashItems: board.trashItems,
        connections: board.connections,
        drawings: board.drawings,
        view: { pan: canvasRef.current.pan, scale: canvasRef.current.scale },
      });
      lastPushRef.current = Date.now();
      if (ok) {
        lastSyncedVersionRef.current = versionToSync;
        setSyncStatus('Sincronizado');
      } else {
        setSyncStatus('Offline');
      }
    }, 1500);

    return () => clearTimeout(timer);
  }, [
    user,
    isInitialSyncDone,
    board.changeVersion,
    board.activeProjectId,
    board.loadedProjectId,
    board.projects,
    board.items,
    board.trashItems,
    board.connections,
    board.drawings,
  ]);

  // Excluir quadro também na nuvem
  const deleteCloudBoard = useCallback(
    async (boardId) => {
      if (!user) return;
      lastPushRef.current = Date.now();
      await deleteBoardFromCloud(user.id, boardId);
    },
    [user]
  );

  // Upload de mídia (Storage se online, Base64 se offline)
  const saveMediaFile = useCallback(
    async (type, fileOrDataUrl) => {
      if (user && navigator.onLine) {
        setSyncStatus('Enviando...');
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

  return { user, syncStatus, handleSyncNow, saveMediaFile, deleteCloudBoard };
}