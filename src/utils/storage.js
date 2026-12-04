import { SAMPLE_DECKS } from '../data/sampleDecks';

const STORAGE_KEY = 'vocaspark_study_sets_v1';

export function loadDecks() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(SAMPLE_DECKS));
      return SAMPLE_DECKS;
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(SAMPLE_DECKS));
      return SAMPLE_DECKS;
    }
    return parsed;
  } catch (error) {
    console.error('Không thể đọc dữ liệu từ localStorage:', error);
    return SAMPLE_DECKS;
  }
}

export function saveDecks(decks) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(decks));
  } catch (error) {
    console.error('Không thể lưu dữ liệu vào localStorage:', error);
  }
}

export function resetToSampleDecks() {
  saveDecks(SAMPLE_DECKS);
  return SAMPLE_DECKS;
}

export function createId(prefix = 'id') {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}
