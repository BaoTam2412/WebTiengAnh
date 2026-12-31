const DAY_MS = 24 * 60 * 60 * 1000;
const SRS_CACHE_PREFIX = 'vocaspark_srs_v1_';

// Chu kỳ lặp lại ngắt quãng (ngày): 1 -> 3 -> 7 -> 14 -> 30 -> 60
export const SRS_INTERVALS_DAYS = [1, 3, 7, 14, 30, 60];

export function isCardDue(card, nowMs = Date.now()) {
  if (!card) return false;
  const status = card.status || 'new';
  if (status === 'new' || status === 'learning') return true;
  if (card.nextReviewAt) {
    const dueMs = Date.parse(card.nextReviewAt);
    if (!Number.isNaN(dueMs)) {
      return dueMs <= nowMs;
    }
  }
  // Các từ đã thuộc từ trước khi bật SRS (chưa có nextReviewAt) không bị đẩy ồ ạt sang đến hạn
  return false;
}

export function getDeckDueCounts(cards = [], nowMs = Date.now()) {
  let dueCount = 0;
  let unmasteredCount = 0;
  let overdueMasteredCount = 0;

  cards.forEach((c) => {
    const status = c.status || 'new';
    const isUnmastered = status !== 'mastered';
    if (isUnmastered) unmasteredCount += 1;
    if (isCardDue(c, nowMs)) {
      dueCount += 1;
      if (!isUnmastered) overdueMasteredCount += 1;
    }
  });

  return { dueCount, unmasteredCount, overdueMasteredCount };
}

/**
 * Tính lịch ôn tiếp theo theo kết quả học:
 * - 'good': đúng ngay lần đầu / bấm Đã thuộc -> tăng 1 cấp SRS
 * - 'hard': hoàn thành nhưng từng nhầm trong phiên -> đặt cấp 1 (ôn lại ngày mai)
 * - 'again': sai / bấm Cần học lại -> đặt lại cấp 0 (cần ôn ngay)
 */
export function calculateNextSrs(card, quality = 'good', nowMs = Date.now()) {
  const nowIso = new Date(nowMs).toISOString();
  const currentLevel = Math.max(0, Number(card?.srsLevel) || 0);
  const currentLapses = Math.max(0, Number(card?.lapseCount) || 0);

  if (quality === 'again') {
    return {
      status: 'learning',
      srsLevel: 0,
      nextReviewAt: nowIso,
      lastReviewedAt: nowIso,
      lapseCount: currentLapses + 1,
    };
  }

  if (quality === 'hard') {
    return {
      status: 'mastered',
      srsLevel: 1,
      nextReviewAt: new Date(nowMs + SRS_INTERVALS_DAYS[0] * DAY_MS).toISOString(),
      lastReviewedAt: nowIso,
      lapseCount: currentLapses,
    };
  }

  const nextLevel = Math.min(SRS_INTERVALS_DAYS.length, currentLevel + 1);
  const intervalDays = SRS_INTERVALS_DAYS[nextLevel - 1];
  return {
    status: 'mastered',
    srsLevel: nextLevel,
    nextReviewAt: new Date(nowMs + intervalDays * DAY_MS).toISOString(),
    lastReviewedAt: nowIso,
    lapseCount: currentLapses,
  };
}

export function formatNextReviewLabel(card, nowMs = Date.now()) {
  if (!card) return { label: 'Chưa học', tone: 'muted' };
  const status = card.status || 'new';

  if (status === 'new') {
    return { label: 'Chưa học', tone: 'muted' };
  }

  if (status === 'learning') {
    return { label: 'Cần ôn hôm nay', tone: 'terracotta' };
  }

  if (card.nextReviewAt) {
    const dueMs = Date.parse(card.nextReviewAt);
    if (!Number.isNaN(dueMs)) {
      const diffMs = dueMs - nowMs;
      if (diffMs <= 0) {
        return { label: 'Đến hạn ôn', tone: 'terracotta' };
      }
      const days = Math.ceil(diffMs / DAY_MS);
      if (days <= 1) {
        return { label: 'Ôn ngày mai', tone: 'sage' };
      }
      return { label: `Ôn sau ${days} ngày`, tone: 'sage' };
    }
  }

  return { label: 'Đã thuộc', tone: 'sage' };
}

export function loadLocalSrsMap(userId) {
  try {
    const raw = localStorage.getItem(`${SRS_CACHE_PREFIX}${userId || 'anon'}`);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function saveLocalCardSrs(userId, cardId, srsData) {
  if (!cardId) return;
  try {
    const map = loadLocalSrsMap(userId);
    map[cardId] = {
      srsLevel: srsData.srsLevel ?? 0,
      nextReviewAt: srsData.nextReviewAt || null,
      lastReviewedAt: srsData.lastReviewedAt || null,
      lapseCount: srsData.lapseCount ?? 0,
    };
    localStorage.setItem(
      `${SRS_CACHE_PREFIX}${userId || 'anon'}`,
      JSON.stringify(map)
    );
  } catch {
    // ignore storage errors
  }
}
