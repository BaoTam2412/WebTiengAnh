import { useMemo, useState } from 'react';
import { X } from 'lucide-react';

function unescapeSeparator(value) {
  return value.replace(/\\n/g, '\n').replace(/\\t/g, '\t');
}

const EXAMPLE_PREFIX_REGEX = /^(vd|ví dụ|ex|example)\s*[:.-]\s*/i;

function parseBulkCards(rawText, termSepMode, customTermSep, cardSepMode, customCardSep) {
  if (!rawText.trim()) return [];

  const cardSep =
    cardSepMode === 'newline'
      ? '\n'
      : cardSepMode === 'semicolon'
        ? ';'
        : unescapeSeparator(customCardSep);

  const termSep =
    termSepMode === 'tab'
      ? '\t'
      : termSepMode === 'comma'
        ? ','
        : unescapeSeparator(customTermSep);

  if (!cardSep || !termSep) return [];

  const blocks = rawText.replace(/\r\n/g, '\n').split(cardSep);
  const parsed = [];
  let inExampleSection = false;

  blocks.forEach((block) => {
    const cleaned = block.trim();
    if (!cleaned) return;

    const hasTermSep = cleaned.includes(termSep);

    // Nếu phân tách thẻ theo dòng mới và dòng này không có ký tự phân tách thuật ngữ/định nghĩa
    // => coi như dòng nối tiếp (ví dụ: dòng "VD: ..." hoặc dòng dịch ví dụ) của thẻ ngay trước đó
    if (cardSepMode === 'newline' && !hasTermSep && parsed.length > 0) {
      const lastCard = parsed[parsed.length - 1];
      if (EXAMPLE_PREFIX_REGEX.test(cleaned)) {
        const exampleContent = cleaned.replace(EXAMPLE_PREFIX_REGEX, '').trim();
        lastCard.example = lastCard.example
          ? `${lastCard.example}\n${exampleContent}`
          : exampleContent;
        inExampleSection = true;
      } else if (inExampleSection) {
        lastCard.example = lastCard.example
          ? `${lastCard.example}\n${cleaned}`
          : cleaned;
      } else {
        lastCard.definition = `${lastCard.definition}\n${cleaned}`;
      }
      return;
    }

    const parts = cleaned.split(termSep);
    const term = (parts[0] || '').trim();
    const definition = (parts[1] || '').trim();
    const phonetic = (parts[2] || '').trim();
    const example = (parts[3] || '').trim();

    if (term && definition) {
      parsed.push({ term, definition, phonetic, example });
      inExampleSection = Boolean(example);
    }
  });

  return parsed;
}

