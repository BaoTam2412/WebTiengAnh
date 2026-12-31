import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpenCheck,
  CalendarClock,
  Check,
  CheckSquare,
  ClipboardCheck,
  FileUp,
  Layers,
  Pencil,
  Plus,
  Search,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import { speakEnglish } from '../../utils/speech';
import { formatNextReviewLabel, getDeckDueCounts, isCardDue } from '../../utils/srs';
import BulkImportModal from './BulkImportModal';
import StudyScopeModal from './StudyScopeModal';

const STATUS_META = {
  mastered: {
    label: 'Đã thuộc',
    className: 'border-sage/30 bg-sage/10 text-sage',
  },
  learning: {
    label: 'Cần học lại',
    className: 'border-terracotta/30 bg-terracotta/10 text-terracotta',
  },
  new: {
    label: 'Chưa học',
    className: 'border-ink/15 bg-paper text-muted',
  },
};

const EMPTY_CARD_FORM = {
  term: '',
  phonetic: '',
  definition: '',
  example: '',
};

function AutoResizeTextarea({ value, onChange, onKeyDown, placeholder, className }) {
  const ref = useRef(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight}px`;
  }, [value]);

  return (
    <textarea
      ref={ref}
      rows={1}
      value={value}
      onChange={onChange}
      onKeyDown={onKeyDown}
      placeholder={placeholder}
      className={`resize-none overflow-hidden leading-relaxed ${className}`}
    />
  );
}

function handleMultilineKeyDown(e, value, onUpdate) {
  if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
    e.preventDefault();
    const target = e.target;
    const start = target.selectionStart ?? value.length;
    const end = target.selectionEnd ?? value.length;
    const next = `${value.slice(0, start)}\n${value.slice(end)}`;
    onUpdate(next);
    window.requestAnimationFrame(() => {
      target.selectionStart = start + 1;
      target.selectionEnd = start + 1;
    });
  }
}

export default function DeckDetail({
  deck,
  onBack,
  onStartFlashcard,
  onStartLearn,
  onStartTest,
  onEditDeck,
  onDeleteDeck,
  onAddCard,
  onBulkAddCards,
  onUpdateCard,
  onDeleteCard,
  onBulkDeleteCards,
}) {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [showAddForm, setShowAddForm] = useState(false);
  const [showImportModal, setShowImportModal] = useState(false);
  const [isSelectMode, setIsSelectMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState(() => new Set());
  const [newCard, setNewCard] = useState(EMPTY_CARD_FORM);
  const [addError, setAddError] = useState('');

  const [editingCardId, setEditingCardId] = useState(null);
  const [editCardForm, setEditCardForm] = useState(EMPTY_CARD_FORM);
  const [editError, setEditError] = useState('');

  const [comingSoonMsg, setComingSoonMsg] = useState('');
  const [scopeModalMode, setScopeModalMode] = useState(null); // 'learn' | 'flashcard' | null

  const { dueCount } = useMemo(
    () => getDeckDueCounts(deck.cards),
    [deck.cards]
  );

  const filteredCards = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return deck.cards.filter((card) => {
      if (statusFilter === 'due') {
        if (!isCardDue(card)) return false;
      } else if (statusFilter !== 'all' && (card.status || 'new') !== statusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        card.term.toLowerCase().includes(q) ||
        (card.phonetic || '').toLowerCase().includes(q) ||
        card.definition.toLowerCase().includes(q) ||
        (card.example || '').toLowerCase().includes(q)
      );
    });
  }, [deck.cards, searchQuery, statusFilter]);

  const masteredCount = deck.cards.filter((c) => c.status === 'mastered').length;

  const visibleIds = useMemo(
    () => filteredCards.map((c) => c.id),
    [filteredCards]
  );

  const allVisibleSelected =
    visibleIds.length > 0 && visibleIds.every((id) => selectedIds.has(id));

  const toggleSelectMode = () => {
    setIsSelectMode((prev) => {
      if (prev) setSelectedIds(new Set());
      return !prev;
    });
    setEditingCardId(null);
  };

  const toggleSelectCard = (cardId) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(cardId)) {
        next.delete(cardId);
      } else {
        next.add(cardId);
      }
      return next;
    });
  };

  const toggleSelectAllVisible = () => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (allVisibleSelected) {
        visibleIds.forEach((id) => next.delete(id));
      } else {
        visibleIds.forEach((id) => next.add(id));
      }
      return next;
    });
  };

  const handleConfirmBulkDelete = () => {
    if (selectedIds.size === 0) return;
    const deleted = onBulkDeleteCards(deck.id, Array.from(selectedIds));
    if (deleted) {
      setSelectedIds(new Set());
      setIsSelectMode(false);
    }
  };

  const handleStudySelectedCards = () => {
    if (selectedIds.size === 0) return;
    const orderedIds = deck.cards
      .filter((c) => selectedIds.has(c.id))
      .map((c) => c.id);
    if (orderedIds.length === 0) return;
    onStartLearn({ scope: 'custom', cardIds: orderedIds });
  };

  const handleQuickStudyDue = () => {
    const dueIds = deck.cards.filter((c) => isCardDue(c)).map((c) => c.id);
    if (dueIds.length === 0) return;
    onStartLearn({ scope: 'due', cardIds: dueIds });
  };

  const handleTriggerMode = (modeName, stageLabel) => {
    setComingSoonMsg(`Chế độ "${modeName}" sẽ làm ở ${stageLabel}.`);
    window.clearTimeout(window.__comingSoonTimer);
    window.__comingSoonTimer = window.setTimeout(() => {
      setComingSoonMsg('');
    }, 3500);
  };

  const handleAddSubmit = (e) => {
    e.preventDefault();
    if (!newCard.term.trim() || !newCard.definition.trim()) {
      setAddError('Nhập đủ từ tiếng Anh và nghĩa tiếng Việt.');
      return;
    }
    onAddCard(deck.id, {
      term: newCard.term.trim(),
      phonetic: newCard.phonetic.trim(),
      definition: newCard.definition.trim(),
      example: newCard.example.trim(),
    });
    setNewCard(EMPTY_CARD_FORM);
    setAddError('');
    setShowAddForm(false);
  };

  const startEditCard = (card) => {
    setEditingCardId(card.id);
    setEditCardForm({
      term: card.term || '',
      phonetic: card.phonetic || '',
      definition: card.definition || '',
      example: card.example || '',
    });
    setEditError('');
  };

  const handleSaveEditCard = (cardId) => {
    if (!editCardForm.term.trim() || !editCardForm.definition.trim()) {
      setEditError('Không được để trống từ tiếng Anh hoặc nghĩa tiếng Việt.');
      return;
    }
    onUpdateCard(deck.id, cardId, {
      term: editCardForm.term.trim(),
      phonetic: editCardForm.phonetic.trim(),
      definition: editCardForm.definition.trim(),
      example: editCardForm.example.trim(),
    });
    setEditingCardId(null);
    setEditError('');
  };

  return (
    <main className="mx-auto max-w-5xl px-5 py-8 sm:px-8 lg:py-10">
      {/* Deck Header */}
      <section className="mb-8 border-b border-ink/15 pb-7">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
            <span className="rounded-sm border border-ink/15 bg-surface px-2 py-0.5 font-medium text-ink">
              {deck.category || 'Khác'}
            </span>
            <span>•</span>
            <span>
              {deck.cards.length} từ • Đã thuộc {masteredCount}
            </span>
            {deck.cards.length > 0 && (
              <>
                <span>•</span>
                <span
                  className={
                    dueCount > 0
                      ? 'font-medium text-terracotta'
                      : 'font-medium text-sage'
                  }
                >
                  {dueCount > 0
                    ? `Cần ôn hôm nay: ${dueCount} từ`
                    : 'Đã xong lịch ôn hôm nay'}
                </span>
              </>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onEditDeck(deck)}
              className="inline-flex items-center gap-1.5 rounded-md border border-ink/15 bg-surface px-3 py-1.5 text-sm font-medium text-ink transition hover:border-ink/40"
            >
              <Pencil className="h-3.5 w-3.5" />
              <span>Sửa bộ thẻ</span>
            </button>
            <button
              type="button"
              onClick={() => onDeleteDeck(deck)}
              className="inline-flex items-center gap-1.5 rounded-md border border-terracotta/30 bg-surface px-3 py-1.5 text-sm font-medium text-terracotta transition hover:bg-terracotta/10"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Xóa</span>
            </button>
          </div>
        </div>

        <h1 className="mt-3 font-serif text-3xl font-semibold tracking-tight text-ink">
          {deck.title}
        </h1>
        {deck.description && (
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted">
            {deck.description}
          </p>
        )}

        {/* Thanh nhắc lịch ôn lặp lại ngắt quãng */}
        {deck.cards.length > 0 && dueCount > 0 && (
          <div className="mt-5 flex flex-col justify-between gap-3 rounded-md border border-terracotta/35 bg-surface px-4 py-3 sm:flex-row sm:items-center">
            <div className="flex items-start gap-2.5">
              <CalendarClock className="mt-0.5 h-4 w-4 shrink-0 text-terracotta" />
              <div>
                <p className="text-sm font-medium text-ink">
                  Hôm nay có {dueCount} / {deck.cards.length} từ cần ôn lại
                </p>
                <p className="text-xs text-muted">
                  Bấm để chỉ học đúng {dueCount} từ đến hạn, không phải học lại
                  cả bộ.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleQuickStudyDue}
              className="shrink-0 rounded-md bg-terracotta px-4 py-2 text-xs font-medium text-surface transition hover:bg-terracotta/90"
            >
              Ôn ngay {dueCount} từ
            </button>
          </div>
        )}

        {/* Mode Buttons */}
        <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <button
            type="button"
            onClick={() => {
              if (deck.cards.length === 0) {
                setComingSoonMsg('Thêm ít nhất 1 từ vựng để bắt đầu học Thẻ ghi nhớ.');
                return;
              }
              setScopeModalMode('flashcard');
            }}
            className="flex items-center gap-3 rounded-md border border-ink/15 bg-surface px-4 py-3 text-left transition hover:border-ink"
          >
            <Layers className="h-4 w-4 shrink-0 text-terracotta" />
            <div>
              <p className="text-sm font-semibold text-ink">Thẻ ghi nhớ</p>
              <p className="text-xs text-muted">Chọn từ cần ôn hoặc cả bộ</p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              if (deck.cards.length === 0) {
                setComingSoonMsg('Thêm ít nhất 1 từ vựng để bắt đầu chế độ Học.');
                return;
              }
              setScopeModalMode('learn');
            }}
            className="flex items-center gap-3 rounded-md border border-ink/15 bg-surface px-4 py-3 text-left transition hover:border-ink"
          >
            <BookOpenCheck className="h-4 w-4 shrink-0 text-sage" />
            <div>
              <p className="text-sm font-semibold text-ink">Học</p>
              <p className="text-xs text-muted">Lặp lại ngắt quãng & tùy chọn từ</p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              if (deck.cards.length === 0) {
                setComingSoonMsg('Thêm ít nhất 1 từ vựng để bắt đầu bài Kiểm tra.');
                return;
              }
              onStartTest();
            }}
            className="flex items-center gap-3 rounded-md border border-ink/15 bg-surface px-4 py-3 text-left transition hover:border-ink"
          >
            <ClipboardCheck className="h-4 w-4 shrink-0 text-ink" />
            <div>
              <p className="text-sm font-semibold text-ink">Kiểm tra</p>
              <p className="text-xs text-muted">Bài test ngẫu nhiên & chấm điểm</p>
            </div>
          </button>
        </div>

        {comingSoonMsg && (
          <p className="mt-3 rounded-md border border-ink/15 bg-surface px-3.5 py-2 text-xs text-ink">
            {comingSoonMsg}
          </p>
        )}
      </section>

      {/* Cards Section Header */}
      <section className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-serif text-xl font-semibold text-ink">
          Từ vựng ({deck.cards.length})
        </h2>

        <div className="flex flex-wrap items-center gap-2">
          {deck.cards.length > 0 && (
            <button
              type="button"
              onClick={toggleSelectMode}
              className={`inline-flex items-center gap-1.5 rounded-md border px-3.5 py-2 text-sm font-medium transition ${
                isSelectMode
                  ? 'border-ink bg-ink text-surface'
                  : 'border-ink/15 bg-surface text-ink hover:border-ink/40'
              }`}
            >
              <CheckSquare className="h-4 w-4" />
              <span>{isSelectMode ? 'Xong' : 'Chọn nhiều'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setShowImportModal(true)}
            className="inline-flex items-center gap-1.5 rounded-md border border-ink/15 bg-surface px-3.5 py-2 text-sm font-medium text-ink transition hover:border-ink/40"
          >
            <FileUp className="h-4 w-4" />
            <span>+ Nhập</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setShowAddForm((prev) => !prev);
              setAddError('');
            }}
            className="inline-flex items-center gap-1.5 rounded-md bg-terracotta px-3.5 py-2 text-sm font-medium text-surface transition hover:bg-terracotta/90"
          >
            {showAddForm ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
            <span>{showAddForm ? 'Đóng' : 'Thêm từ mới'}</span>
          </button>
        </div>
      </section>

      {/* Add Card Form */}
      {showAddForm && (
        <form
          onSubmit={handleAddSubmit}
          className="mb-6 rounded-md border border-ink/25 bg-surface p-5"
        >
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="space-y-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted">
                Mặt trước (Tiếng Anh)
              </p>
              <div>
                <label className="mb-1 block text-xs font-medium text-ink">
                  Từ tiếng Anh *
                </label>
                <input
                  type="text"
                  value={newCard.term}
                  onChange={(e) =>
                    setNewCard((prev) => ({ ...prev, term: e.target.value }))
                  }
                  placeholder="Gõ từ tiếng Anh"
                  className="w-full rounded-md border border-ink/15 bg-paper px-3 py-2 text-sm text-ink placeholder:text-muted outline-none focus:border-ink"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-ink">
                  Phiên âm
                </label>
                <input
                  type="text"
                  value={newCard.phonetic}
                  onChange={(e) =>
                    setNewCard((prev) => ({ ...prev, phonetic: e.target.value }))
                  }
                  placeholder="Ví dụ: /əˈkɒm.ə.deɪt/"
                  className="w-full rounded-md border border-ink/15 bg-paper px-3 py-2 text-sm text-ink placeholder:text-muted outline-none focus:border-ink"
                />
              </div>
            </div>

            <div className="space-y-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted">
                Mặt sau (Tiếng Việt)
              </p>
              <div>
                <label className="mb-1 block text-xs font-medium text-ink">
                  Nghĩa tiếng Việt *
                </label>
                <AutoResizeTextarea
                  value={newCard.definition}
                  onChange={(e) =>
                    setNewCard((prev) => ({
                      ...prev,
                      definition: e.target.value,
                    }))
                  }
                  onKeyDown={(e) =>
                    handleMultilineKeyDown(e, newCard.definition, (next) =>
                      setNewCard((prev) => ({ ...prev, definition: next }))
                    )
                  }
                  placeholder="Gõ nghĩa tiếng Việt (Ctrl + Enter để xuống dòng)"
                  className="block w-full rounded-md border border-ink/15 bg-paper px-3 py-2 text-sm text-ink placeholder:text-muted outline-none focus:border-ink"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-ink">
                  Câu ví dụ
                </label>
                <AutoResizeTextarea
                  value={newCard.example}
                  onChange={(e) =>
                    setNewCard((prev) => ({ ...prev, example: e.target.value }))
                  }
                  onKeyDown={(e) =>
                    handleMultilineKeyDown(e, newCard.example, (next) =>
                      setNewCard((prev) => ({ ...prev, example: next }))
                    )
                  }
                  placeholder="Gõ câu ví dụ tiếng Anh (tùy chọn, Ctrl + Enter để xuống dòng)"
                  className="block w-full rounded-md border border-ink/15 bg-paper px-3 py-2 text-sm text-ink placeholder:text-muted outline-none focus:border-ink"
                />
              </div>
            </div>
          </div>

          {addError && (
            <p className="mt-3 text-xs font-medium text-terracotta">{addError}</p>
          )}

          <div className="mt-4 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                setShowAddForm(false);
                setAddError('');
              }}
              className="rounded-md border border-ink/15 px-3.5 py-1.5 text-sm font-medium text-ink hover:bg-paper"
            >
              Hủy
            </button>
            <button
              type="submit"
              className="rounded-md bg-ink px-4 py-1.5 text-sm font-medium text-surface hover:bg-ink/90"
            >
              Lưu từ
            </button>
          </div>
        </form>
      )}

      {/* Search & Filter */}
      {deck.cards.length > 0 && (
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 sm:max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Lọc từ trong bộ này..."
              className="w-full rounded-md border border-ink/15 bg-surface py-1.5 pl-9 pr-3 text-sm text-ink placeholder:text-muted outline-none focus:border-ink"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { id: 'all', label: 'Tất cả' },
              { id: 'due', label: `Cần ôn hôm nay (${dueCount})` },
              { id: 'mastered', label: 'Đã thuộc' },
              { id: 'learning', label: 'Cần học lại' },
              { id: 'new', label: 'Chưa học' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={`rounded-md border px-2.5 py-1 text-xs font-medium transition ${
                  statusFilter === tab.id
                    ? tab.id === 'due'
                      ? 'border-terracotta bg-terracotta text-surface'
                      : 'border-ink bg-ink text-surface'
                    : 'border-ink/15 bg-surface text-muted hover:text-ink'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Bulk Select Action Bar */}
      {isSelectMode && filteredCards.length > 0 && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-md border border-ink/25 bg-surface px-4 py-2.5">
          <label className="flex cursor-pointer items-center gap-2.5 text-sm font-medium text-ink">
            <input
              type="checkbox"
              checked={allVisibleSelected}
              onChange={toggleSelectAllVisible}
              className="h-4 w-4 cursor-pointer accent-terracotta"
            />
            <span>
              Chọn tất cả ({filteredCards.length})
              {selectedIds.size > 0 ? ` • Đã chọn ${selectedIds.size}` : ''}
            </span>
          </label>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={toggleSelectMode}
              className="rounded-md border border-ink/15 bg-paper px-3 py-1.5 text-xs font-medium text-ink hover:border-ink/40"
            >
              Hủy
            </button>
            <button
              type="button"
              onClick={handleStudySelectedCards}
              disabled={selectedIds.size === 0}
              className="inline-flex items-center gap-1.5 rounded-md bg-sage px-3.5 py-1.5 text-xs font-medium text-surface transition hover:bg-sage/90 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <BookOpenCheck className="h-3.5 w-3.5" />
              <span>
                Học đã chọn{selectedIds.size > 0 ? ` (${selectedIds.size})` : ''}
              </span>
            </button>
            <button
              type="button"
              onClick={handleConfirmBulkDelete}
              disabled={selectedIds.size === 0}
              className="inline-flex items-center gap-1.5 rounded-md bg-terracotta px-3.5 py-1.5 text-xs font-medium text-surface transition hover:bg-terracotta/90 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>
                Xóa đã chọn{selectedIds.size > 0 ? ` (${selectedIds.size})` : ''}
              </span>
            </button>
          </div>
        </div>
      )}

      {/* Dictionary-style Flat Card List */}
      {filteredCards.length > 0 ? (
        <div className="divide-y divide-ink/15 rounded-md border border-ink/15 bg-surface">
          {filteredCards.map((card, index) => {
            const isEditing = editingCardId === card.id;
            const statusInfo = STATUS_META[card.status || 'new'] || STATUS_META.new;

            if (isEditing) {
              return (
                <div key={card.id} className="bg-paper/60 p-4 sm:p-5">
                  <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                    <div className="space-y-2">
                      <input
                        type="text"
                        value={editCardForm.term}
                        onChange={(e) =>
                          setEditCardForm((p) => ({ ...p, term: e.target.value }))
                        }
                        placeholder="Gõ từ tiếng Anh"
                        className="w-full rounded-md border border-ink/15 bg-surface px-3 py-1.5 text-sm font-medium text-ink outline-none focus:border-ink"
                      />
                      <input
                        type="text"
                        value={editCardForm.phonetic}
                        onChange={(e) =>
                          setEditCardForm((p) => ({
                            ...p,
                            phonetic: e.target.value,
                          }))
                        }
                        placeholder="Phiên âm"
                        className="w-full rounded-md border border-ink/15 bg-surface px-3 py-1.5 text-sm text-muted outline-none focus:border-ink"
                      />
                    </div>
                    <div className="space-y-2">
                      <AutoResizeTextarea
                        value={editCardForm.definition}
                        onChange={(e) =>
                          setEditCardForm((p) => ({
                            ...p,
                            definition: e.target.value,
                          }))
                        }
                        onKeyDown={(e) =>
                          handleMultilineKeyDown(
                            e,
                            editCardForm.definition,
                            (next) =>
                              setEditCardForm((p) => ({
                                ...p,
                                definition: next,
                              }))
                          )
                        }
                        placeholder="Gõ nghĩa tiếng Việt (Ctrl + Enter để xuống dòng)"
                        className="block w-full rounded-md border border-ink/15 bg-surface px-3 py-1.5 text-sm text-ink outline-none focus:border-ink"
                      />
                      <AutoResizeTextarea
                        value={editCardForm.example}
                        onChange={(e) =>
                          setEditCardForm((p) => ({
                            ...p,
                            example: e.target.value,
                          }))
                        }
                        onKeyDown={(e) =>
                          handleMultilineKeyDown(
                            e,
                            editCardForm.example,
                            (next) =>
                              setEditCardForm((p) => ({ ...p, example: next }))
                          )
                        }
                        placeholder="Câu ví dụ (Ctrl + Enter để xuống dòng)"
                        className="block w-full rounded-md border border-ink/15 bg-surface px-3 py-1.5 text-sm text-muted outline-none focus:border-ink"
                      />
                    </div>
                  </div>
                  {editError && (
                    <p className="mt-2 text-xs text-terracotta">{editError}</p>
                  )}
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] text-muted">
                      Mẹo: Nhấn Enter hoặc Ctrl + Enter trong ô nghĩa / ví dụ để xuống dòng
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingCardId(null);
                          setEditError('');
                        }}
                        className="rounded-md border border-ink/15 bg-surface px-3 py-1 text-xs font-medium text-ink hover:bg-paper"
                      >
                        Hủy
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSaveEditCard(card.id)}
                        className="inline-flex items-center gap-1 rounded-md bg-sage px-3 py-1 text-xs font-medium text-surface hover:bg-sage/90"
                      >
                        <Check className="h-3.5 w-3.5" />
                        <span>Lưu</span>
                      </button>
                    </div>
                  </div>
                </div>
              );
            }

            const isSelected = selectedIds.has(card.id);

            return (
              <div
                key={card.id}
                onClick={isSelectMode ? () => toggleSelectCard(card.id) : undefined}
                className={`flex flex-col gap-4 p-4 sm:p-5 md:flex-row md:items-start ${
                  isSelectMode
                    ? isSelected
                      ? 'cursor-pointer bg-terracotta/5'
                      : 'cursor-pointer hover:bg-paper/60'
                    : ''
                }`}
              >
                {/* Front: English Term (Serif) + Phonetic */}
                <div className="flex-1 md:max-w-[36%] md:border-r md:border-ink/10 md:pr-5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-3">
                      {isSelectMode && (
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => toggleSelectCard(card.id)}
                          onClick={(e) => e.stopPropagation()}
                          aria-label={`Chọn ${card.term}`}
                          className="mt-1.5 h-4 w-4 shrink-0 cursor-pointer accent-terracotta"
                        />
                      )}
                      <div>
                        <div className="flex items-baseline gap-2">
                          <span className="text-xs text-muted">{index + 1}.</span>
                          <h3 className="font-serif text-xl font-semibold text-ink">
                            {card.term}
                          </h3>
                        </div>
                        {card.phonetic && (
                          <p className="mt-0.5 text-xs text-muted">
                            {card.phonetic}
                          </p>
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        speakEnglish(card.term);
                      }}
                      className="shrink-0 rounded-md border border-ink/15 bg-paper p-1.5 text-ink transition hover:border-terracotta hover:text-terracotta"
                      title="Nghe phát âm"
                      aria-label={`Phát âm ${card.term}`}
                    >
                      <Volume2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {/* Back: Vietnamese Meaning + Example */}
                <div className="flex flex-1 flex-col justify-between gap-3 md:flex-row md:items-start">
                  <div className="flex-1">
                    <p className="whitespace-pre-line text-sm font-medium leading-relaxed text-ink">
                      {card.definition}
                    </p>
                    {card.example && (
                      <div className="mt-2 flex items-start gap-2 border-l-2 border-ink/15 pl-3">
                        <p className="flex-1 whitespace-pre-line text-xs italic leading-relaxed text-muted">
                          {card.example}
                        </p>
                        <button
                          type="button"
                          onClick={() => speakEnglish(card.example, 0.92)}
                          className="shrink-0 rounded-sm p-1 text-muted transition hover:text-terracotta"
                          title="Nghe câu ví dụ"
                        >
                          <Volume2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Status + SRS Schedule + Actions */}
                  <div className="flex items-center justify-between gap-2 md:flex-col md:items-end">
                    {(() => {
                      const reviewMeta = formatNextReviewLabel(card);
                      const badgeStyle =
                        reviewMeta.tone === 'terracotta'
                          ? 'border-terracotta/30 bg-terracotta/10 text-terracotta'
                          : reviewMeta.tone === 'sage'
                            ? 'border-sage/30 bg-sage/10 text-sage'
                            : statusInfo.className;
                      return (
                        <span
                          className={`inline-flex items-center rounded-sm border px-2 py-0.5 text-[11px] font-medium ${badgeStyle}`}
                        >
                          {reviewMeta.label}
                        </span>
                      );
                    })()}

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          startEditCard(card);
                        }}
                        className="rounded-md p-1.5 text-muted transition hover:bg-paper hover:text-ink"
                        title="Sửa từ"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onDeleteCard(deck.id, card.id);
                        }}
                        className="rounded-md p-1.5 text-muted transition hover:bg-terracotta/10 hover:text-terracotta"
                        title="Xóa từ"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="rounded-md border border-dashed border-ink/20 bg-surface px-6 py-12 text-center">
          <p className="font-serif text-base font-semibold text-ink">
            {deck.cards.length === 0
              ? 'Bộ thẻ chưa có từ nào'
              : 'Không có từ nào khớp bộ lọc'}
          </p>
          <p className="mt-1 text-xs text-muted">
            {deck.cards.length === 0
              ? 'Nhấn "Thêm từ mới" hoặc "+ Nhập" để thêm nhiều từ cùng lúc.'
              : 'Thử xóa từ khóa tìm kiếm hoặc chọn Tất cả.'}
          </p>
        </div>
      )}

      <BulkImportModal
        isOpen={showImportModal}
        onClose={() => setShowImportModal(false)}
        onImport={(cards) => onBulkAddCards(deck.id, cards)}
      />

      <StudyScopeModal
        isOpen={Boolean(scopeModalMode)}
        mode={scopeModalMode || 'learn'}
        deck={deck}
        onClose={() => setScopeModalMode(null)}
        onStart={({ mode, scope, cardIds }) => {
          setScopeModalMode(null);
          if (mode === 'flashcard') {
            onStartFlashcard({ scope, cardIds });
          } else {
            onStartLearn({ scope, cardIds });
          }
        }}
      />
    </main>
  );
}
