import { useState } from 'react';
import { Check, Volume2, X } from 'lucide-react';
import { speakEnglish } from '../../utils/speech';
import { isQuestionCorrect } from './testGenerator';

export default function TestQuestionCard({
  block,
  totalQuestions,
  answers,
  overrides,
  submitted,
  onlyWrong,
  onAnswerChange,
  onToggleOverride,
  onAdvanceNext,
}) {
  const [activeSlotId, setActiveSlotId] = useState(null);

  // ---------------- 1. ĐÚNG / SAI ----------------
  if (block.type === 'truefalse') {
    const userVal = answers[block.id];
    const correct = submitted
      ? isQuestionCorrect(
          { questionId: block.id, type: 'truefalse', block },
          answers,
          overrides
        )
      : false;

    if (submitted && onlyWrong && correct) return null;

    return (
      <article
        id={`test-q-${block.id}`}
        className={`scroll-mt-24 rounded-md border bg-surface p-5 sm:p-6 ${
          submitted
            ? correct
              ? 'border-sage/40'
              : 'border-terracotta/50'
            : 'border-ink/15'
        }`}
      >
        <div className="mb-4 flex items-center justify-between text-xs text-muted">
          <span className="font-semibold uppercase tracking-wider">
            Đúng / Sai
          </span>
          <span>
            {block.number} / {totalQuestions}
          </span>
        </div>

        <div className="grid grid-cols-1 gap-5 border-b border-ink/10 pb-5 md:grid-cols-2 md:divide-x md:divide-ink/10">
          <div className="md:pr-5">
            <div className="mb-2 flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-muted">Thuật ngữ</span>
              <button
                type="button"
                onClick={() => speakEnglish(block.card.term)}
                className="rounded-md border border-ink/15 bg-paper p-1.5 text-ink transition hover:border-terracotta hover:text-terracotta"
                title="Nghe phát âm"
              >
                <Volume2 className="h-3.5 w-3.5" />
              </button>
            </div>
            <p className="font-serif text-2xl font-semibold text-ink">
              {block.card.term}
            </p>
            {block.card.phonetic && (
              <p className="mt-1 text-xs text-muted">{block.card.phonetic}</p>
            )}
          </div>

          <div className="md:pl-5">
            <p className="mb-2 text-xs font-medium text-muted">Định nghĩa</p>
            <p className="whitespace-pre-line text-base leading-relaxed text-ink">
              {block.shownDefinition}
            </p>
          </div>
        </div>

        <div className="mt-5">
          <p className="mb-2.5 text-xs font-medium text-muted">
            Chọn câu trả lời
          </p>
          <div className="grid grid-cols-2 gap-3">
            {[
              { value: true, label: 'Đúng' },
              { value: false, label: 'Sai' },
            ].map((opt) => {
              const isSelected = userVal === opt.value;
              const isRightChoice = block.isTrue === opt.value;

              let btnClass =
                'border-ink/15 bg-paper/50 text-ink hover:border-ink';
              if (!submitted && isSelected) {
                btnClass = 'border-ink bg-ink text-surface';
              } else if (submitted) {
                if (isRightChoice) {
                  btnClass = 'border-sage bg-sage/10 text-sage';
                } else if (isSelected && !isRightChoice) {
                  btnClass =
                    'border-terracotta bg-terracotta/10 text-terracotta';
                } else {
                  btnClass = 'border-ink/10 bg-paper/30 text-muted opacity-60';
                }
              }

              return (
                <button
                  key={String(opt.value)}
                  type="button"
                  disabled={submitted}
                  onClick={() => onAnswerChange(block.id, opt.value)}
                  className={`flex items-center justify-between rounded-md border px-4 py-3 text-sm font-medium transition ${btnClass}`}
                >
                  <span>{opt.label}</span>
                  {submitted && isRightChoice && (
                    <Check className="h-4 w-4 text-sage" />
                  )}
                  {submitted && isSelected && !isRightChoice && (
                    <X className="h-4 w-4 text-terracotta" />
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {submitted && (
          <div
            className={`mt-4 rounded-md border px-3.5 py-2.5 text-xs ${
              correct
                ? 'border-sage/30 bg-sage/10 text-sage'
                : 'border-terracotta/30 bg-terracotta/10 text-terracotta'
            }`}
          >
            <span className="font-semibold">
              {correct
                ? 'Chính xác.'
                : userVal === undefined
                  ? `Chưa trả lời — Đáp án là ${block.isTrue ? 'Đúng' : 'Sai'}.`
                  : `Chưa đúng — Đáp án là ${block.isTrue ? 'Đúng' : 'Sai'}.`}
            </span>
            {!block.isTrue && (
              <span className="mt-1 block text-ink">
                Nghĩa đúng của <strong className="font-serif">{block.card.term}</strong>:{' '}
                {block.card.definition}
              </span>
            )}
          </div>
        )}
      </article>
    );
  }

  // ---------------- 2. TRẮC NGHIỆM ----------------
  if (block.type === 'mcq') {
    const userVal = answers[block.id];
    const correct = submitted
      ? isQuestionCorrect(
          { questionId: block.id, type: 'mcq', block },
          answers,
          overrides
        )
      : false;

    if (submitted && onlyWrong && correct) return null;

    return (
      <article
        id={`test-q-${block.id}`}
        className={`scroll-mt-24 rounded-md border bg-surface p-5 sm:p-6 ${
          submitted
            ? correct
              ? 'border-sage/40'
              : 'border-terracotta/50'
            : 'border-ink/15'
        }`}
      >
        <div className="mb-3 flex items-center justify-between text-xs text-muted">
          <div className="flex items-center gap-2">
            <span className="font-semibold uppercase tracking-wider">
              {block.promptLabel}
            </span>
            {block.answerLang === 'vi' && (
              <button
                type="button"
                onClick={() => speakEnglish(block.card.term)}
                className="rounded-sm p-1 text-muted hover:text-terracotta"
                title="Nghe phát âm"
              >
                <Volume2 className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
          <span>
            {block.number} / {totalQuestions}
          </span>
        </div>

        <p
          className={`mb-6 whitespace-pre-line leading-relaxed text-ink ${
            block.answerLang === 'vi'
              ? 'font-serif text-2xl font-semibold'
              : 'text-lg font-medium'
          }`}
        >
          {block.promptText}
        </p>

        <p className="mb-2.5 text-xs font-medium text-muted">
          Chọn đáp án đúng
        </p>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {block.choices.map((choice, idx) => {
            const isSelected = userVal === choice.cardId;
            const isRight = choice.cardId === block.correctCardId;

            let btnClass =
              'border-ink/15 bg-paper/50 text-ink hover:border-ink';
            if (!submitted && isSelected) {
              btnClass = 'border-ink bg-ink text-surface';
            } else if (submitted) {
              if (isRight) {
                btnClass = 'border-sage bg-sage/10 text-sage';
              } else if (isSelected && !isRight) {
                btnClass =
                  'border-terracotta bg-terracotta/10 text-terracotta';
              } else {
                btnClass = 'border-ink/10 bg-paper/30 text-muted opacity-60';
              }
            }

            return (
              <button
                key={choice.cardId}
                type="button"
                disabled={submitted}
                onClick={() => onAnswerChange(block.id, choice.cardId)}
                className={`flex items-center justify-between gap-3 rounded-md border px-4 py-3 text-left transition ${btnClass}`}
              >
                <span className="flex items-center gap-2.5">
                  <span
                    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-sm border text-xs font-medium ${
                      !submitted && isSelected
                        ? 'border-surface/30 bg-surface/15 text-surface'
                        : 'border-ink/15 bg-surface text-muted'
                    }`}
                  >
                    {idx + 1}
                  </span>
                  <span
                    className={
                      block.answerLang === 'en'
                        ? 'font-serif text-lg font-semibold'
                        : 'text-sm font-medium'
                    }
                  >
                    {choice.label}
                  </span>
                </span>

                {submitted && isRight && (
                  <Check className="h-4 w-4 shrink-0 text-sage" />
                )}
                {submitted && isSelected && !isRight && (
                  <X className="h-4 w-4 shrink-0 text-terracotta" />
                )}
              </button>
            );
          })}
        </div>

        {!submitted && (
          <div className="mt-4 flex justify-center">
            <button
              type="button"
              onClick={() => onAnswerChange(block.id, '')}
              className="text-xs font-medium text-muted hover:text-terracotta"
            >
              {userVal ? 'Bỏ chọn' : 'Bạn không biết? (Bỏ qua)'}
            </button>
          </div>
        )}

        {submitted && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-ink/10 pt-3 text-xs">
            <span
              className={`font-semibold ${
                correct ? 'text-sage' : 'text-terracotta'
              }`}
            >
              {correct
                ? 'Chính xác'
                : !userVal
                  ? 'Chưa trả lời'
                  : 'Chưa chính xác'}
            </span>
            <button
              type="button"
              onClick={() => speakEnglish(block.card.term)}
              className="inline-flex items-center gap-1 rounded-md border border-ink/15 bg-paper px-2.5 py-1 text-xs font-medium text-ink hover:border-terracotta hover:text-terracotta"
            >
              <Volume2 className="h-3.5 w-3.5" />
              <span>Nghe {block.card.term}</span>
            </button>
          </div>
        )}
      </article>
    );
  }

  // ---------------- 3. GHÉP THẺ ----------------
  if (block.type === 'matching') {
    const itemsToRender =
      submitted && onlyWrong
        ? block.items.filter(
            (item) =>
              !isQuestionCorrect(
                {
                  questionId: item.id,
                  type: 'matching',
                  correctChipId: item.correctChipId,
                },
                answers,
                overrides
              )
          )
        : block.items;

    if (itemsToRender.length === 0) return null;

    const usedChipIds = new Set(
      block.items.map((item) => answers[item.id]).filter(Boolean)
    );
    const chipLabelMap = new Map(block.chips.map((c) => [c.chipId, c.label]));

    // Slot mục tiêu: slot đang được chọn hoặc slot trống đầu tiên
    const firstEmptyItem = block.items.find((item) => !answers[item.id]);
    const effectiveActiveSlotId =
      activeSlotId && block.items.some((i) => i.id === activeSlotId)
        ? activeSlotId
        : firstEmptyItem?.id || null;

    const handlePickChip = (chipId) => {
      if (submitted || usedChipIds.has(chipId)) return;
      const targetId = effectiveActiveSlotId || firstEmptyItem?.id;
      if (!targetId) return;
      onAnswerChange(targetId, chipId);

      // Tự chuyển focus sang ô trống tiếp theo
      const nextEmpty = block.items.find(
        (i) => i.id !== targetId && !answers[i.id]
      );
      setActiveSlotId(nextEmpty ? nextEmpty.id : null);
    };

    const handleClearSlot = (itemId) => {
      if (submitted) return;
      onAnswerChange(itemId, '');
      setActiveSlotId(itemId);
    };

    return (
      <article
        id={`test-q-${block.id}`}
        className="scroll-mt-24 rounded-md border border-ink/15 bg-surface p-5 sm:p-6"
      >
        <div className="mb-2 flex items-center justify-between text-xs text-muted">
          <span className="font-semibold uppercase tracking-wider">
            Ghép thẻ
          </span>
          <span>
            {block.startNumber}–{block.endNumber} / {totalQuestions}
          </span>
        </div>

        <p className="mb-5 text-sm font-medium text-ink">
          Nhấp vào ô trống rồi chọn thẻ tương ứng bên dưới để ghép
        </p>

        {/* Danh sách dòng ghép */}
        <div className="space-y-3">
          {itemsToRender.map((item) => {
            const assignedChipId = answers[item.id] || '';
            const assignedLabel = assignedChipId
              ? chipLabelMap.get(assignedChipId)
              : '';
            const isActive = !submitted && effectiveActiveSlotId === item.id;
            const correct = submitted
              ? isQuestionCorrect(
                  {
                    questionId: item.id,
                    type: 'matching',
                    correctChipId: item.correctChipId,
                  },
                  answers,
                  overrides
                )
              : false;

            return (
              <div
                key={item.id}
                id={`test-q-${item.id}`}
                className="scroll-mt-24 flex flex-col gap-2.5 border-b border-ink/10 pb-3 last:border-b-0 last:pb-0 sm:flex-row sm:items-start sm:gap-4"
              >
                {/* Ô chứa thẻ ghép */}
                <div className="w-full shrink-0 sm:w-56">
                  {assignedChipId ? (
                    <div
                      onClick={() => !submitted && handleClearSlot(item.id)}
                      className={`flex items-center justify-between gap-2 rounded-md border px-3 py-2 text-sm font-medium transition ${
                        submitted
                          ? correct
                            ? 'border-sage bg-sage/10 text-sage'
                            : 'border-terracotta bg-terracotta/10 text-terracotta'
                          : 'cursor-pointer border-ink bg-paper text-ink hover:border-terracotta'
                      }`}
                    >
                      <span
                        className={
                          block.answerLang === 'en'
                            ? 'font-serif text-base font-semibold'
                            : 'text-sm'
                        }
                      >
                        {assignedLabel}
                      </span>
                      {!submitted ? (
                        <X className="h-3.5 w-3.5 shrink-0 text-muted" />
                      ) : correct ? (
                        <Check className="h-4 w-4 shrink-0 text-sage" />
                      ) : (
                        <X className="h-4 w-4 shrink-0 text-terracotta" />
                      )}
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={submitted}
                      onClick={() => setActiveSlotId(item.id)}
                      className={`w-full rounded-md border border-dashed px-3 py-2 text-left text-xs transition ${
                        submitted
                          ? 'border-terracotta/50 bg-terracotta/5 text-terracotta'
                          : isActive
                            ? 'border-terracotta bg-terracotta/5 font-medium text-terracotta'
                            : 'border-ink/25 bg-paper/50 text-muted hover:border-ink/50'
                      }`}
                    >
                      {submitted
                        ? 'Chưa ghép'
                        : isActive
                          ? `Câu ${item.number}: Chọn thẻ bên dưới`
                          : `Câu ${item.number}: Nhấp để chọn`}
                    </button>
                  )}

                  {submitted && !correct && (
                    <p className="mt-1.5 text-xs text-sage">
                      Đáp án:{' '}
                      <strong
                        className={
                          block.answerLang === 'en'
                            ? 'font-serif text-sm'
                            : 'font-semibold'
                        }
                      >
                        {item.correctLabel}
                      </strong>
                    </p>
                  )}
                </div>

                {/* Định nghĩa / Thuật ngữ cần ghép */}
                <div className="flex flex-1 items-start justify-between gap-2 pt-0.5">
                  <p className="whitespace-pre-line text-sm leading-relaxed text-ink">
                    <span className="mr-1.5 text-xs text-muted">
                      {item.number}.
                    </span>
                    {item.promptText}
                  </p>
                  {submitted && (
                    <button
                      type="button"
                      onClick={() => speakEnglish(item.card.term)}
                      className="shrink-0 rounded-sm p-1 text-muted hover:text-terracotta"
                      title="Nghe phát âm"
                    >
                      <Volume2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Kho thẻ để nhấp ghép (ẩn khi đã nộp) */}
        {!submitted && (
          <div className="mt-5 border-t border-ink/15 pt-4">
            <div className="flex flex-wrap gap-2">
              {block.chips.map((chip) => {
                const isUsed = usedChipIds.has(chip.chipId);
                return (
                  <button
                    key={chip.chipId}
                    type="button"
                    disabled={isUsed}
                    onClick={() => handlePickChip(chip.chipId)}
                    className={`rounded-md border px-3 py-1.5 text-sm transition ${
                      isUsed
                        ? 'cursor-not-allowed border-ink/10 bg-paper/40 text-muted/50 line-through'
                        : 'border-ink/20 bg-paper text-ink hover:border-ink hover:bg-surface'
                    } ${block.answerLang === 'en' ? 'font-serif text-base font-medium' : ''}`}
                  >
                    {chip.label}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </article>
    );
  }

  // ---------------- 4. TỰ LUẬN (ĐIỀN TỪ) ----------------
  const userVal = answers[block.id] || '';
  const correct = submitted
    ? isQuestionCorrect(
        { questionId: block.id, type: 'written', block },
        answers,
        overrides
      )
    : false;
  const isOverridden = Boolean(overrides[block.id]);

  if (submitted && onlyWrong && correct) return null;

  return (
    <article
      id={`test-q-${block.id}`}
      className={`scroll-mt-24 rounded-md border bg-surface p-5 sm:p-6 ${
        submitted
          ? correct
            ? 'border-sage/40'
            : 'border-terracotta/50'
          : 'border-ink/15'
      }`}
    >
      <div className="mb-3 flex items-center justify-between text-xs text-muted">
        <div className="flex items-center gap-2">
          <span className="font-semibold uppercase tracking-wider">
            {block.promptLabel}
          </span>
          {block.answerLang === 'vi' && (
            <button
              type="button"
              onClick={() => speakEnglish(block.card.term)}
              className="rounded-sm p-1 text-muted hover:text-terracotta"
              title="Nghe phát âm"
            >
              <Volume2 className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
        <span>
          {block.number} / {totalQuestions}
        </span>
      </div>

      <p
        className={`mb-6 whitespace-pre-line leading-relaxed text-ink ${
          block.answerLang === 'vi'
            ? 'font-serif text-2xl font-semibold'
            : 'text-lg font-medium'
        }`}
      >
        {block.promptText}
      </p>

      <label
        htmlFor={`input-${block.id}`}
        className="mb-2 block text-xs font-medium text-muted"
      >
        Đáp án của bạn
      </label>

      {!submitted ? (
        <input
          id={`input-${block.id}`}
          type="text"
          value={userVal}
          onChange={(e) => onAnswerChange(block.id, e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              onAdvanceNext(block.id);
            }
          }}
          placeholder={
            block.answerLang === 'en'
              ? 'Nhập Tiếng Anh'
              : 'Nhập nghĩa Tiếng Việt'
          }
          autoComplete="off"
          className="w-full rounded-md border border-ink/20 bg-paper px-4 py-2.5 text-base text-ink placeholder:text-muted outline-none transition focus:border-ink"
        />
      ) : (
        <div className="space-y-3">
          <div
            className={`flex items-center justify-between gap-2 rounded-md border px-4 py-2.5 text-sm font-medium ${
              correct
                ? 'border-sage bg-sage/10 text-sage'
                : 'border-terracotta bg-terracotta/10 text-terracotta'
            }`}
          >
            <span>{userVal.trim() ? userVal : 'Chưa trả lời'}</span>
            {correct ? (
              <Check className="h-4 w-4 shrink-0 text-sage" />
            ) : (
              <X className="h-4 w-4 shrink-0 text-terracotta" />
            )}
          </div>

          {!correct && (
            <div className="rounded-md border border-sage/35 bg-sage/5 px-4 py-2.5">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-sage">
                Đáp án đúng
              </p>
              <p
                className={`mt-0.5 text-ink ${
                  block.answerLang === 'en'
                    ? 'font-serif text-lg font-semibold'
                    : 'text-sm font-medium'
                }`}
              >
                {block.expectedAnswer}
              </p>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
            <div>
              {(!correct || isOverridden) && (
                <button
                  type="button"
                  onClick={() => onToggleOverride(block.id)}
                  className="font-medium text-muted underline-offset-2 hover:text-ink hover:underline"
                >
                  {isOverridden
                    ? 'Hoàn tác ghi đè'
                    : 'Ghi đè: Tính câu này đúng'}
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => speakEnglish(block.card.term)}
              className="inline-flex items-center gap-1 rounded-md border border-ink/15 bg-paper px-2.5 py-1 text-xs font-medium text-ink hover:border-terracotta hover:text-terracotta"
            >
              <Volume2 className="h-3.5 w-3.5" />
              <span>Nghe {block.card.term}</span>
            </button>
          </div>
        </div>
      )}
    </article>
  );
}
