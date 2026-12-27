import { SAMPLE_DECKS } from '../data/sampleDecks';

const STORAGE_KEY = 'vocaspark_study_sets_v1';
const SETTINGS_KEY = 'vocaspark_settings_v1';
const MIGRATED_PREFIX = 'vocaspark_migrated_v1_';

const DEFAULT_SETTINGS = {
  flashcardAutoAudio: true,
  learnAutoAudio: true,
  learnAutoAdvance: true,
  homeSortBy: 'recent',
};

export function loadSettings() {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(nextSettings) {
  try {
    const merged = { ...loadSettings(), ...nextSettings };
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(merged));
    return merged;
  } catch {
    return nextSettings;
  }
}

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

export function getLegacyLocalDecks() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((d) => d && d.title) : [];
  } catch {
    return [];
  }
}

export function isLocalDecksMigrated(userId) {
  if (!userId) return true;
  try {
    return localStorage.getItem(`${MIGRATED_PREFIX}${userId}`) === '1';
  } catch {
    return false;
  }
}

export function markLocalDecksMigrated(userId) {
  if (!userId) return;
  try {
    localStorage.setItem(`${MIGRATED_PREFIX}${userId}`, '1');
  } catch {
    // ignore storage errors
  }
}
