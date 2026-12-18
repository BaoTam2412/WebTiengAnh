import { useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  List,
  RotateCcw,
  Settings,
  X,
} from 'lucide-react';
import TestOptionsModal from './TestOptionsModal';
import TestQuestionCard from './TestQuestionCard';
import {
  flattenTestQuestions,
  generateTestBlocks,
  getDefaultTestOptions,
  isQuestionAnswered,
  isQuestionCorrect,
} from './testGenerator';

const SECTION_LABELS = {
  truefalse: 'Đúng / Sai',
  mcq: 'Nhiều lựa chọn',
  matching: 'Ghép thẻ',
  written: 'Tự luận',
};

function formatDuration(ms) {
  const totalSec = Math.max(1, Math.round(ms / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  if (mins === 0) return `${secs} giây`;
  if (secs === 0) return `${mins} phút`;
  return `${mins} phút ${secs} giây`;
}

export default function TestMode({ deck, onExit }) {
  const [options, setOptions] = useState(() =>
    getDefaultTestOptions(deck.cards.length)
  );
  const [blocks, setBlocks] = useState(() =>
    generateTestBlocks(deck.cards, getDefaultTestOptions(deck.cards.length))
  );
  const [answers, setAnswers] = useState({});
  const [overrides, setOverrides] = useState({});
  const [submitted, setSubmitted] = useState(false);
  const [onlyWrong, setOnlyWrong] = useState(false);
  const [showOptions, setShowOptions] = useState(false);
  const [showNavList, setShowNavList] = useState(true);

  const startedAtRef = useRef(Date.now());
  const [elapsedMs, setElapsedMs] = useState(0);

  const flatQuestions = useMemo(() => flattenTestQuestions(blocks), [blocks]);
  const totalQuestions = flatQuestions.length;

  const answeredCount = useMemo(
    () => flatQuestions.filter((q) => isQuestionAnswered(q, answers)).length,
    [flatQuestions, answers]
  );

  const grading = useMemo(() => {
    if (!submitted) {
      return { correctCount: 0, wrongCount: 0, percent: 0, wrongCards: [] };
    }
    let correctCount = 0;
    const wrongCardMap = new Map();

    flatQuestions.forEach((q) => {
      if (isQuestionCorrect(q, answers, overrides)) {
        correctCount += 1;
      } else if (q.card) {
        wrongCardMap.set(q.card.id, q.card);
      }
    });

    const wrongCount = totalQuestions - correctCount;
    const percent =
      totalQuestions > 0 ? Math.round((correctCount / totalQuestions) * 100) : 0;

    return {
      correctCount,
      wrongCount,
      percent,
      wrongCards: Array.from(wrongCardMap.values()),
    };
  }, [submitted, flatQuestions, answers, overrides, totalQuestions]);

  // Nhóm mục lục câu hỏi theo 4 dạng giống Quizlet
  const groupedNav = useMemo(() => {
    const groups = [];
    const order = ['truefalse', 'mcq', 'matching', 'written'];
    order.forEach((type) => {
      const items = flatQuestions.filter((q) => q.type === type);
      if (items.length > 0) {
        groups.push({ type, label: SECTION_LABELS[type], items });
      }
    });
    return groups;
  }, [flatQuestions]);

  const startNewTest = (nextOptions = options, sourceCards = deck.cards) => {
    const effectiveOptions = {
      ...nextOptions,
      questionCount: Math.min(nextOptions.questionCount, sourceCards.length),
    };
    const nextBlocks = generateTestBlocks(
      deck.cards,
      effectiveOptions,
      sourceCards
    );
    setOptions(nextOptions);
    setBlocks(nextBlocks);
    setAnswers({});
    setOverrides({});
    setSubmitted(false);
    setOnlyWrong(false);
    startedAtRef.current = Date.now();
    setElapsedMs(0);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleAnswerChange = (questionId, value) => {
    setAnswers((prev) => ({ ...prev, [questionId]: value }));
  };

  const handleToggleOverride = (questionId) => {
    setOverrides((prev) => ({ ...prev, [questionId]: !prev[questionId] }));
  };

  const handleSubmitTest = () => {
    setElapsedMs(Date.now() - startedAtRef.current);
    setSubmitted(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleJumpToQuestion = (questionId) => {
    if (submitted && onlyWrong) {
      const target = flatQuestions.find((q) => q.questionId === questionId);
      if (target && isQuestionCorrect(target, answers, overrides)) {
        setOnlyWrong(false);
      }
    }
    window.requestAnimationFrame(() => {
      const el = document.getElementById(`test-q-${questionId}`);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    });
  };

  const handleAdvanceNext = (currentBlockId) => {
    const idx = blocks.findIndex((b) => b.id === currentBlockId);
    if (idx < 0) return;
    const nextBlock = blocks[idx + 1];
    if (nextBlock) {
      const nextInput = document.getElementById(`input-${nextBlock.id}`);
      if (nextInput) {
        nextInput.focus();
        nextInput.scrollIntoView({ behavior: 'smooth', block: 'center' });
        return;
      }
      const nextEl = document.getElementById(`test-q-${nextBlock.id}`);
      if (nextEl) {
        nextEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }
  };

  const progressPercent =
    totalQuestions > 0
      ? Math.round(
          ((submitted ? grading.correctCount : answeredCount) /
            totalQuestions) *
            100
        )
      : 0;

  return (
    <div className="mx-auto max-w-6xl px-5 py-7 sm:px-8">
      {/* Top Bar */}
      <header className="mb-6 border-b border-ink/15 pb-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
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
              <p className="text-xs text-muted">Kiểm tra</p>
              <h1 className="font-serif text-lg font-semibold text-ink">
                {deck.title}
              </h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-sm border border-ink/15 bg-surface px-2.5 py-1 text-xs font-medium text-ink">
              {submitted
                ? `${grading.correctCount} / ${totalQuestions} • ${grading.percent}%`
                : `Đã làm ${answeredCount} / ${totalQuestions}`}
            </span>

            <button
              type="button"
              onClick={() => setShowNavList((prev) => !prev)}
              className="inline-flex items-center gap-1.5 rounded-md border border-ink/15 bg-surface px-3 py-1.5 text-xs font-medium text-ink transition hover:border-ink/40"
            >
              <List className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">
                {showNavList ? 'Ẩn danh sách' : 'Danh sách câu hỏi'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setShowOptions(true)}
              className="inline-flex items-center gap-1.5 rounded-md border border-ink/15 bg-surface px-3 py-1.5 text-xs font-medium text-ink transition hover:border-ink/40"
            >
              <Settings className="h-3.5 w-3.5" />
              <span>Tùy chọn</span>
            </button>
          </div>
        </div>

        <div className="mt-4 h-1 w-full bg-ink/10">
          <div
            className="h-full bg-sage transition-all duration-300"
            style={{ width: `${progressPercent}%` }}
          />
        </div>
      </header>

      {/* Main Layout: Optional Left Question Navigator + Right Exam Sheet */}
      <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
        {showNavList && (
          <aside className="w-full shrink-0 rounded-md border border-ink/15 bg-surface p-4 lg:sticky lg:top-20 lg:max-h-[calc(100vh-6rem)] lg:w-52 lg:overflow-y-auto">
            <div className="mb-3 flex items-center justify-between border-b border-ink/10 pb-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-muted">
                Danh sách câu hỏi
              </span>
              <button
                type="button"
                onClick={() => setShowNavList(false)}
                className="rounded-sm p-0.5 text-muted hover:text-ink"
                aria-label="Ẩn danh sách câu hỏi"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="space-y-4">
              {groupedNav.map((group) => (
                <div key={group.type}>
                  <p className="mb-1.5 text-xs font-semibold text-ink">
                    {group.label}
                  </p>
                  <div className="flex flex-wrap gap-1.5 lg:flex-col lg:gap-1">
                    {group.items.map((item) => {
                      const answered = isQuestionAnswered(item, answers);
                      const correct = submitted
                        ? isQuestionCorrect(item, answers, overrides)
                        : false;

                      return (
                        <button
                          key={item.questionId}
                          type="button"
                          onClick={() => handleJumpToQuestion(item.questionId)}
                          className={`flex items-center justify-between gap-2 rounded-sm border px-2 py-1 text-left text-xs transition lg:w-full ${
                            submitted
                              ? correct
                                ? 'border-sage/30 bg-sage/10 font-medium text-sage'
                                : 'border-terracotta/40 bg-terracotta/10 font-medium text-terracotta'
                              : answered
                                ? 'border-ink/25 bg-paper font-medium text-ink'
                                : 'border-transparent text-muted hover:bg-paper hover:text-ink'
                          }`}
                        >
                          <span>Câu {item.number}</span>
                          {submitted ? (
                            correct ? (
                              <Check className="h-3.5 w-3.5 text-sage" />
                            ) : (
                              <X className="h-3.5 w-3.5 text-terracotta" />
                            )
                          ) : answered ? (
                            <span className="h-1.5 w-1.5 rounded-sm bg-ink" />
                          ) : null}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </aside>
        )}

        {/* Exam Content */}
        <main className="min-w-0 flex-1 space-y-5">
          {/* Kết quả sau khi nộp bài */}
          {submitted && (
            <section className="rounded-md border border-ink/20 bg-surface p-6">
              <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-muted">
                    Kết quả bài kiểm tra • Thời gian: {formatDuration(elapsedMs)}
                  </p>
                  <h2 className="mt-1.5 font-serif text-3xl font-semibold text-ink">
                    {grading.correctCount} / {totalQuestions} câu đúng (
                    {grading.percent}%)
                  </h2>
                  <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
                    <span className="rounded-sm border border-sage/35 bg-sage/10 px-2.5 py-1 font-medium text-sage">
                      Đúng: {grading.correctCount}
                    </span>
                    <span className="rounded-sm border border-terracotta/35 bg-terracotta/10 px-2.5 py-1 font-medium text-terracotta">
                      Sai: {grading.wrongCount}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {grading.wrongCards.length > 0 && (
                    <button
                      type="button"
                      onClick={() => startNewTest(options, grading.wrongCards)}
                      className="inline-flex items-center gap-1.5 rounded-md bg-terracotta px-4 py-2 text-sm font-medium text-surface hover:bg-terracotta/90"
                    >
                      <RotateCcw className="h-4 w-4" />
                      <span>
                        Làm lại {grading.wrongCards.length} từ sai
                      </span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => startNewTest(options, deck.cards)}
                    className="inline-flex items-center gap-1.5 rounded-md border border-ink/15 bg-paper px-4 py-2 text-sm font-medium text-ink hover:border-ink/40"
                  >
                    <RotateCcw className="h-4 w-4" />
                    <span>Tạo đề mới</span>
                  </button>
                </div>
              </div>

              {/* Bộ lọc xem tất cả / chỉ câu sai */}
              <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-ink/10 pt-4">
                <p className="text-xs font-semibold uppercase tracking-wider text-muted">
                  Chi tiết từng câu
                </p>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setOnlyWrong(false)}
                    className={`rounded-md border px-3 py-1 text-xs font-medium transition ${
                      !onlyWrong
                        ? 'border-ink bg-ink text-surface'
                        : 'border-ink/15 bg-paper text-muted hover:text-ink'
                    }`}
                  >
                    Tất cả ({totalQuestions})
                  </button>
                  <button
                    type="button"
                    onClick={() => setOnlyWrong(true)}
                    disabled={grading.wrongCount === 0}
                    className={`rounded-md border px-3 py-1 text-xs font-medium transition disabled:cursor-not-allowed disabled:opacity-40 ${
                      onlyWrong
                        ? 'border-terracotta bg-terracotta text-surface'
                        : 'border-ink/15 bg-paper text-muted hover:text-ink'
                    }`}
                  >
                    Chỉ câu sai ({grading.wrongCount})
                  </button>
                </div>
              </div>
            </section>
          )}

          {/* Danh sách câu hỏi */}
          {blocks.map((block) => (
            <TestQuestionCard
              key={block.id}
              block={block}
              totalQuestions={totalQuestions}
              answers={answers}
              overrides={overrides}
              submitted={submitted}
              onlyWrong={onlyWrong}
              onAnswerChange={handleAnswerChange}
              onToggleOverride={handleToggleOverride}
              onAdvanceNext={handleAdvanceNext}
            />
          ))}

          {/* Khối nộp bài cuối trang */}
          {!submitted && (
            <section className="rounded-md border border-ink/15 bg-surface px-6 py-8 text-center">
              <p className="font-serif text-xl font-semibold text-ink">
                {answeredCount === totalQuestions
                  ? 'Đã trả lời hết câu hỏi. Sẵn sàng nộp bài?'
                  : `Đã trả lời ${answeredCount} / ${totalQuestions} câu`}
              </p>
              {answeredCount < totalQuestions && (
                <p className="mt-1 text-xs text-muted">
                  Còn {totalQuestions - answeredCount} câu chưa làm — bạn vẫn có
                  thể nộp ngay để xem kết quả.
                </p>
              )}
              <button
                type="button"
                onClick={handleSubmitTest}
                className="mt-5 rounded-md bg-terracotta px-6 py-2.5 text-sm font-medium text-surface transition hover:bg-terracotta/90"
              >
                Gửi bài kiểm tra
              </button>
            </section>
          )}
        </main>
      </div>

      <TestOptionsModal
        isOpen={showOptions}
        maxQuestions={deck.cards.length}
        initialOptions={options}
        onClose={() => setShowOptions(false)}
        onApply={(nextOpts) => {
          setShowOptions(false);
          startNewTest(nextOpts, deck.cards);
        }}
      />
    </div>
  );
}
