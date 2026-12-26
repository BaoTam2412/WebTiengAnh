import { isSupabaseConfigured, supabase } from '../lib/supabase';

const FOLDERS_PREFIX = 'vocaspark_folders_v1_';
let cloudFoldersDisabled = false;

function getLocalFoldersKey(userId) {
  return `${FOLDERS_PREFIX}${userId || 'anon'}`;
}

export function loadLocalFolders(userId) {
  try {
    const raw = localStorage.getItem(getLocalFoldersKey(userId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.map((x) => String(x || '').trim()).filter(Boolean)
      : [];
  } catch {
    return [];
  }
}

export function saveLocalFolders(userId, folderNames) {
  try {
    const unique = Array.from(
      new Set(folderNames.map((x) => String(x || '').trim()).filter(Boolean))
    );
    localStorage.setItem(getLocalFoldersKey(userId), JSON.stringify(unique));
  } catch {
    // ignore storage errors
  }
}

export async function fetchCloudFolders(userId) {
  if (!isSupabaseConfigured || !supabase || !userId || cloudFoldersDisabled) {
    return null;
  }
  try {
    const { data, error } = await supabase
      .from('folders')
      .select('name')
      .eq('user_id', userId)
      .order('created_at', { ascending: true });

    if (error) {
      if (
        error.code === '42P01' ||
        error.status === 404 ||
        error.message?.includes('folders')
      ) {
        cloudFoldersDisabled = true;
      }
      return null;
    }

    return (data || []).map((row) => row.name).filter(Boolean);
  } catch {
    return null;
  }
}

export async function createCloudFolder(userId, name) {
  if (!isSupabaseConfigured || !supabase || !userId || cloudFoldersDisabled) {
    return;
  }
  try {
    const { error } = await supabase
      .from('folders')
      .upsert({ user_id: userId, name }, { onConflict: 'user_id,name' });

    if (
      error &&
      (error.code === '42P01' ||
        error.status === 404 ||
        error.message?.includes('folders'))
    ) {
      cloudFoldersDisabled = true;
    }
  } catch {
    // ignore
  }
}

export async function renameCloudFolder(userId, oldName, newName) {
  if (!isSupabaseConfigured || !supabase || !userId || cloudFoldersDisabled) {
    return;
  }
  try {
    const { error } = await supabase
      .from('folders')
      .update({ name: newName })
      .eq('user_id', userId)
      .eq('name', oldName);

    if (
      error &&
      (error.code === '42P01' ||
        error.status === 404 ||
        error.message?.includes('folders'))
    ) {
      cloudFoldersDisabled = true;
      return;
    }
    // Đảm bảo thư mục mới tồn tại trên cloud ngay cả khi thư mục cũ chỉ sinh từ decks.category
    await createCloudFolder(userId, newName);
  } catch {
    // ignore
  }
}

export async function deleteCloudFolder(userId, name) {
  if (!isSupabaseConfigured || !supabase || !userId || cloudFoldersDisabled) {
    return;
  }
  try {
    await supabase
      .from('folders')
      .delete()
      .eq('user_id', userId)
      .eq('name', name);
  } catch {
    // ignore
  }
}
