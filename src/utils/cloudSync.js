import { supabase } from './supabase';
import { getDB, setDB, deleteDB } from './db';

const BUCKET_NAME = 'board-media';
const MEDIA_TYPES = ['image', 'video', 'audio'];

function dataUrlToBlob(dataUrl) {
  const [header, base64] = dataUrl.split(',');
  const mimeMatch = header.match(/:(.*?);/);
  const mime = mimeMatch ? mimeMatch[1] : 'application/octet-stream';
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mime });
}

function getExtensionFromMime(mime, fallbackType) {
  if (mime && mime.includes('/')) {
    const ext = mime.split('/')[1].split(';')[0].replace('jpeg', 'jpg');
    if (ext) return ext;
  }
  if (fallbackType === 'image') return 'png';
  if (fallbackType === 'video') return 'mp4';
  if (fallbackType === 'audio') return 'webm';
  return 'bin';
}

export async function uploadMediaToStorage(userId, fileOrDataUrl, type = 'image') {
  if (!supabase || !userId || !navigator.onLine || !fileOrDataUrl) return null;

  try {
    let blob = fileOrDataUrl;
    if (typeof fileOrDataUrl === 'string') {
      if (!fileOrDataUrl.startsWith('data:')) return fileOrDataUrl;
      blob = dataUrlToBlob(fileOrDataUrl);
    }

    const ext = getExtensionFromMime(blob.type, type);
    const fileName = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}.${ext}`;
    const filePath = `${userId}/${fileName}`;

    const { error } = await supabase.storage
      .from(BUCKET_NAME)
      .upload(filePath, blob, {
        contentType: blob.type || undefined,
        upsert: false,
      });

    if (error) return null;

    const { data } = supabase.storage.from(BUCKET_NAME).getPublicUrl(filePath);
    return data?.publicUrl || null;
  } catch {
    return null;
  }
}

async function migrateBase64Items(userId, list = []) {
  if (!Array.isArray(list) || list.length === 0) return list;

  return Promise.all(
    list.map(async (item) => {
      if (
        MEDIA_TYPES.includes(item.type) &&
        typeof item.content === 'string' &&
        item.content.startsWith('data:')
      ) {
        const publicUrl = await uploadMediaToStorage(userId, item.content, item.type);
        if (publicUrl) {
          return { ...item, content: publicUrl };
        }
      }
      return item;
    })
  );
}

export async function pushBoardToCloud(userId, boardData) {
  if (!supabase || !userId || !navigator.onLine) return false;

  const [cleanItems, cleanTrash] = await Promise.all([
    migrateBase64Items(userId, boardData.items || []),
    migrateBase64Items(userId, boardData.trashItems || []),
  ]);

  const updatedAt = boardData.updatedAt || new Date().toISOString();

  const { error } = await supabase.from('boards').upsert({
    id: boardData.id,
    user_id: userId,
    name: boardData.name,
    organization: boardData.organization || 'Geral',
    items: cleanItems,
    trash_items: cleanTrash,
    connections: boardData.connections || [],
    drawings: boardData.drawings || [],
    view: boardData.view || { pan: { x: 0, y: 0 }, scale: 1 },
    updated_at: updatedAt,
  });

  if (!error) {
    await Promise.all([
      setDB(`board_${boardData.id}_updated_at`, updatedAt),
      setDB(`board_${boardData.id}_dirty`, false),
    ]);
  }

  return !error;
}

export async function deleteBoardFromCloud(userId, boardId) {
  if (!supabase || !userId || !navigator.onLine) return;
  await supabase.from('boards').delete().eq('user_id', userId).eq('id', boardId);
}

export async function syncAllBoards(userId) {
  if (!supabase || !userId || !navigator.onLine) return null;

  const { data: cloudBoards, error } = await supabase
    .from('boards')
    .select('*')
    .eq('user_id', userId);

  if (error) return null;

  const localProjects = (await getDB('quadro_projects')) || [];

  // Se a nuvem estiver vazia, envia os quadros locais para lá
  if (!cloudBoards || cloudBoards.length === 0) {
    for (const proj of localProjects) {
      const [items, trashItems, connections, drawings, view, updatedAt] = await Promise.all([
        getDB(`board_${proj.id}_items`),
        getDB(`board_${proj.id}_trash`),
        getDB(`board_${proj.id}_connections`),
        getDB(`board_${proj.id}_drawings`),
        getDB(`board_${proj.id}_view`),
        getDB(`board_${proj.id}_updated_at`),
      ]);
      await pushBoardToCloud(userId, {
        id: proj.id,
        name: proj.name,
        organization: proj.organization || 'Geral',
        items,
        trashItems,
        connections,
        drawings,
        view,
        updatedAt: updatedAt || new Date().toISOString(),
      });
    }
    return { projects: localProjects, hasChanges: false };
  }

  let hasChanges = false;
  const cloudMap = new Map(cloudBoards.map((b) => [b.id, b]));
  const mergedProjects = [];

  // 1. Compara cada quadro da nuvem com o local usando data + flag dirty
  for (const b of cloudBoards) {
    const [localUpdatedAt, localDirty] = await Promise.all([
      getDB(`board_${b.id}_updated_at`),
      getDB(`board_${b.id}_dirty`),
    ]);

    const cloudTime = Date.parse(b.updated_at || '') || 0;
    const localTime = Date.parse(localUpdatedAt || '') || 0;

    if (localDirty && localTime > cloudTime) {
      // Edição local offline mais recente: envia para a nuvem
      const localProj = localProjects.find((p) => p.id === b.id);
      const [items, trashItems, connections, drawings, view] = await Promise.all([
        getDB(`board_${b.id}_items`),
        getDB(`board_${b.id}_trash`),
        getDB(`board_${b.id}_connections`),
        getDB(`board_${b.id}_drawings`),
        getDB(`board_${b.id}_view`),
      ]);

      await pushBoardToCloud(userId, {
        id: b.id,
        name: localProj?.name || b.name,
        organization: localProj?.organization || b.organization || 'Geral',
        items,
        trashItems,
        connections,
        drawings,
        view,
        updatedAt: localUpdatedAt,
      });

      mergedProjects.push({
        id: b.id,
        name: localProj?.name || b.name,
        organization: localProj?.organization || b.organization || 'Geral',
      });
    } else {
      // Nuvem é mais recente (ou dispositivo abriu depois de editado em outro)
      if (!localUpdatedAt || cloudTime !== localTime) {
        await Promise.all([
          setDB(`board_${b.id}_items`, b.items || []),
          setDB(`board_${b.id}_trash`, b.trash_items || []),
          setDB(`board_${b.id}_connections`, b.connections || []),
          setDB(`board_${b.id}_drawings`, b.drawings || []),
          setDB(`board_${b.id}_view`, b.view || { pan: { x: 0, y: 0 }, scale: 1 }),
          setDB(`board_${b.id}_updated_at`, b.updated_at || new Date().toISOString()),
          setDB(`board_${b.id}_dirty`, false),
        ]);
        hasChanges = true;
      }

      mergedProjects.push({
        id: b.id,
        name: b.name,
        organization: b.organization || 'Geral',
      });
    }
  }

  // 2. Quadros que só existem localmente: sobe se foi criado offline, senão remove (foi excluído em outro dispositivo)
  for (const proj of localProjects) {
    if (cloudMap.has(proj.id)) continue;

    const [localDirty, localUpdatedAt] = await Promise.all([
      getDB(`board_${proj.id}_dirty`),
      getDB(`board_${proj.id}_updated_at`),
    ]);

    if (localDirty) {
      const [items, trashItems, connections, drawings, view] = await Promise.all([
        getDB(`board_${proj.id}_items`),
        getDB(`board_${proj.id}_trash`),
        getDB(`board_${proj.id}_connections`),
        getDB(`board_${proj.id}_drawings`),
        getDB(`board_${proj.id}_view`),
      ]);
      await pushBoardToCloud(userId, {
        id: proj.id,
        name: proj.name,
        organization: proj.organization || 'Geral',
        items,
        trashItems,
        connections,
        drawings,
        view,
        updatedAt: localUpdatedAt || new Date().toISOString(),
      });
      mergedProjects.push(proj);
    } else {
      hasChanges = true;
      await Promise.all([
        deleteDB(`board_${proj.id}_items`),
        deleteDB(`board_${proj.id}_trash`),
        deleteDB(`board_${proj.id}_connections`),
        deleteDB(`board_${proj.id}_drawings`),
        deleteDB(`board_${proj.id}_view`),
        deleteDB(`board_${proj.id}_updated_at`),
        deleteDB(`board_${proj.id}_dirty`),
      ]);
    }
  }

  const projectsChanged =
    JSON.stringify(localProjects) !== JSON.stringify(mergedProjects);
  if (projectsChanged) hasChanges = true;

  await setDB('quadro_projects', mergedProjects);

  return { projects: mergedProjects, hasChanges };
}