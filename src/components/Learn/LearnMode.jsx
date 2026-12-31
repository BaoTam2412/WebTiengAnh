import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  FastForward,
  HelpCircle,
  RotateCcw,
  Settings,
  Volume2,
  X,
} from 'lucide-react';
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

function shuffleArray(list) {
  const arr = [...list];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function normalizeAnswer(str) {
  return (str || '')
    .replace(/\([^)]*\)/g, '')
    .replace(/[’']/g, "'")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
}

function buildHintText(term) {
  const clean = (term || '').replace(/\([^)]*\)/g, '').trim();
  if (!clean) return '';
  return clean
    .split(' ')
    .map((word) => {
      if (word.length <= 1) return word;
      return `${word[0]}${'_'.repeat(Math.max(1, word.length - 1))}`;
    })
    .join('  ');
}

function buildQueue(cards, mode, totalDeckCount = cards.length) {
  if (!cards.length) return [];
  const shuffled = shuffleArray(cards);
  const canDoMcq = totalDeckCount >= 2;

  if (mode === 'mcq' && canDoMcq) {
    return shuffled.map((c) => ({ cardId: c.id, type: 'mcq' }));
  }
  if (mode === 'written' || !canDoMcq) {
    return shuffled.map((c) => ({ cardId: c.id, type: 'written' }));
  }

  // Mixed: mỗi từ làm trắc nghiệm trước, sau đó điền từ
  const mcqRound = shuffled.map((c) => ({ cardId: c.id, type: 'mcq' }));
  const writtenRound = shuffleArray(cards).map((c) => ({
    cardId: c.id,
    type: 'written',
  }));
  return [...mcqRound, ...writtenRound];
}

function validateLearnProgress(saved, cards) {
  if (!saved || !Array.isArray(saved.queue) || saved.queue.length === 0) {
    return null;
  }
  const validIds = new Set(cards.map((c) => c.id));
  const cleanQueue = saved.queue.filter(
    (item) => item && validIds.has(item.cardId) && (item.type === 'mcq' || item.type === 'written')
  );
  if (cleanQueue.length === 0) return null;

  const totalSteps = Math.max(saved.totalSteps || 0, cleanQueue.length);
  const completedSteps = Math.min(saved.completedSteps || 0, totalSteps);

  return {
    questionMode: saved.questionMode || 'mixed',
    queue: cleanQueue,
    sessionCardCount: saved.sessionCardCount || cards.length,
    totalSteps,
    completedSteps,
    firstTryCorrect: saved.firstTryCorrect || 0,
    attemptedKeys: Array.isArray(saved.attemptedKeys) ? saved.attemptedKeys : [],
    missedCardIds: Array.isArray(saved.missedCardIds)
      ? saved.missedCardIds.filter((id) => validIds.has(id))
      : [],
    updatedAt: saved.updatedAt || 0,
  };
}

export default function LearnMode({
  userId,
  deck,
  studyScope = null,
  onExit,
  onUpdateCardStatus,
  onReviewCard,
}) {
  const scopedCards = useMemo(() => {
    if (studyScope?.cardIds && studyScope.cardIds.length > 0) {
      const idSet = new Set(studyScope.cardIds);
      const matched = deck.cards.filter((c) => idSet.has(c.id));
      if (matched.length > 0) return matched;
    }
    return deck.cards;
  }, [deck.cards, studyScope]);

  const scopeBadgeLabel = useMemo(() => {
    if (!studyScope) return null;
    if (studyScope.scope === 'due') return `Cần ôn hôm nay (${scopedCards.length} từ)`;
    if (studyScope.scope === 'unmastered') return `Từ chưa thuộc (${scopedCards.length} từ)`;
    if (studyScope.scope === 'custom') return `Từ đã chọn (${scopedCards.length} từ)`;
    return `Toàn bộ (${scopedCards.length} từ)`;
  }, [studyScope, scopedCards.length]);

  const initialSaved = useMemo(
    () =>
      studyScope
        ? null
        : validateLearnProgress(
            loadLocalProgress(userId, deck.id, 'learn'),
            deck.cards
          ),
    // Chỉ đọc 1 lần lúc mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  const initialQueue = useMemo(
    () =>
      initialSaved
        ? initialSaved.queue
        : buildQueue(scopedCards, 'mixed', deck.cards.length),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  const [questionMode, setQuestionMode] = useState(
    () => initialSaved?.questionMode || 'mixed'
  ); // 'mixed' | 'mcq' | 'written'
  const [autoAudio, setAutoAudio] = useState(
    () => loadSettings().learnAutoAudio
  );
  const [autoAdvance, setAutoAdvance] = useState(
    () => loadSettings().learnAutoAdvance
  );
  const [showSettings, setShowSettings] = useState(false);

  const [queue, setQueue] = useState(initialQueue);
  const [sessionCardCount, setSessionCardCount] = useState(
    () => initialSaved?.sessionCardCount || scopedCards.length
  );
  const [totalSteps, setTotalSteps] = useState(
    () => initialSaved?.totalSteps || initialQueue.length
  );
  const [completedSteps, setCompletedSteps] = useState(
    () => initialSaved?.completedSteps || 0
  );
  const [firstTryCorrect, setFirstTryCorrect] = useState(
    () => initialSaved?.firstTryCorrect || 0
  );
  const [attemptedKeys, setAttemptedKeys] = useState(
    () => new Set(initialSaved?.attemptedKeys || [])
  );
  const [missedCardIds, setMissedCardIds] = useState(
    () => new Set(initialSaved?.missedCardIds || [])
  );

  // Current question state
  const [selectedOptionId, setSelectedOptionId] = useState(null);
  const [typedAnswer, setTypedAnswer] = useState('');
  const [showHint, setShowHint] = useState(false);
  const [feedback, setFeedback] = useState(null); // { isCorrect, userAnswer, gaveUp, overridden }
  const [cardAnimKey, setCardAnimKey] = useState(0);
  const [isExiting, setIsExiting] = useState(false);
  const [autoAdvanceSec, setAutoAdvanceSec] = useState(0);

  const inputRef = useRef(null);
  const hasInteractedRef = useRef(false);
  const localUpdatedAtRef = useRef(initialSaved?.updatedAt || 0);
  const deckCardsRef = useRef(deck.cards);
  deckCardsRef.current = deck.cards;
  const isExitingRef = useRef(false);
  const exitTimerRef = useRef(null);
  const autoTimerRef = useRef(null);
  const countdownIntervalRef = useRef(null);

  const clearTransitionTimers = useCallback(() => {
    window.clearTimeout(exitTimerRef.current);
    window.clearTimeout(autoTimerRef.current);
    window.clearInterval(countdownIntervalRef.current);
    exitTimerRef.current = null;
    autoTimerRef.current = null;
    countdownIntervalRef.current = null;
  }, []);

  const cardsById = useMemo(() => {
    const map = new Map();
    deck.cards.forEach((c) => map.set(c.id, c));
    return map;
  }, [deck.cards]);

  const currentItem = queue[0] || null;
  const currentCard = currentItem ? cardsById.get(currentItem.cardId) : null;
  const isFinished = queue.length === 0;

  // Giữ cố định 4 đáp án cho từng câu hỏi (chỉ sinh lại khi sang câu mới, không xáo trộn lại khi cập nhật trạng thái từ)
  const mcqOptions = useMemo(() => {
    if (!currentItem || currentItem.type !== 'mcq') return [];
    const cardsSnapshot = deckCardsRef.current;
    const target = cardsSnapshot.find((c) => c.id === currentItem.cardId);
    if (!target) return [];
    const others = shuffleArray(
      cardsSnapshot.filter((c) => c.id !== target.id)
    ).slice(0, 3);
    return shuffleArray([target, ...others]);
  }, [currentItem]);

  // Tải tiến trình mới hơn từ Supabase nếu người dùng học dở ở trình duyệt/thiết bị khác
  useEffect(() => {
    if (studyScope) return undefined;
    let cancelled = false;
    loadCloudProgress(userId, deck.id, 'learn').then((cloud) => {
      if (cancelled || hasInteractedRef.current) return;
      const valid = validateLearnProgress(cloud, deck.cards);
      if (valid && valid.updatedAt > localUpdatedAtRef.current) {
        localUpdatedAtRef.current = valid.updatedAt;
        setQuestionMode(valid.questionMode);
        setQueue(valid.queue);
        setSessionCardCount(valid.sessionCardCount);
        setTotalSteps(valid.totalSteps);
        setCompletedSteps(valid.completedSteps);
        setFirstTryCorrect(valid.firstTryCorrect);
        setAttemptedKeys(new Set(valid.attemptedKeys));
        setMissedCardIds(new Set(valid.missedCardIds));
        saveLocalProgress(userId, deck.id, 'learn', valid);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [userId, deck.id, deck.cards]);

  // Tự động lưu tiến trình mỗi khi người dùng tiến thêm bước (hoặc xóa khi hoàn thành)
  useEffect(() => {
    if (queue.length === 0) {
      clearLocalProgress(userId, deck.id, 'learn');
      clearCloudProgress(userId, deck.id, 'learn');
      return;
    }

    if (!hasInteractedRef.current && !initialSaved) return;

    const payload = {
      questionMode,
      queue,
      sessionCardCount,
      totalSteps,
      completedSteps,
      firstTryCorrect,
      attemptedKeys: Array.from(attemptedKeys),
      missedCardIds: Array.from(missedCardIds),
      updatedAt: Date.now(),
    };
    localUpdatedAtRef.current = payload.updatedAt;
    saveLocalProgress(userId, deck.id, 'learn', payload);
    saveCloudProgress(userId, deck.id, 'learn', payload);
  }, [
    userId,
    deck.id,
    questionMode,
    queue,
    sessionCardCount,
    totalSteps,
    completedSteps,
    firstTryCorrect,
    attemptedKeys,
    missedCardIds,
    initialSaved,
  ]);

  // Cancel speech and timers on unmount
  useEffect(() => {
    return () => {
      clearTransitionTimers();
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, [clearTransitionTimers]);

  // Auto-focus written input when moving to a new written question
  useEffect(() => {
    if (currentItem?.type === 'written' && !feedback) {
      inputRef.current?.focus();
    }
  }, [currentItem, feedback]);

  const restartSession = useCallback(
    (nextMode = questionMode, targetCards = scopedCards) => {
      clearTransitionTimers();
      isExitingRef.current = false;
      setIsExiting(false);
      setAutoAdvanceSec(0);
      hasInteractedRef.current = true;
      const nextQueue = buildQueue(targetCards, nextMode, deck.cards.length);
      setQuestionMode(nextMode);
      setSessionCardCount(targetCards.length);
      setQueue(nextQueue);
      setTotalSteps(nextQueue.length);
      setCompletedSteps(0);
      setFirstTryCorrect(0);
      setAttemptedKeys(new Set());
      setMissedCardIds(new Set());
      setSelectedOptionId(null);
      setTypedAnswer('');
      setShowHint(false);
      setFeedback(null);
      setCardAnimKey((k) => k + 1);
    },
    [clearTransitionTimers, deck.cards.length, questionMode, scopedCards]
  );

  const handleToggleAutoAudio = () => {
    setAutoAudio((prev) => {
      const next = !prev;
      saveSettings({ learnAutoAudio: next });
      return next;
    });
  };

  const handleToggleAutoAdvance = () => {
    setAutoAdvance((prev) => {
      const next = !prev;
      saveSettings({ learnAutoAdvance: next });
      if (!next) {
        window.clearTimeout(autoTimerRef.current);
        window.clearInterval(countdownIntervalRef.current);
        autoTimerRef.current = null;
        countdownIntervalRef.current = null;
        setAutoAdvanceSec(0);
      }
      return next;
    });
  };

  const recordOutcome = useCallback(
    (isCorrect, userAnswer = '', gaveUp = false) => {
      if (!currentItem || !currentCard || feedback) return;
      hasInteractedRef.current = true;

      const stepKey = `${currentItem.cardId}:${currentItem.type}`;
      if (!attemptedKeys.has(stepKey)) {
        setAttemptedKeys((prev) => new Set(prev).add(stepKey));
        if (isCorrect) {
          setFirstTryCorrect((prev) => prev + 1);
        }
      }

      if (!isCorrect) {
        setMissedCardIds((prev) => new Set(prev).add(currentCard.id));
        if (onReviewCard) {
          onReviewCard(deck.id, currentCard.id, 'again');
        } else {
          onUpdateCardStatus(deck.id, currentCard.id, 'learning');
        }
      }

      setFeedback({ isCorrect, userAnswer, gaveUp });

      if (autoAudio) {
        speakEnglish(currentCard.term);
      }
    },
    [
      attemptedKeys,
      autoAudio,
      currentCard,
      currentItem,
      deck.id,
      feedback,
      onReviewCard,
      onUpdateCardStatus,
    ]
  );

  const handleSelectMcq = useCallback(
    (optionCard) => {
      if (!currentCard || feedback) return;
      setSelectedOptionId(optionCard.id);
      recordOutcome(optionCard.id === currentCard.id, optionCard.term, false);
    },
    [currentCard, feedback, recordOutcome]
  );

  const handleSubmitWritten = (e) => {
    e.preventDefault();
    if (!currentCard || feedback) return;
    if (!typedAnswer.trim()) return;
    const isCorrect =
      normalizeAnswer(typedAnswer) === normalizeAnswer(currentCard.term);
    recordOutcome(isCorrect, typedAnswer.trim(), false);
  };

  const handleDontKnow = () => {
    if (!currentCard || feedback) return;
    recordOutcome(false, '', true);
  };

  const handleOverrideCorrect = () => {
    if (!feedback || feedback.isCorrect) return;
    setFeedback((prev) =>
      prev ? { ...prev, isCorrect: true, overridden: true } : prev
    );
  };

  const handleContinue = useCallback(() => {
    if (!currentItem || !currentCard || !feedback || isExitingRef.current) return;

    clearTransitionTimers();
    setAutoAdvanceSec(0);
    isExitingRef.current = true;
    setIsExiting(true);

    exitTimerRef.current = window.setTimeout(() => {
      const rest = queue.slice(1);
      if (feedback.isCorrect) {
        setCompletedSteps((prev) => prev + 1);
        const hasMoreStepsForCard = rest.some(
          (item) => item.cardId === currentCard.id
        );
        if (!hasMoreStepsForCard) {
          if (onReviewCard) {
            const quality = missedCardIds.has(currentCard.id) ? 'hard' : 'good';
            onReviewCard(deck.id, currentCard.id, quality);
          } else {
            onUpdateCardStatus(deck.id, currentCard.id, 'mastered');
          }
        }
        setQueue(rest);
      } else {
        // Đẩy lại câu sai sau 2 câu (hoặc cuối hàng đợi) để ôn lặp
        const insertAt = Math.min(2, rest.length);
        const nextQueue = [
          ...rest.slice(0, insertAt),
          currentItem,
          ...rest.slice(insertAt),
        ];
        setQueue(nextQueue);
      }

      setSelectedOptionId(null);
      setTypedAnswer('');
      setShowHint(false);
      setFeedback(null);
      setCardAnimKey((k) => k + 1);
      isExitingRef.current = false;
      setIsExiting(false);
    }, 200);
  }, [
    clearTransitionTimers,
    currentCard,
    currentItem,
    deck.id,
    feedback,
    missedCardIds,
    onReviewCard,
    onUpdateCardStatus,
    queue,
  ]);

  // Tự động chuyển sang câu mới sau 3 giây khi trả lời đúng (nếu bật tùy chọn autoAdvance)
  useEffect(() => {
    if (
      !autoAdvance ||
      !feedback ||
      !feedback.isCorrect ||
      feedback.overridden ||
      isFinished
    ) {
      setAutoAdvanceSec(0);
      return undefined;
    }

    setAutoAdvanceSec(3);
    countdownIntervalRef.current = window.setInterval(() => {
      setAutoAdvanceSec((prev) => (prev > 1 ? prev - 1 : 1));
    }, 1000);

    autoTimerRef.current = window.setTimeout(() => {
      handleContinue();
    }, 3000);

    return () => {
      window.clearTimeout(autoTimerRef.current);
      window.clearInterval(countdownIntervalRef.current);
      autoTimerRef.current = null;
      countdownIntervalRef.current = null;
    };
  }, [autoAdvance, feedback, isFinished, handleContinue]);

  // Keyboard shortcuts: 1-4 for MCQ, Enter for Continue after feedback
  useEffect(() => {
    const onKeyDown = (e) => {
      if (isFinished) return;

      if (feedback) {
        if (e.key === 'Enter') {
          e.preventDefault();
          handleContinue();
        }
        return;
      }

      if (currentItem?.type === 'mcq') {
        const idx = Number(e.key) - 1;
        if (idx >= 0 && idx < mcqOptions.length) {
          e.preventDefault();
          handleSelectMcq(mcqOptions[idx]);
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [currentItem, feedback, handleContinue, handleSelectMcq, isFinished, mcqOptions]);

  // Segmented progress bar (up to 5 segments like screenshot 4)
  const segmentCount = Math.min(5, Math.max(1, Math.ceil(totalSteps / 3)));
  const stepsPerSegment = totalSteps / segmentCount;

  const missedCardsList = useMemo(
    () => Array.from(missedCardIds).map((id) => cardsById.get(id)).filter(Boolean),
    [missedCardIds, cardsById]
  );

  return (
    <main className="mx-auto max-w-3xl px-5 py-8 sm:px-8 lg:py-10">
      {/* Top Bar */}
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
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-xs text-muted">Chế độ Học</p>
              {scopeBadgeLabel && (
                <span className="rounded-sm border border-ink/15 bg-surface px-1.5 py-0.5 text-[11px] font-medium text-muted">
                  {scopeBadgeLabel}
                </span>
              )}
            </div>
            <h1 className="font-serif text-lg font-semibold text-ink">
              {deck.title}
            </h1>
          </div>
        </div>

        <div className="relative">
          <button
            type="button"
            onClick={() => setShowSettings((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium transition ${showSettings
              ? 'border-ink bg-ink text-surface'
              : 'border-ink/15 bg-surface text-ink hover:border-ink/40'
              }`}
          >
            <Settings className="h-3.5 w-3.5" />
            <span>Cài đặt</span>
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
                    Tùy chọn học
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowSettings(false)}
                    className="rounded-sm p-0.5 text-muted hover:text-ink"
                    aria-label="Đóng"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>

                <div className="mb-4">
                  <p className="mb-1.5 text-xs font-medium text-ink">
                    Dạng câu hỏi
                  </p>
                  <div className="grid grid-cols-3 gap-1.5">
                    {[
                      { id: 'mixed', label: 'Kết hợp' },
                      { id: 'mcq', label: 'Trắc nghiệm' },
                      { id: 'written', label: 'Điền từ' },
                    ].map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          restartSession(opt.id);
                          setShowSettings(false);
                        }}
                        className={`rounded-md border px-2 py-1.5 text-xs font-medium transition ${questionMode === opt.id
                          ? 'border-ink bg-ink text-surface'
                          : 'border-ink/15 bg-paper text-muted hover:text-ink'
                          }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <label className="flex cursor-pointer items-center justify-between gap-3 border-t border-ink/10 pt-3">
                  <span className="flex items-start gap-2">
                    <Volume2 className="mt-0.5 h-4 w-4 shrink-0 text-terracotta" />
                    <span>
                      <span className="block text-sm font-medium text-ink">
                        Phát âm sau khi trả lời
                      </span>
                      <span className="block text-xs text-muted">
                        Đọc từ tiếng Anh khi chọn xong
                      </span>
                    </span>
                  </span>

                  <button
                    type="button"
                    role="switch"
                    aria-checked={autoAudio}
                    onClick={handleToggleAutoAudio}
                    className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-sm border transition ${autoAudio
                      ? 'border-sage bg-sage'
                      : 'border-ink/25 bg-paper'
                      }`}
                  >
                    <span
                      className={`inline-block h-3.5 w-3.5 rounded-sm transition-transform ${autoAudio
                        ? 'translate-x-4 bg-surface'
                        : 'translate-x-0.5 bg-muted'
                        }`}
                    />
                  </button>
                </label>

                <label className="mt-3 flex cursor-pointer items-center justify-between gap-3 border-t border-ink/10 pt-3">
                  <span className="flex items-start gap-2">
                    <FastForward className="mt-0.5 h-4 w-4 shrink-0 text-terracotta" />
                    <span>
                      <span className="block text-sm font-medium text-ink">
                        Tự động chuyển câu
                      </span>
                      <span className="block text-xs text-muted">
                        Tự lướt qua sau 3 giây khi đúng
                      </span>
                    </span>
                  </span>

                  <button
                    type="button"
                    role="switch"
                    aria-checked={autoAdvance}
                    onClick={handleToggleAutoAdvance}
                    className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-sm border transition ${autoAdvance
                      ? 'border-sage bg-sage'
                      : 'border-ink/25 bg-paper'
                      }`}
                  >
                    <span
                      className={`inline-block h-3.5 w-3.5 rounded-sm transition-transform ${autoAdvance
                        ? 'translate-x-4 bg-surface'
                        : 'translate-x-0.5 bg-muted'
                        }`}
                    />
                  </button>
                </label>

                <div className="mt-3 border-t border-ink/10 pt-3">
                  <button
                    type="button"
                    onClick={() => {
                      restartSession(questionMode, scopedCards);
                      setShowSettings(false);
                    }}
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-md border border-ink/15 bg-paper px-3 py-1.5 text-xs font-medium text-ink transition hover:border-ink/40"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>Làm lại từ đầu</span>
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      </header>

      {/* Segmented Progress Bar (Quizlet Learn style) */}
      <section className="mb-7">
        <div className="flex items-center gap-2">
          <div className="grid flex-1 gap-1.5" style={{ gridTemplateColumns: `repeat(${segmentCount}, minmax(0, 1fr))` }}>
            {Array.from({ length: segmentCount }).map((_, idx) => {
              const segStart = idx * stepsPerSegment;
              const segFill = Math.max(
                0,
                Math.min(1, (completedSteps - segStart) / stepsPerSegment)
              );
              return (
                <div
                  key={idx}
                  className="h-2 overflow-hidden rounded-sm bg-ink/10"
                >
                  <div
                    className="h-full bg-sage transition-all duration-300"
                    style={{ width: `${Math.round(segFill * 100)}%` }}
                  />
                </div>
              );
            })}
          </div>
          <span className="shrink-0 rounded-sm border border-ink/15 bg-surface px-2 py-0.5 text-xs font-medium text-ink">
            {completedSteps} / {totalSteps}
          </span>
        </div>
      </section>

      {/* Main Learn Card or Summary */}
      {isFinished ? (
        <section className="rounded-md border border-ink/15 bg-surface p-7 sm:p-9">
          <p className="text-xs font-medium uppercase tracking-wider text-sage">
            Hoàn thành vòng học
          </p>
          <h2 className="mt-1.5 font-serif text-3xl font-semibold text-ink">
            Đã hoàn thành {sessionCardCount} từ vựng
          </h2>
          <p className="mt-2 text-sm text-muted">
            Trả lời đúng ngay lần đầu: {firstTryCorrect} / {totalSteps} câu (
            {totalSteps > 0 ? Math.round((firstTryCorrect / totalSteps) * 100) : 0}
            %).
          </p>

          {missedCardsList.length > 0 && (
            <div className="mt-6 border-t border-ink/15 pt-5">
              <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-terracotta">
                Các từ từng nhầm ({missedCardsList.length})
              </p>
              <div className="divide-y divide-ink/10 rounded-md border border-ink/15 bg-paper/60">
                {missedCardsList.map((card) => (
                  <div
                    key={card.id}
                    className="flex items-center justify-between gap-3 px-4 py-3"
                  >
                    <div>
                      <span className="font-serif text-base font-semibold text-ink">
                        {card.term}
                      </span>
                      {card.phonetic && (
                        <span className="ml-2 text-xs text-muted">
                          {card.phonetic}
                        </span>
                      )}
                      <p className="mt-0.5 whitespace-pre-line text-xs text-muted">
                        {card.definition}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => speakEnglish(card.term)}
                      className="shrink-0 rounded-md border border-ink/15 bg-surface p-1.5 text-ink hover:border-terracotta hover:text-terracotta"
                      title="Nghe phát âm"
                    >
                      <Volume2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="mt-7 flex flex-wrap items-center gap-2.5">
            {missedCardsList.length > 0 && (
              <button
                type="button"
                onClick={() => restartSession(questionMode, missedCardsList)}
                className="inline-flex items-center gap-1.5 rounded-md bg-terracotta px-4 py-2 text-sm font-medium text-surface hover:bg-terracotta/90"
              >
                <RotateCcw className="h-4 w-4" />
                <span>Học lại {missedCardsList.length} từ đã nhầm</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => restartSession(questionMode, deck.cards)}
              className={`inline-flex items-center gap-1.5 rounded-md px-4 py-2 text-sm font-medium transition ${missedCardsList.length > 0
                ? 'border border-ink/15 bg-paper text-ink hover:border-ink/40'
                : 'bg-terracotta text-surface hover:bg-terracotta/90'
                }`}
            >
              <RotateCcw className="h-4 w-4" />
              <span>
                {missedCardsList.length > 0 ? 'Học lại tất cả' : 'Học lại'}
              </span>
            </button>
            <button
              type="button"
              onClick={onExit}
              className="rounded-md border border-ink/15 bg-surface px-4 py-2 text-sm font-medium text-muted hover:text-ink"
            >
              Về chi tiết bộ thẻ
            </button>
          </div>
        </section>
      ) : (
        <div className="overflow-x-hidden">
          <section
            key={cardAnimKey}
            className={`rounded-md border border-ink/15 bg-surface p-6 sm:p-8 ${isExiting ? 'learn-card-exit' : 'learn-card-enter'
              }`}
          >
            {/* Prompt Header */}
            <div className="mb-4 flex items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-muted">
                Định nghĩa
              </span>
              <span className="rounded-sm border border-ink/15 bg-paper px-2 py-0.5 text-[11px] font-medium text-muted">
                {currentItem.type === 'mcq' ? 'Trắc nghiệm' : 'Điền từ'}
              </span>
            </div>

            {/* Definition Text */}
            <div className="min-h-24 pb-6">
              <p className="whitespace-pre-line text-lg font-medium leading-relaxed text-ink sm:text-xl">
                {currentCard.definition}
              </p>
              {showHint && currentItem.type === 'written' && !feedback && (
                <p className="mt-3 rounded-sm border border-ink/15 bg-paper px-3 py-2 font-mono text-xs text-muted">
                  Gợi ý: <span className="font-semibold text-ink">{buildHintText(currentCard.term)}</span>
                  {currentCard.phonetic ? `  •  ${currentCard.phonetic}` : ''}
                </p>
              )}
            </div>

            {/* MCQ Answer Grid (2x2 like screenshot 3) */}
            {currentItem.type === 'mcq' && (
              <div>
                <p
                  className={`mb-3 text-xs font-semibold ${!feedback
                    ? 'font-medium text-muted'
                    : feedback.isCorrect
                      ? 'text-sage'
                      : 'text-terracotta'
                    }`}
                >
                  {!feedback
                    ? 'Chọn đáp án đúng'
                    : feedback.isCorrect
                      ? 'Đúng rùiiiii, dỏi ta!!!'
                      : 'Không sao đâu nè, sai thì mình làm lại hoi'}
                </p>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {mcqOptions.map((option, idx) => {
                    const isCorrectOption = option.id === currentCard.id;
                    const isSelected = selectedOptionId === option.id;

                    let stateStyle =
                      'border-ink/15 bg-paper/50 text-ink hover:border-ink';
                    if (feedback) {
                      if (isCorrectOption) {
                        stateStyle =
                          feedback.isCorrect
                            ? 'border-2 border-sage bg-sage/10 text-sage'
                            : 'border-2 border-dashed border-sage bg-sage/10 text-sage hover:bg-sage/15';
                      } else if (isSelected && !isCorrectOption) {
                        stateStyle =
                          'border-2 border-terracotta bg-terracotta/10 text-terracotta';
                      } else {
                        stateStyle =
                          'border-ink/10 bg-paper/30 text-muted opacity-55';
                      }
                    }

                    const canClickCorrectToContinue =
                      Boolean(feedback) && !feedback.isCorrect && isCorrectOption;

                    return (
                      <button
                        key={option.id}
                        type="button"
                        disabled={Boolean(feedback) && !canClickCorrectToContinue}
                        onClick={() => {
                          if (canClickCorrectToContinue) {
                            handleContinue();
                          } else if (!feedback) {
                            handleSelectMcq(option);
                          }
                        }}
                        className={`flex items-center justify-between gap-3 rounded-md border px-4 py-3.5 text-left transition ${stateStyle}`}
                      >
                        <span className="flex items-center gap-3">
                          {feedback && isCorrectOption ? (
                            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-sm bg-sage/15 text-sage">
                              <Check className="h-4 w-4" />
                            </span>
                          ) : feedback && isSelected && !isCorrectOption ? (
                            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-sm bg-terracotta/15 text-terracotta">
                              <X className="h-4 w-4" />
                            </span>
                          ) : (
                            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-sm border border-ink/15 bg-surface text-xs font-medium text-muted">
                              {idx + 1}
                            </span>
                          )}
                          <span className="font-serif text-lg font-semibold">
                            {option.term}
                          </span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Written Input (like screenshot 4) */}
            {currentItem.type === 'written' && !feedback && (
              <form onSubmit={handleSubmitWritten}>
                <label
                  htmlFor="learn-written-input"
                  className="mb-2 block text-xs font-medium text-muted"
                >
                  Đáp án của bạn
                </label>
                <input
                  id="learn-written-input"
                  ref={inputRef}
                  type="text"
                  value={typedAnswer}
                  onChange={(e) => setTypedAnswer(e.target.value)}
                  placeholder="Nhập đáp án tiếng Anh"
                  autoComplete="off"
                  className="w-full rounded-md border border-ink/20 bg-paper px-4 py-3 text-base text-ink placeholder:text-muted outline-none transition focus:border-ink"
                />

                <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => setShowHint(true)}
                    disabled={showHint}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-muted transition hover:text-ink disabled:opacity-40"
                  >
                    <HelpCircle className="h-3.5 w-3.5" />
                    <span>Hiển thị gợi ý</span>
                  </button>

                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={handleDontKnow}
                      className="text-xs font-medium text-terracotta hover:underline"
                    >
                      Bạn không biết?
                    </button>
                    <button
                      type="submit"
                      disabled={!typedAnswer.trim()}
                      className="rounded-md bg-ink px-4 py-2 text-sm font-medium text-surface transition hover:bg-ink/90 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      Trả lời
                    </button>
                  </div>
                </div>
              </form>
            )}

            {/* Feedback Panel (shown for both MCQ and Written after answering) */}
            {feedback && (
              <div className="mt-6 border-t border-ink/15 pt-5">
                <div
                  className={`rounded-md border p-4 ${feedback.isCorrect
                    ? 'border-sage/40 bg-sage/10'
                    : 'border-terracotta/40 bg-terracotta/10'
                    }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p
                        className={`text-xs font-semibold uppercase tracking-wider ${feedback.isCorrect ? 'text-sage' : 'text-terracotta'
                          }`}
                      >
                        {feedback.isCorrect
                          ? 'Chính xác'
                          : feedback.gaveUp
                            ? 'Đáp án đúng'
                            : 'Sai chỗ này nè'}
                      </p>

                      <div className="mt-1.5 flex flex-wrap items-baseline gap-2">
                        <span className="font-serif text-2xl font-semibold text-ink">
                          {currentCard.term}
                        </span>
                        {currentCard.phonetic && (
                          <span className="text-xs text-muted">
                            {currentCard.phonetic}
                          </span>
                        )}
                      </div>

                      {!feedback.isCorrect && feedback.userAnswer && (
                        <p className="mt-1 text-xs text-terracotta">
                          Bạn đã chọn/nhập: {feedback.userAnswer}
                        </p>
                      )}

                      {currentCard.example && (
                        <p className="mt-2 whitespace-pre-line text-xs italic text-muted">
                          {currentCard.example}
                        </p>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => speakEnglish(currentCard.term)}
                      className="inline-flex items-center gap-1.5 rounded-md border border-ink/15 bg-surface px-3 py-1.5 text-xs font-medium text-ink transition hover:border-terracotta hover:text-terracotta"
                      title="Nghe lại phát âm"
                    >
                      <Volume2 className="h-4 w-4" />
                      <span>Nghe lại</span>
                    </button>
                  </div>

                  {autoAdvance && feedback.isCorrect && !feedback.overridden && (
                    <div className="mt-3 h-0.5 w-full overflow-hidden bg-sage/20">
                      <div className="learn-countdown-bar h-full w-full bg-sage" />
                    </div>
                  )}
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    {!feedback.isCorrect &&
                      currentItem.type === 'written' &&
                      !feedback.gaveUp && (
                        <button
                          type="button"
                          onClick={handleOverrideCorrect}
                          className="text-xs font-medium text-muted underline-offset-2 hover:text-ink hover:underline"
                        >
                          Ghi đè: Tôi đã trả lời đúng
                        </button>
                      )}
                  </div>

                  <button
                    type="button"
                    disabled={isExiting}
                    onClick={handleContinue}
                    className="inline-flex items-center gap-1.5 rounded-md bg-ink px-5 py-2 text-sm font-medium text-surface transition hover:bg-ink/90 disabled:opacity-60"
                  >
                    <span>
                      Tiếp tục
                      {autoAdvanceSec > 0 ? ` (${autoAdvanceSec}s)` : ''}
                    </span>
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            )}
          </section>
        </div>
      )}
    </main>
  );
}
