import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  Settings,
  Shuffle,
  Volume2,
  X,
} from 'lucide-react';
import FlashcardCard from './FlashcardCard';
import { speakEnglish } from '../../utils/speech';
import { loadSettings, saveSettings } from '../../utils/storage';
import {
  clearCloudProgress,
  clearLocalProgress,
  loadCloudProgress,
  loadLocalProgress,
  saveCloudProgress,
  saveLocalProgress,
} from '../../utils/studyProgress';

function shuffleIds(ids) {
  const copy = [...ids];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function validateFlashcardProgress(saved, cards) {
  if (!saved || !Array.isArray(saved.queueIds) || saved.queueIds.length === 0) {
    return null;
  }
  const validIds = new Set(cards.map((c) => c.id));
  const cleanIds = saved.queueIds.filter((id) => validIds.has(id));
  if (cleanIds.length === 0) return null;

  const safeIndex = Math.max(
    0,
    Math.min(saved.currentIndex || 0, cleanIds.length - 1)
  );
  return {
    onlyUnmastered: Boolean(saved.onlyUnmastered),
    queueIds: cleanIds,
    currentIndex: safeIndex,
    updatedAt: saved.updatedAt || 0,
  };
}

export default function FlashcardMode({
  userId,
  deck,
  studyScope = null,
  onExit,
  onUpdateCardStatus,
  onReviewCard,
}) {
  const initialSaved = useMemo(
    () =>
      studyScope
        ? null
        : validateFlashcardProgress(
            loadLocalProgress(userId, deck.id, 'flashcard'),
            deck.cards
          ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  const initialScopedIds = useMemo(() => {
    if (studyScope?.cardIds && studyScope.cardIds.length > 0) {
      const idSet = new Set(studyScope.cardIds);
      const matched = deck.cards.filter((c) => idSet.has(c.id)).map((c) => c.id);
      if (matched.length > 0) return matched;
    }
    return deck.cards.map((c) => c.id);
  }, [deck.cards, studyScope]);

  const [onlyUnmastered, setOnlyUnmastered] = useState(
    () =>
      initialSaved?.onlyUnmastered ||
      studyScope?.scope === 'unmastered' ||
      false
  );
  const [queueIds, setQueueIds] = useState(
    () => initialSaved?.queueIds || initialScopedIds
  );
  const [currentIndex, setCurrentIndex] = useState(
    () => initialSaved?.currentIndex || 0
  );
  const [isFlipped, setIsFlipped] = useState(false);
  const [hasFlippedCurrent, setHasFlippedCurrent] = useState(false);
  const [flipNotice, setFlipNotice] = useState('');
  const [isFinished, setIsFinished] = useState(false);
  const [autoAudio, setAutoAudio] = useState(
    () => loadSettings().flashcardAutoAudio
  );
  const [showSettings, setShowSettings] = useState(false);

  const hasInteractedRef = useRef(false);
  const localUpdatedAtRef = useRef(initialSaved?.updatedAt || 0);

  const cardsById = useMemo(() => {
    const map = new Map();
    deck.cards.forEach((c) => map.set(c.id, c));
    return map;
  }, [deck.cards]);

  const queueCards = useMemo(
    () => queueIds.map((id) => cardsById.get(id)).filter(Boolean),
    [queueIds, cardsById]
  );

  const currentCard = queueCards[currentIndex] || null;

  const masteredCount = deck.cards.filter((c) => c.status === 'mastered').length;
  const learningCount = deck.cards.filter((c) => c.status === 'learning').length;

  const startSession = useCallback(
    (filterUnmastered, shouldShuffle = false) => {
      hasInteractedRef.current = true;
      const targetCards = filterUnmastered
        ? deck.cards.filter((c) => c.status !== 'mastered')
        : deck.cards;
      const ids = targetCards.map((c) => c.id);
      setOnlyUnmastered(filterUnmastered);
      setQueueIds(shouldShuffle ? shuffleIds(ids) : ids);
      setCurrentIndex(0);
      setIsFlipped(false);
      setHasFlippedCurrent(false);
      setFlipNotice('');
      setIsFinished(false);
    },
    [deck.cards]
  );

  const handleToggleFlip = useCallback(() => {
    if (isFinished || !currentCard) return;
    setIsFlipped((prev) => {
      const next = !prev;
      if (next) {
        setHasFlippedCurrent(true);
        setFlipNotice('');
      }
      return next;
    });
  }, [isFinished, currentCard]);

  const handlePrev = useCallback(() => {
    if (isFinished || currentIndex <= 0) return;
    hasInteractedRef.current = true;
    setCurrentIndex((prev) => prev - 1);
    setIsFlipped(false);
    setHasFlippedCurrent(false);
    setFlipNotice('');
  }, [isFinished, currentIndex]);

  const handleNext = useCallback(() => {
    if (isFinished || queueCards.length === 0) return;
    if (!hasFlippedCurrent) {
      setFlipNotice('Lật sang mặt định nghĩa trước khi chuyển thẻ mới.');
      return;
    }
    hasInteractedRef.current = true;
    if (currentIndex < queueCards.length - 1) {
      setCurrentIndex((prev) => prev + 1);
      setIsFlipped(false);
      setHasFlippedCurrent(false);
      setFlipNotice('');
    } else {
      setIsFinished(true);
    }
  }, [isFinished, currentIndex, queueCards.length, hasFlippedCurrent]);

  const handleMarkStatus = useCallback(
    (status) => {
      if (!currentCard) return;
      if (!hasFlippedCurrent) {
        setFlipNotice('Lật sang mặt định nghĩa trước khi đánh dấu và chuyển thẻ.');
        return;
      }
      hasInteractedRef.current = true;
      if (onReviewCard) {
        onReviewCard(
          deck.id,
          currentCard.id,
          status === 'mastered' ? 'good' : 'again'
        );
      } else {
        onUpdateCardStatus(deck.id, currentCard.id, status);
      }
      if (currentIndex < queueCards.length - 1) {
        setCurrentIndex((prev) => prev + 1);
        setIsFlipped(false);
        setHasFlippedCurrent(false);
        setFlipNotice('');
      } else {
        setIsFinished(true);
      }
    },
    [
      currentCard,
      currentIndex,
      deck.id,
      hasFlippedCurrent,
      onReviewCard,
      onUpdateCardStatus,
      queueCards.length,
    ]
  );

  const handleShuffle = () => {
    if (queueIds.length <= 1) return;
    hasInteractedRef.current = true;
    setQueueIds((prev) => shuffleIds(prev));
    setCurrentIndex(0);
    setIsFlipped(false);
    setHasFlippedCurrent(false);
    setFlipNotice('');
    setIsFinished(false);
  };

  // Đồng bộ tiến trình mới hơn từ Supabase nếu có
  useEffect(() => {
    if (studyScope) return undefined;
    let cancelled = false;
    loadCloudProgress(userId, deck.id, 'flashcard').then((cloud) => {
      if (cancelled || hasInteractedRef.current) return;
      const valid = validateFlashcardProgress(cloud, deck.cards);
      if (valid && valid.updatedAt > localUpdatedAtRef.current) {
        localUpdatedAtRef.current = valid.updatedAt;
        setOnlyUnmastered(valid.onlyUnmastered);
        setQueueIds(valid.queueIds);
        setCurrentIndex(valid.currentIndex);
        saveLocalProgress(userId, deck.id, 'flashcard', valid);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [userId, deck.id, deck.cards]);

  // Tự lưu vị trí thẻ đang học (xóa khi hoàn thành lượt)
  useEffect(() => {
    if (isFinished || queueIds.length === 0) {
      clearLocalProgress(userId, deck.id, 'flashcard');
      clearCloudProgress(userId, deck.id, 'flashcard');
      return;
    }

    if (!hasInteractedRef.current && !initialSaved) return;

    const payload = {
      onlyUnmastered,
      queueIds,
      currentIndex,
      updatedAt: Date.now(),
    };
    localUpdatedAtRef.current = payload.updatedAt;
    saveLocalProgress(userId, deck.id, 'flashcard', payload);
    saveCloudProgress(userId, deck.id, 'flashcard', payload);
  }, [
    userId,
    deck.id,
    onlyUnmastered,
    queueIds,
    currentIndex,
    isFinished,
    initialSaved,
  ]);

  const handleToggleAutoAudio = () => {
    setAutoAudio((prev) => {
      const next = !prev;
      saveSettings({ flashcardAutoAudio: next });
      if (!next && typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
      return next;
    });
  };

  useEffect(() => {
    if (!autoAudio || isFinished || isFlipped || !currentCard?.term) return;
    speakEnglish(currentCard.term);
  }, [autoAudio, isFinished, isFlipped, currentCard?.id, currentCard?.term]);

  useEffect(() => {
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (e) => {
      const tag = e.target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;

      if (e.code === 'Space') {
        e.preventDefault();
        handleToggleFlip();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        handleNext();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        handlePrev();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleToggleFlip, handleNext, handlePrev]);

  const progressPercent =
    queueCards.length > 0
      ? Math.round(
          ((isFinished ? queueCards.length : currentIndex + 1) /
            queueCards.length) *
            100
        )
      : 0;

  return (
    <main className="mx-auto max-w-3xl px-5 py-8 sm:px-8 lg:py-10">
      {/* Top Controls */}
      <header className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-ink/15 pb-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onExit}
            className="inline-flex items-center gap-1.5 rounded-md border border-ink/15 bg-surface px-3 py-1.5 text-sm font-medium text-ink transition hover:border-ink/40"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Quay lại</span>
          </button>

          <div>
            <p className="text-xs text-muted">Thẻ ghi nhớ</p>
            <h1 className="font-serif text-lg font-semibold text-ink">
              {deck.title}
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => startSession(!onlyUnmastered, false)}
            className={`rounded-md border px-3 py-1.5 text-xs font-medium transition ${
              onlyUnmastered
                ? 'border-ink bg-ink text-surface'
                : 'border-ink/15 bg-surface text-muted hover:text-ink'
            }`}
          >
            Chỉ thẻ chưa thuộc
          </button>

          <button
            type="button"
            onClick={handleShuffle}
            className="inline-flex items-center gap-1.5 rounded-md border border-ink/15 bg-surface px-3 py-1.5 text-xs font-medium text-ink transition hover:border-ink/40"
            title="Trộn thứ tự thẻ"
          >
            <Shuffle className="h-3.5 w-3.5" />
            <span>Trộn thẻ</span>
          </button>

          <div className="relative">
            <button
              type="button"
              onClick={() => setShowSettings((prev) => !prev)}
              className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-medium transition ${
                showSettings
                  ? 'border-ink bg-ink text-surface'
                  : 'border-ink/15 bg-surface text-ink hover:border-ink/40'
              }`}
              title="Cài đặt thẻ ghi nhớ"
              aria-label="Cài đặt"
            >
              <Settings className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Cài đặt</span>
            </button>

            {showSettings && (
              <>
                <div
                  className="fixed inset-0 z-30 bg-ink/25 sm:hidden"
                  onClick={() => setShowSettings(false)}
                />
                <div className="fixed inset-x-4 top-20 z-40 rounded-md border border-ink/20 bg-surface p-4 sm:absolute sm:inset-x-auto sm:right-0 sm:top-auto sm:z-20 sm:mt-2 sm:w-72">
                  <div className="mb-3 flex items-center justify-between border-b border-ink/10 pb-2">
                    <span className="text-xs font-semibold uppercase tracking-wider text-muted">
                      Cài đặt thẻ ghi nhớ
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowSettings(false)}
                      className="rounded-sm p-0.5 text-muted hover:text-ink"
                      aria-label="Đóng cài đặt"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <label className="flex cursor-pointer items-center justify-between gap-3">
                    <span className="flex items-start gap-2">
                      <Volume2 className="mt-0.5 h-4 w-4 shrink-0 text-terracotta" />
                      <span>
                        <span className="block text-sm font-medium text-ink">
                          Tự động phát âm
                        </span>
                        <span className="block text-xs text-muted">
                          Tự đọc từ khi hiện mặt tiếng Anh
                        </span>
                      </span>
                    </span>

                    <button
                      type="button"
                      role="switch"
                      aria-checked={autoAudio}
                      onClick={handleToggleAutoAudio}
                      className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-sm border transition ${
                        autoAudio
                          ? 'border-sage bg-sage'
                          : 'border-ink/25 bg-paper'
                      }`}
                    >
                      <span
                        className={`inline-block h-3.5 w-3.5 rounded-sm transition-transform ${
                          autoAudio
                            ? 'translate-x-4 bg-surface'
                            : 'translate-x-0.5 bg-muted'
                        }`}
                      />
                    </button>
                  </label>
                </div>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Progress Bar */}
      <div className="mb-6">
        <div className="mb-2 flex items-center justify-between text-xs text-muted">
          <span>
            {queueCards.length > 0
              ? isFinished
                ? `Hoàn thành ${queueCards.length}/${queueCards.length} thẻ`
                : `Thẻ ${currentIndex + 1} / ${queueCards.length}`
              : 'Không có thẻ nào'}
          </span>
          <span>
            Đã thuộc {masteredCount} • Cần học lại {learningCount}
          </span>
        </div>
        <div className="h-1 w-full bg-ink/10">
          <div
            className="h-full bg-sage transition-all duration-300"
            style={{ width: `${progressPercent}%` }}
          />
        </div>
      </div>

      {/* Main Content */}
      {queueCards.length === 0 ? (
        <section className="rounded-md border border-ink/15 bg-surface p-10 text-center">
          <h2 className="font-serif text-2xl font-semibold text-ink">
            {onlyUnmastered
              ? 'Bạn đã thuộc hết các từ trong bộ này'
              : 'Bộ thẻ chưa có từ vựng nào'}
          </h2>
          <p className="mt-2 text-sm text-muted">
            {onlyUnmastered
              ? 'Có thể chuyển sang ôn lại toàn bộ bộ thẻ để nhớ chắc hơn.'
              : 'Quay lại bộ thẻ để thêm từ mới.'}
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
            {onlyUnmastered && (
              <button
                type="button"
                onClick={() => startSession(false, false)}
                className="rounded-md bg-ink px-4 py-2 text-sm font-medium text-surface hover:bg-ink/90"
              >
                Ôn lại tất cả ({deck.cards.length} từ)
              </button>
            )}
            <button
              type="button"
              onClick={onExit}
              className="rounded-md border border-ink/15 bg-paper px-4 py-2 text-sm font-medium text-ink hover:border-ink/40"
            >
              Về chi tiết bộ thẻ
            </button>
          </div>
        </section>
      ) : isFinished ? (
        <section className="rounded-md border border-ink/15 bg-surface p-8 text-center sm:p-10">
          <p className="text-xs font-medium uppercase tracking-wider text-sage">
            Hoàn thành lượt ôn
          </p>
          <h2 className="mt-2 font-serif text-3xl font-semibold text-ink">
            Đã thuộc {masteredCount} / {deck.cards.length} từ
          </h2>
          <p className="mt-2 text-sm text-muted">
            {deck.cards.length - masteredCount > 0
              ? `Còn ${deck.cards.length - masteredCount} từ chưa thuộc cần ôn thêm.`
              : 'Bạn đã đánh dấu thuộc toàn bộ bộ thẻ này.'}
          </p>

          <div className="mt-7 flex flex-wrap items-center justify-center gap-2.5">
            {deck.cards.length - masteredCount > 0 && (
              <button
                type="button"
                onClick={() => startSession(true, true)}
                className="rounded-md bg-terracotta px-4 py-2 text-sm font-medium text-surface hover:bg-terracotta/90"
              >
                Ôn {deck.cards.length - masteredCount} từ chưa thuộc
              </button>
            )}
            <button
              type="button"
              onClick={() => startSession(false, false)}
              className="inline-flex items-center gap-1.5 rounded-md border border-ink/15 bg-paper px-4 py-2 text-sm font-medium text-ink hover:border-ink/40"
            >
              <RotateCcw className="h-4 w-4" />
              <span>Học lại từ đầu</span>
            </button>
            <button
              type="button"
              onClick={onExit}
              className="rounded-md border border-ink/15 bg-surface px-4 py-2 text-sm font-medium text-muted hover:text-ink"
            >
              Về bộ thẻ
            </button>
          </div>
        </section>
      ) : (
        <>
          <FlashcardCard
            card={currentCard}
            isFlipped={isFlipped}
            onFlip={handleToggleFlip}
          />

          {/* Bottom Controls: Mark Status + Prev/Next */}
          {flipNotice && (
            <p className="mt-4 rounded-md border border-terracotta/30 bg-terracotta/10 px-3.5 py-2 text-center text-xs font-medium text-terracotta">
              {flipNotice}
            </p>
          )}

          <div className="mt-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center justify-center gap-2">
              <button
                type="button"
                onClick={handlePrev}
                disabled={currentIndex === 0}
                className="inline-flex items-center gap-1 rounded-md border border-ink/15 bg-surface px-3.5 py-2 text-sm font-medium text-ink transition hover:border-ink/40 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ChevronLeft className="h-4 w-4" />
                <span>Trước</span>
              </button>

              <button
                type="button"
                onClick={handleNext}
                disabled={!hasFlippedCurrent}
                title={
                  hasFlippedCurrent
                    ? 'Sang thẻ tiếp theo'
                    : 'Lật xem nghĩa trước khi chuyển thẻ'
                }
                className="inline-flex items-center gap-1 rounded-md border border-ink/15 bg-surface px-3.5 py-2 text-sm font-medium text-ink transition hover:border-ink/40 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <span>Sau</span>
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>

            <div className="flex items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={() => handleMarkStatus('learning')}
                disabled={!hasFlippedCurrent}
                title={
                  hasFlippedCurrent
                    ? 'Đánh dấu cần học lại'
                    : 'Lật xem nghĩa trước khi đánh dấu'
                }
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-md border border-terracotta/40 bg-terracotta/10 px-4 py-2 text-sm font-medium text-terracotta transition hover:bg-terracotta hover:text-surface disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-terracotta/10 disabled:hover:text-terracotta sm:flex-none"
              >
                <X className="h-4 w-4" />
                <span>Cần học lại</span>
              </button>

              <button
                type="button"
                onClick={() => handleMarkStatus('mastered')}
                disabled={!hasFlippedCurrent}
                title={
                  hasFlippedCurrent
                    ? 'Đánh dấu đã thuộc'
                    : 'Lật xem nghĩa trước khi đánh dấu'
                }
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-md border border-sage/40 bg-sage/10 px-4 py-2 text-sm font-medium text-sage transition hover:bg-sage hover:text-surface disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-sage/10 disabled:hover:text-sage sm:flex-none"
              >
                <Check className="h-4 w-4" />
                <span>Đã thuộc</span>
              </button>
            </div>
          </div>

          {/* Keyboard Hints */}
          <div className="mt-6 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 border-t border-ink/10 pt-4 text-xs text-muted">
            <span>
              <kbd className="rounded-sm border border-ink/15 bg-surface px-1.5 py-0.5 font-sans text-[11px] text-ink">
                Space
              </kbd>{' '}
              Lật thẻ
            </span>
            <span>
              <kbd className="rounded-sm border border-ink/15 bg-surface px-1.5 py-0.5 font-sans text-[11px] text-ink">
                ←
              </kbd>{' '}
              <kbd className="rounded-sm border border-ink/15 bg-surface px-1.5 py-0.5 font-sans text-[11px] text-ink">
                →
              </kbd>{' '}
              Chuyển thẻ
            </span>
          </div>
        </>
      )}
    </main>
  );
}
