import { isSupabaseConfigured, supabase } from '../lib/supabase';

const PROGRESS_PREFIX = 'vocaspark_progress_v1_';

// Cờ nhớ nếu bảng study_progress chưa được tạo trên Supabase để tránh gọi lặp lỗi 404
let cloudProgressDisabled = false;

function getLocalKey(userId, deckId, mode) {
  return `${PROGRESS_PREFIX}${userId || 'anon'}_${deckId}_${mode}`;
}

export function loadLocalProgress(userId, deckId, mode) {
  if (!deckId) return null;
  try {
    const raw = localStorage.getItem(getLocalKey(userId, deckId, mode));
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
}

export function saveLocalProgress(userId, deckId, mode, state) {
  if (!deckId) return;
  try {
    localStorage.setItem(
      getLocalKey(userId, deckId, mode),
      JSON.stringify({ ...state, updatedAt: state.updatedAt || Date.now() })
    );
  } catch {
    // Bỏ qua nếu đầy bộ nhớ trình duyệt
  }
}

export function clearLocalProgress(userId, deckId, mode) {
  if (!deckId) return;
  try {
    localStorage.removeItem(getLocalKey(userId, deckId, mode));
  } catch {
    // ignore
  }
}

export async function loadCloudProgress(userId, deckId, mode) {
  if (!isSupabaseConfigured || !supabase || !userId || !deckId || cloudProgressDisabled) {
    return null;
  }
  try {
    const { data, error } = await supabase
      .from('study_progress')
      .select('state, updated_at')
      .eq('user_id', userId)
      .eq('deck_id', deckId)
      .eq('mode', mode)
      .maybeSingle();

    if (error) {
      if (error.code === '42P01' || error.status === 404 || error.message?.includes('study_progress')) {
        cloudProgressDisabled = true;
      }
      return null;
    }

    if (!data?.state) return null;
    const updatedAt = Date.parse(data.updated_at || 0) || data.state.updatedAt || 0;
    return { ...data.state, updatedAt };
  } catch {
    return null;
  }
}

export async function saveCloudProgress(userId, deckId, mode, state) {
  if (!isSupabaseConfigured || !supabase || !userId || !deckId || cloudProgressDisabled) {
    return;
  }
  try {
    const { error } = await supabase.from('study_progress').upsert(
      {
        user_id: userId,
        deck_id: deckId,
        mode,
        state,
        updated_at: new Date(state.updatedAt || Date.now()).toISOString(),
      },
      { onConflict: 'user_id,deck_id,mode' }
    );
    if (error) {
      if (error.code === '42P01' || error.status === 404 || error.message?.includes('study_progress')) {
        cloudProgressDisabled = true;
      }
    }
  } catch {
    // Bỏ qua lỗi phụ, dữ liệu vẫn đã được lưu ở localStorage
  }
}

export async function clearCloudProgress(userId, deckId, mode) {
  if (!isSupabaseConfigured || !supabase || !userId || !deckId || cloudProgressDisabled) {
    return;
  }
  try {
    await supabase
      .from('study_progress')
      .delete()
      .eq('user_id', userId)
      .eq('deck_id', deckId)
      .eq('mode', mode);
  } catch {
    // ignore
  }
}
