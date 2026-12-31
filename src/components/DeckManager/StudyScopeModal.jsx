import { useEffect, useMemo, useState } from 'react';
import {
  BookOpenCheck,
  CalendarClock,
  CheckSquare,
  Layers,
  ListChecks,
  Search,
  X,
} from 'lucide-react';
import { formatNextReviewLabel, getDeckDueCounts, isCardDue } from '../../utils/srs';

export default function StudyScopeModal({
  isOpen,
  mode, // 'learn' | 'flashcard'
  deck,
  onClose,
  onStart,
}) {
  const [selectedScope, setSelectedScope] = useState('due');
  const [customIds, setCustomIds] = useState(() => new Set());
  const [searchQuery, setSearchQuery] = useState('');

  const { dueCount, unmasteredCount } = useMemo(
    () => getDeckDueCounts(deck?.cards || []),
    [deck?.cards]
  );

  useEffect(() => {
    if (!isOpen || !deck) return;
    setSelectedScope(dueCount > 0 ? 'due' : 'all');
    setCustomIds(new Set());
    setSearchQuery('');
  }, [isOpen, deck, dueCount]);

  const filteredCards = useMemo(() => {
    const cards = deck?.cards || [];
    const q = searchQuery.trim().toLowerCase();
    if (!q) return cards;
    return cards.filter(
      (c) =>
        c.term.toLowerCase().includes(q) ||
        c.definition.toLowerCase().includes(q)
    );
  }, [deck?.cards, searchQuery]);

  if (!isOpen || !deck) return null;

  const totalCount = deck.cards.length;
  const isLearn = mode === 'learn';

  const toggleCustomId = (cardId) => {
    setCustomIds((prev) => {
      const next = new Set(prev);
      if (next.has(cardId)) next.delete(cardId);
      else next.add(cardId);
      return next;
    });
  };

  const selectDueCustom = () => {
    const dueIds = deck.cards.filter((c) => isCardDue(c)).map((c) => c.id);
    setCustomIds(new Set(dueIds));
  };

  const getSelectedCardIds = () => {
    if (selectedScope === 'due') {
      return deck.cards.filter((c) => isCardDue(c)).map((c) => c.id);
    }
    if (selectedScope === 'unmastered') {
      return deck.cards
        .filter((c) => (c.status || 'new') !== 'mastered')
        .map((c) => c.id);
    }
    if (selectedScope === 'custom') {
      return deck.cards
        .filter((c) => customIds.has(c.id))
        .map((c) => c.id);
    }
    return deck.cards.map((c) => c.id);
  };

  const targetIds = getSelectedCardIds();
  const canStart = targetIds.length > 0;

  const handleConfirm = () => {
    if (!canStart) return;
    onStart({
      mode,
      scope: selectedScope,
      cardIds: selectedScope === 'all' ? null : targetIds,
    });
  };

  const scopeOptions = [
    {
      id: 'due',
      icon: CalendarClock,
      title: `Cần ôn hôm nay (${dueCount} từ)`,
      desc:
        dueCount > 0
          ? 'Lặp lại ngắt quãng: chỉ ôn các từ đến hạn & từ chưa học'
          : 'Bạn đã ôn hết các từ đến hạn hôm nay',
      disabled: dueCount === 0,
      accent: 'text-terracotta',
    },
    {
      id: 'unmastered',
      icon: ListChecks,
      title: `Chỉ từ chưa thuộc (${unmasteredCount} từ)`,
      desc:
        unmasteredCount > 0
          ? 'Tập trung vào các từ Chưa học và Cần học lại'
          : 'Bạn đã đánh dấu thuộc tất cả các từ trong bộ này',
      disabled: unmasteredCount === 0,
      accent: 'text-sage',
    },
    {
      id: 'custom',
      icon: CheckSquare,
      title: `Tự chọn từ muốn học${customIds.size > 0 ? ` (${customIds.size} từ)` : ''}`,
      desc: 'Tick chọn chính xác vài từ bạn muốn ôn riêng lúc này',
      disabled: false,
      accent: 'text-ink',
    },
    {
      id: 'all',
      icon: isLearn ? BookOpenCheck : Layers,
      title: `Toàn bộ bộ thẻ (${totalCount} từ)`,
      desc: 'Học lại từ đầu tới cuối toàn bộ bộ thẻ',
      disabled: totalCount === 0,
      accent: 'text-ink',
    },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/45 p-4"
      onClick={onClose}
    >
      <div
        className="flex max-h-[90vh] w-full max-w-lg flex-col rounded-md border border-ink/20 bg-paper"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-ink/15 px-5 py-4">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-muted">
              {isLearn ? 'Chế độ Học' : 'Thẻ ghi nhớ'}
            </p>
            <h2 className="mt-0.5 font-serif text-xl font-semibold text-ink">
              Chọn phạm vi ôn tập
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1 text-muted transition hover:bg-ink/5 hover:text-ink"
            aria-label="Đóng"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 py-4">
          <div className="space-y-2.5">
            {scopeOptions.map((opt) => {
              const Icon = opt.icon;
              const isSelected = selectedScope === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  disabled={opt.disabled}
                  onClick={() => setSelectedScope(opt.id)}
                  className={`flex w-full items-start gap-3 rounded-md border px-4 py-3 text-left transition disabled:cursor-not-allowed disabled:opacity-45 ${
                    isSelected
                      ? 'border-ink bg-surface'
                      : 'border-ink/15 bg-surface/60 hover:border-ink/40'
                  }`}
                >
                  <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${opt.accent}`} />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-ink">{opt.title}</p>
                    <p className="mt-0.5 text-xs text-muted">{opt.desc}</p>
                  </div>
                  <span
                    className={`mt-1 h-4 w-4 shrink-0 rounded-full border ${
                      isSelected
                        ? 'border-terracotta bg-terracotta'
                        : 'border-ink/25 bg-paper'
                    }`}
                  />
                </button>
              );
            })}
          </div>

          {/* Custom word picker */}
          {selectedScope === 'custom' && (
            <div className="mt-4 rounded-md border border-ink/15 bg-surface p-3.5">
              <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Tìm từ để chọn..."
                    className="w-full rounded-md border border-ink/15 bg-paper py-1.5 pl-8 pr-2.5 text-xs text-ink placeholder:text-muted outline-none focus:border-ink"
                  />
                </div>
                <div className="flex items-center gap-1.5 text-xs">
                  {dueCount > 0 && (
                    <button
                      type="button"
                      onClick={selectDueCustom}
                      className="rounded-sm border border-ink/15 bg-paper px-2 py-1 font-medium text-ink hover:border-ink/40"
                    >
                      Chọn từ đến hạn
                    </button>
                  )}
                  {customIds.size > 0 && (
                    <button
                      type="button"
                      onClick={() => setCustomIds(new Set())}
                      className="rounded-sm border border-ink/15 bg-paper px-2 py-1 text-muted hover:text-ink"
                    >
                      Bỏ chọn
                    </button>
                  )}
                </div>
              </div>

              <div className="max-h-52 divide-y divide-ink/10 overflow-y-auto">
                {filteredCards.map((card) => {
                  const checked = customIds.has(card.id);
                  const reviewMeta = formatNextReviewLabel(card);
                  return (
                    <label
                      key={card.id}
                      className="flex cursor-pointer items-center justify-between gap-3 py-2 text-sm"
                    >
                      <span className="flex min-w-0 items-center gap-2.5">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleCustomId(card.id)}
                          className="h-4 w-4 shrink-0 accent-terracotta"
                        />
                        <span className="min-w-0">
                          <span className="block truncate font-serif font-semibold text-ink">
                            {card.term}
                          </span>
                          <span className="block truncate text-xs text-muted">
                            {card.definition}
                          </span>
                        </span>
                      </span>
                      <span
                        className={`shrink-0 text-[11px] font-medium ${
                          reviewMeta.tone === 'terracotta'
                            ? 'text-terracotta'
                            : reviewMeta.tone === 'sage'
                              ? 'text-sage'
                              : 'text-muted'
                        }`}
                      >
                        {reviewMeta.label}
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2 border-t border-ink/15 px-5 py-3.5">
          <button
            type="button"
            onClick={onClose}
            className="rounded-md border border-ink/15 bg-surface px-4 py-2 text-sm font-medium text-ink hover:bg-paper"
          >
            Hủy
          </button>
          <button
            type="button"
            disabled={!canStart}
            onClick={handleConfirm}
            className="rounded-md bg-terracotta px-5 py-2 text-sm font-medium text-surface transition hover:bg-terracotta/90 disabled:cursor-not-allowed disabled:opacity-40"
          >
            Bắt đầu{canStart ? ` (${targetIds.length} từ)` : ''}
          </button>
        </div>
      </div>
    </div>
  );
}
