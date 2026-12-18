import { useEffect, useState } from 'react';
import { X } from 'lucide-react';

function ToggleSwitch({ checked, disabled, onChange, label }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={onChange}
      className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-sm border transition disabled:cursor-not-allowed disabled:opacity-40 ${
        checked ? 'border-sage bg-sage' : 'border-ink/25 bg-paper'
      }`}
    >
      <span
        className={`inline-block h-3.5 w-3.5 rounded-sm transition-transform ${
          checked ? 'translate-x-4 bg-surface' : 'translate-x-0.5 bg-muted'
        }`}
      />
    </button>
  );
}

export default function TestOptionsModal({
  isOpen,
  maxQuestions,
  initialOptions,
  onClose,
  onApply,
}) {
  const [draft, setDraft] = useState(initialOptions);
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen) {
      setDraft(initialOptions);
      setError('');
    }
  }, [isOpen, initialOptions]);

  if (!isOpen) return null;

  const canMulti = maxQuestions >= 2;

  const toggleType = (key) => {
    setError('');
    setDraft((prev) => ({
      ...prev,
      types: {
        ...prev.types,
        [key]: !prev.types[key],
      },
    }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const anyTypeOn = Object.values(draft.types).some(Boolean);
    if (!anyTypeOn) {
      setError('Bật ít nhất 1 dạng câu hỏi.');
      return;
    }
    if (!draft.answerInEnglish && !draft.answerInVietnamese) {
      setError('Chọn ít nhất 1 ngôn ngữ trả lời.');
      return;
    }

    const clampedCount = Math.max(
      1,
      Math.min(maxQuestions, Number(draft.questionCount) || 1)
    );

    onApply({
      ...draft,
      questionCount: clampedCount,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/45 p-4"
      onClick={onClose}
    >
      <div
        className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-md border border-ink/20 bg-paper p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-5 flex items-center justify-between border-b border-ink/15 pb-3">
          <h2 className="font-serif text-xl font-semibold text-ink">
            Tùy chọn bài kiểm tra
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1 text-muted transition hover:bg-ink/5 hover:text-ink"
            aria-label="Đóng"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          {/* Số lượng câu hỏi */}
          <div className="flex items-center justify-between gap-4 border-b border-ink/10 pb-4">
            <div>
              <label
                htmlFor="test-question-count"
                className="block text-sm font-medium text-ink"
              >
                Số câu hỏi
              </label>
              <p className="text-xs text-muted">Tối đa {maxQuestions} từ</p>
            </div>
            <input
              id="test-question-count"
              type="number"
              min={1}
              max={maxQuestions}
              value={draft.questionCount}
              onChange={(e) =>
                setDraft((prev) => ({
                  ...prev,
                  questionCount: e.target.value,
                }))
              }
              className="w-20 rounded-md border border-ink/20 bg-surface px-3 py-1.5 text-center text-sm font-semibold text-ink outline-none focus:border-ink"
            />
          </div>

          {/* 4 dạng câu hỏi */}
          <div className="space-y-3 border-b border-ink/10 pb-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted">
              Dạng câu hỏi
            </p>

            {[
              {
                key: 'truefalse',
                label: 'Đúng / Sai',
                requiresMulti: true,
              },
              {
                key: 'mcq',
                label: 'Trắc nghiệm (4 đáp án)',
                requiresMulti: true,
              },
              {
                key: 'matching',
                label: 'Ghép thẻ',
                requiresMulti: true,
              },
              {
                key: 'written',
                label: 'Tự luận (Điền từ)',
                requiresMulti: false,
              },
            ].map((row) => {
              const disabled = row.requiresMulti && !canMulti;
              return (
                <div
                  key={row.key}
                  className="flex items-center justify-between gap-3"
                >
                  <span
                    className={`text-sm ${disabled ? 'text-muted' : 'text-ink'}`}
                  >
                    {row.label}
                  </span>
                  <ToggleSwitch
                    checked={Boolean(draft.types[row.key]) && !disabled}
                    disabled={disabled}
                    label={row.label}
                    onChange={() => toggleType(row.key)}
                  />
                </div>
              );
            })}
          </div>

          {/* Định dạng ngôn ngữ trả lời */}
          <div className="space-y-3">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted">
              Định dạng câu hỏi
            </p>

            <div className="flex items-center justify-between gap-3">
              <span className="text-sm text-ink">Trả lời bằng Tiếng Anh</span>
              <ToggleSwitch
                checked={draft.answerInEnglish}
                label="Trả lời bằng Tiếng Anh"
                onChange={() => {
                  setError('');
                  setDraft((prev) => ({
                    ...prev,
                    answerInEnglish: !prev.answerInEnglish,
                  }));
                }}
              />
            </div>

            <div className="flex items-center justify-between gap-3">
              <span className="text-sm text-ink">Trả lời bằng Tiếng Việt</span>
              <ToggleSwitch
                checked={draft.answerInVietnamese}
                label="Trả lời bằng Tiếng Việt"
                onChange={() => {
                  setError('');
                  setDraft((prev) => ({
                    ...prev,
                    answerInVietnamese: !prev.answerInVietnamese,
                  }));
                }}
              />
            </div>
          </div>

          {error && (
            <p className="rounded-md border border-terracotta/40 bg-terracotta/10 px-3 py-2 text-xs font-medium text-terracotta">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-md border border-ink/15 bg-surface px-4 py-2 text-sm font-medium text-ink hover:bg-paper"
            >
              Hủy
            </button>
            <button
              type="submit"
              className="rounded-md bg-terracotta px-4 py-2 text-sm font-medium text-surface hover:bg-terracotta/90"
            >
              Tạo bài kiểm tra mới
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