export default function BulkImportModal({ isOpen, onClose, onImport }) {
  const [rawText, setRawText] = useState('');
  const [termSepMode, setTermSepMode] = useState('tab'); // 'tab' | 'comma' | 'custom'
  const [customTermSep, setCustomTermSep] = useState(' - ');
  const [cardSepMode, setCardSepMode] = useState('newline'); // 'newline' | 'semicolon' | 'custom'
  const [customCardSep, setCustomCardSep] = useState('\\n\\n');

  const previewCards = useMemo(
    () =>
      parseBulkCards(
        rawText,
        termSepMode,
        customTermSep,
        cardSepMode,
        customCardSep
      ),
    [rawText, termSepMode, customTermSep, cardSepMode, customCardSep]
  );

  if (!isOpen) return null;

  const handleKeyDownTextarea = (e) => {
    if (e.key === 'Tab') {
      e.preventDefault();
      const target = e.target;
      const start = target.selectionStart;
      const end = target.selectionEnd;
      const next = `${rawText.slice(0, start)}\t${rawText.slice(end)}`;
      setRawText(next);
      window.requestAnimationFrame(() => {
        target.selectionStart = start + 1;
        target.selectionEnd = start + 1;
      });
    }
  };

  const handleConfirmImport = () => {
    if (previewCards.length === 0) return;
    onImport(previewCards);
    setRawText('');
    onClose();
  };

  const handleCancel = () => {
    setRawText('');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/45 p-4"
      onClick={handleCancel}
    >
      <div
        className="flex max-h-[90vh] w-full max-w-3xl flex-col rounded-md border border-ink/20 bg-paper"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-ink/15 px-6 py-4">
          <div>
            <h2 className="font-serif text-xl font-semibold text-ink">
              Nhập dữ liệu
            </h2>
            <p className="mt-0.5 text-xs text-muted">
              Chép và dán danh sách từ ở đây (từ Word, Excel, Google Docs...).
            </p>
          </div>
          <button
            type="button"
            onClick={handleCancel}
            className="rounded-md p-1 text-muted transition hover:bg-ink/5 hover:text-ink"
            aria-label="Đóng"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5">
          <textarea
            rows={7}
            value={rawText}
            onChange={(e) => setRawText(e.target.value)}
            onKeyDown={handleKeyDownTextarea}
            placeholder={'Từ 1\tĐịnh nghĩa 1\nTừ 2\tĐịnh nghĩa 2\nTừ 3\tĐịnh nghĩa 3'}
            className="w-full resize-y rounded-md border border-ink/20 bg-surface p-3.5 font-mono text-sm text-ink placeholder:text-muted outline-none focus:border-ink"
          />

          {/* Separator Options (Quizlet-style 2 columns) */}
          <div className="mt-5 grid grid-cols-1 gap-6 sm:grid-cols-2">
            <div>
              <p className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-ink">
                Giữa thuật ngữ và định nghĩa
              </p>
              <div className="space-y-2 text-sm">
                <label className="flex cursor-pointer items-center gap-2 text-ink">
                  <input
                    type="radio"
                    name="term-sep"
                    checked={termSepMode === 'tab'}
                    onChange={() => setTermSepMode('tab')}
                    className="accent-terracotta"
                  />
                  <span>Tab</span>
                </label>

                <label className="flex cursor-pointer items-center gap-2 text-ink">
                  <input
                    type="radio"
                    name="term-sep"
                    checked={termSepMode === 'comma'}
                    onChange={() => setTermSepMode('comma')}
                    className="accent-terracotta"
                  />
                  <span>Phẩy (,)</span>
                </label>

                <div className="flex items-center gap-2">
                  <input
                    type="radio"
                    name="term-sep"
                    checked={termSepMode === 'custom'}
                    onChange={() => setTermSepMode('custom')}
                    className="accent-terracotta"
                  />
                  <input
                    type="text"
                    value={customTermSep}
                    onFocus={() => setTermSepMode('custom')}
                    onChange={(e) => {
                      setTermSepMode('custom');
                      setCustomTermSep(e.target.value);
                    }}
                    placeholder="Tùy chỉnh (vd: - hoặc :)"
                    className="w-44 rounded-md border border-ink/15 bg-surface px-2.5 py-1 text-xs text-ink outline-none focus:border-ink"
                  />
                </div>
              </div>
            </div>

            <div>
              <p className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-ink">
                Giữa các thẻ
              </p>
              <div className="space-y-2 text-sm">
                <label className="flex cursor-pointer items-center gap-2 text-ink">
                  <input
                    type="radio"
                    name="card-sep"
                    checked={cardSepMode === 'newline'}
                    onChange={() => setCardSepMode('newline')}
                    className="accent-terracotta"
                  />
                  <span>Dòng mới</span>
                </label>

                <label className="flex cursor-pointer items-center gap-2 text-ink">
                  <input
                    type="radio"
                    name="card-sep"
                    checked={cardSepMode === 'semicolon'}
                    onChange={() => setCardSepMode('semicolon')}
                    className="accent-terracotta"
                  />
                  <span>Chấm phẩy (;)</span>
                </label>

                <div className="flex items-center gap-2">
                  <input
                    type="radio"
                    name="card-sep"
                    checked={cardSepMode === 'custom'}
                    onChange={() => setCardSepMode('custom')}
                    className="accent-terracotta"
                  />
                  <input
                    type="text"
                    value={customCardSep}
                    onFocus={() => setCardSepMode('custom')}
                    onChange={(e) => {
                      setCardSepMode('custom');
                      setCustomCardSep(e.target.value);
                    }}
                    placeholder="Tùy chỉnh (vd: \n\n)"
                    className="w-44 rounded-md border border-ink/15 bg-surface px-2.5 py-1 text-xs text-ink outline-none focus:border-ink"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Live Preview */}
          <div className="mt-6 border-t border-ink/15 pt-4">
            <div className="mb-2.5 flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted">
                Xem trước ({previewCards.length} thẻ)
              </p>
              {rawText.trim() && previewCards.length === 0 && (
                <span className="text-xs text-terracotta">
                  Chưa tách được thẻ nào — kiểm tra lại ký tự phân tách.
                </span>
              )}
            </div>

            {previewCards.length > 0 ? (
              <div className="max-h-48 divide-y divide-ink/10 overflow-y-auto rounded-md border border-ink/15 bg-surface">
                {previewCards.map((item, idx) => (
                  <div
                    key={`${item.term}-${idx}`}
                    className="grid grid-cols-1 gap-2 px-3.5 py-2.5 text-sm sm:grid-cols-2"
                  >
                    <div className="flex items-baseline gap-2">
                      <span className="text-xs text-muted">{idx + 1}.</span>
                      <span className="font-serif font-semibold text-ink">
                        {item.term}
                      </span>
                      {item.phonetic && (
                        <span className="text-xs text-muted">
                          {item.phonetic}
                        </span>
                      )}
                    </div>
                    <div className="space-y-1">
                      <div className="whitespace-pre-line text-ink">
                        {item.definition}
                      </div>
                      {item.example && (
                        <div className="whitespace-pre-line border-l-2 border-ink/15 pl-2 text-xs italic text-muted">
                          VD: {item.example}
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="rounded-md border border-dashed border-ink/15 bg-surface/60 px-4 py-5 text-center text-xs text-muted">
                Dán dữ liệu vào ô phía trên để xem trước danh sách thẻ sẽ nhập.
              </p>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2.5 border-t border-ink/15 px-6 py-4">
          <button
            type="button"
            onClick={handleCancel}
            className="rounded-md border border-ink/15 bg-surface px-4 py-2 text-sm font-medium text-ink transition hover:bg-paper"
          >
            Hủy nhập
          </button>
          <button
            type="button"
            onClick={handleConfirmImport}
            disabled={previewCards.length === 0}
            className="rounded-md bg-terracotta px-5 py-2 text-sm font-medium text-surface transition hover:bg-terracotta/90 disabled:cursor-not-allowed disabled:opacity-40"
          >
            Nhập{previewCards.length > 0 ? ` (${previewCards.length} thẻ)` : ''}
          </button>
        </div>
      </div>
    </div>
  );
}
