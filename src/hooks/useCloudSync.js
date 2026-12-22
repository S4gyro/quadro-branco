import { useState, useEffect, useRef, useCallback } from 'react';
import { supabase } from '../utils/supabase';
import { pushBoardToCloud, syncAllBoards, uploadMediaToStorage } from '../utils/cloudSync';

export function useCloudSync({ board, canvas }) {
  const [user, setUser] = useState(null);
  const [syncStatus, setSyncStatus] = useState('Local');
  const isFirstSyncRef = useRef(true);
  const lastPushRef = useRef(0);

  // Monitora login/logout
  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => setUser(data.session?.user ?? null));
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
    });
    return () => subscription.unsubscribe();
  }, []);

  // Sincronização manual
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

  // Escuta alterações feitas em outros dispositivos (Supabase Realtime)
  useEffect(() => {
    if (!supabase || !user) return;

    const channel = supabase
      .channel(`boards-sync-${user.id}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'boards', filter: `user_id=eq.${user.id}` },
        async () => {
          // Ignora o próprio salvamento recente para evitar loop
          if (Date.now() - lastPushRef.current < 3500) return;
          setSyncStatus('Atualizando...');
          const synced = await syncAllBoards(user.id);
          if (synced) window.location.reload();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user]);

  // Envio automático para a nuvem após alterações locais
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
      lastPushRef.current = Date.now();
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

  return { user, syncStatus, handleSyncNow, saveMediaFile };
}