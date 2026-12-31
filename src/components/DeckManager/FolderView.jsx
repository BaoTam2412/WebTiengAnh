import { useMemo, useState } from 'react';
import {
  ArrowUpDown,
  Folder,
  FolderInput,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { buildDeckPath } from '../../utils/router';
import { getDeckDueCounts } from '../../utils/srs';

const SORT_OPTIONS = [
  { id: 'title-asc', label: 'Tiêu đề (A → Z)' },
  { id: 'title-desc', label: 'Tiêu đề (Z → A)' },
  { id: 'due', label: 'Cần ôn trước' },
  { id: 'recent', label: 'Vừa mở gần đây' },
];

export default function FolderView({
  folderName,
  allDecks,
  onSelectDeck,
  onCreateDeckInFolder,
  onRenameFolder,
  onDeleteFolder,
  onMoveDecksToFolder,
  onEditDeck,
  onDeleteDeck,
}) {
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState('title-asc');
  const [showAddExisting, setShowAddExisting] = useState(false);
  const [selectedToMove, setSelectedToMove] = useState(() => new Set());

  const folderDecks = useMemo(
    () => allDecks.filter((d) => (d.category || 'Khác') === folderName),
    [allDecks, folderName]
  );

  const otherDecks = useMemo(
    () => allDecks.filter((d) => (d.category || 'Khác') !== folderName),
    [allDecks, folderName]
  );

  const totalTerms = useMemo(
    () => folderDecks.reduce((sum, d) => sum + d.cards.length, 0),
    [folderDecks]
  );

  const masteredTerms = useMemo(
    () =>
      folderDecks.reduce(
        (sum, d) => sum + d.cards.filter((c) => c.status === 'mastered').length,
        0
      ),
    [folderDecks]
  );

  const visibleDecks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const matched = folderDecks.filter((deck) => {
      if (!q) return true;
      return (
        deck.title.toLowerCase().includes(q) ||
        (deck.description || '').toLowerCase().includes(q) ||
        deck.cards.some(
          (c) =>
            c.term.toLowerCase().includes(q) ||
            c.definition.toLowerCase().includes(q)
        )
      );
    });

    return [...matched].sort((a, b) => {
      if (sortBy === 'due') {
        const dueA = getDeckDueCounts(a.cards).dueCount;
        const dueB = getDeckDueCounts(b.cards).dueCount;
        if (dueB !== dueA) return dueB - dueA;
      }
      if (sortBy === 'title-asc') {
        return a.title.localeCompare(b.title, 'vi', {
          numeric: true,
          sensitivity: 'base',
        });
      }
      if (sortBy === 'title-desc') {
        return b.title.localeCompare(a.title, 'vi', {
          numeric: true,
          sensitivity: 'base',
        });
      }
      const timeA = Date.parse(a.lastOpenedAt || a.createdAt || 0) || 0;
      const timeB = Date.parse(b.lastOpenedAt || b.createdAt || 0) || 0;
      return timeB - timeA;
    });
  }, [folderDecks, searchQuery, sortBy]);

  const toggleMoveId = (deckId) => {
    setSelectedToMove((prev) => {
      const next = new Set(prev);
      if (next.has(deckId)) next.delete(deckId);
      else next.add(deckId);
      return next;
    });
  };

  const handleConfirmMoveDecks = async () => {
    if (selectedToMove.size === 0) return;
    await onMoveDecksToFolder(Array.from(selectedToMove), folderName);
    setSelectedToMove(new Set());
    setShowAddExisting(false);
  };

  return (
    <main className="mx-auto max-w-5xl px-5 py-8 sm:px-8 lg:py-10">
      {/* Folder Header (Quizlet-inspired flat paper design) */}
      <header className="mb-7 border-b border-ink/15 pb-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
          <div className="flex items-start gap-3.5">
            <span className="mt-0.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-md border border-ink/15 bg-surface text-ink">
              <Folder className="h-5 w-5" />
            </span>
            <div>
              <p className="text-xs font-medium uppercase tracking-wider text-muted">
                Thư mục • {folderDecks.length} bộ thẻ • {totalTerms} từ
                {totalTerms > 0 ? ` (Đã thuộc ${masteredTerms})` : ''}
              </p>
              <h1 className="mt-1 font-serif text-3xl font-semibold tracking-tight text-ink">
                {folderName}
              </h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onRenameFolder(folderName)}
              className="inline-flex items-center gap-1.5 rounded-md border border-ink/15 bg-surface px-3 py-1.5 text-sm font-medium text-ink transition hover:border-ink/40"
            >
              <Pencil className="h-3.5 w-3.5" />
              <span>Đổi tên</span>
            </button>
            <button
              type="button"
              onClick={() => onDeleteFolder(folderName)}
              className="inline-flex items-center gap-1.5 rounded-md border border-terracotta/30 bg-surface px-3 py-1.5 text-sm font-medium text-terracotta transition hover:bg-terracotta/10"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Xóa thư mục</span>
            </button>
          </div>
        </div>

        {/* Folder Toolbar: Sort + Search + Add deck actions */}
        <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
            <div className="relative flex items-center">
              <ArrowUpDown className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-muted" />
              <select
                aria-label="Sắp xếp bộ thẻ trong thư mục"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="w-full cursor-pointer appearance-none rounded-md border border-ink/15 bg-surface py-2 pl-8 pr-7 text-sm text-ink outline-none transition hover:border-ink/40 focus:border-ink sm:w-auto"
              >
                {SORT_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
              <span className="pointer-events-none absolute right-2.5 text-[10px] text-muted">
                ▾
              </span>
            </div>

            <div className="relative w-full sm:w-64">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Tìm trong thư mục này..."
                className="w-full rounded-md border border-ink/15 bg-surface py-2 pl-9 pr-3 text-sm text-ink placeholder:text-muted outline-none transition focus:border-ink"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {otherDecks.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setSelectedToMove(new Set());
                  setShowAddExisting(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-md border border-ink/15 bg-surface px-3.5 py-2 text-sm font-medium text-ink transition hover:border-ink/40"
              >
                <FolderInput className="h-4 w-4" />
                <span>Chuyển bộ thẻ vào đây</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => onCreateDeckInFolder(folderName)}
              className="inline-flex items-center gap-1.5 rounded-md bg-terracotta px-3.5 py-2 text-sm font-medium text-surface transition hover:bg-terracotta/90"
            >
              <Plus className="h-4 w-4" />
              <span>Thêm bộ thẻ</span>
            </button>
          </div>
        </div>
      </header>

      {/* Deck Grid in Folder */}
      {visibleDecks.length > 0 ? (
        <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {visibleDecks.map((deck) => {
            const total = deck.cards.length;
            const mastered = deck.cards.filter(
              (c) => c.status === 'mastered'
            ).length;
            const { dueCount } = getDeckDueCounts(deck.cards);
            const progress = total > 0 ? Math.round((mastered / total) * 100) : 0;

            return (
              <a
                key={deck.id}
                href={buildDeckPath(deck.id)}
                onClick={(e) => {
                  if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) {
                    return;
                  }
                  e.preventDefault();
                  onSelectDeck(deck.id);
                }}
                className="group flex cursor-pointer flex-col justify-between rounded-md border border-ink/15 bg-surface p-5 text-left transition hover:border-ink/40"
              >
                <div>
                  <div className="mb-3 flex items-center justify-between gap-2">
                    <span className="rounded-sm border border-ink/15 bg-paper px-2 py-0.5 text-xs font-medium text-muted">
                      {deck.category || 'Khác'}
                    </span>

                    <div className="flex items-center gap-1 opacity-100 transition sm:opacity-0 sm:group-hover:opacity-100">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          onEditDeck(deck);
                        }}
                        className="rounded-md p-1.5 text-muted transition hover:bg-paper hover:text-ink"
                        title="Sửa bộ thẻ"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          onDeleteDeck(deck);
                        }}
                        className="rounded-md p-1.5 text-muted transition hover:bg-terracotta/10 hover:text-terracotta"
                        title="Xóa bộ thẻ"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  <h2 className="font-serif text-xl font-semibold leading-snug text-ink group-hover:text-terracotta">
                    {deck.title}
                  </h2>

                  {deck.description && (
                    <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-muted">
                      {deck.description}
                    </p>
                  )}
                </div>

                <div className="mt-6 border-t border-ink/10 pt-3.5">
                  <div className="mb-2 flex items-center justify-between gap-2 text-xs">
                    <span className="font-medium text-ink">
                      {total} từ • Đã thuộc {mastered}
                    </span>
                    {total > 0 && dueCount > 0 ? (
                      <span className="font-medium text-terracotta">
                        Cần ôn: {dueCount} từ
                      </span>
                    ) : (
                      <span className="font-medium text-sage">
                        {total > 0 ? 'Đã xong lịch ôn' : `${progress}%`}
                      </span>
                    )}
                  </div>
                  <div className="h-1 w-full bg-ink/10">
                    <div
                      className="h-full bg-sage transition-all duration-300"
                      style={{ width: `${progress}%` }}
                    />
                  </div>
                </div>
              </a>
            );
          })}
        </section>
      ) : (
        <section className="rounded-md border border-dashed border-ink/20 bg-surface px-6 py-14 text-center">
          <p className="font-serif text-lg font-semibold text-ink">
            {folderDecks.length === 0
              ? 'Thư mục này chưa có bộ thẻ nào'
              : 'Không có bộ thẻ nào khớp từ khóa'}
          </p>
          <p className="mt-1 text-sm text-muted">
            {folderDecks.length === 0
              ? 'Tạo bộ thẻ mới ngay trong thư mục này hoặc chuyển bộ thẻ có sẵn vào.'
              : 'Thử xóa từ khóa tìm kiếm.'}
          </p>
          {folderDecks.length === 0 && (
            <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={() => onCreateDeckInFolder(folderName)}
                className="inline-flex items-center gap-1.5 rounded-md bg-terracotta px-4 py-2 text-sm font-medium text-surface hover:bg-terracotta/90"
              >
                <Plus className="h-4 w-4" />
                <span>Tạo bộ thẻ trong thư mục</span>
              </button>
              {otherDecks.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedToMove(new Set());
                    setShowAddExisting(true);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-md border border-ink/15 bg-paper px-4 py-2 text-sm font-medium text-ink hover:border-ink/40"
                >
                  <FolderInput className="h-4 w-4" />
                  <span>Chuyển bộ thẻ có sẵn</span>
                </button>
              )}
            </div>
          )}
        </section>
      )}

      {/* Modal chọn bộ thẻ có sẵn để chuyển vào thư mục này */}
      {showAddExisting && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/45 p-4"
          onClick={() => setShowAddExisting(false)}
        >
          <div
            className="flex max-h-[85vh] w-full max-w-lg flex-col rounded-md border border-ink/20 bg-paper"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-ink/15 px-5 py-4">
              <div>
                <h2 className="font-serif text-lg font-semibold text-ink">
                  Chuyển bộ thẻ vào “{folderName}”
                </h2>
                <p className="text-xs text-muted">
                  Chọn các bộ thẻ muốn đưa vào thư mục này
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAddExisting(false)}
                className="rounded-md p-1 text-muted hover:text-ink"
                aria-label="Đóng"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 divide-y divide-ink/10 overflow-y-auto px-5 py-2">
              {otherDecks.map((deck) => {
                const checked = selectedToMove.has(deck.id);
                return (
                  <label
                    key={deck.id}
                    className="flex cursor-pointer items-center justify-between gap-3 py-3"
                  >
                    <span className="flex items-center gap-3">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleMoveId(deck.id)}
                        className="h-4 w-4 accent-terracotta"
                      />
                      <span>
                        <span className="block font-serif text-base font-semibold text-ink">
                          {deck.title}
                        </span>
                        <span className="text-xs text-muted">
                          {deck.category || 'Khác'} • {deck.cards.length} từ
                        </span>
                      </span>
                    </span>
                  </label>
                );
              })}
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-ink/15 px-5 py-3.5">
              <button
                type="button"
                onClick={() => setShowAddExisting(false)}
                className="rounded-md border border-ink/15 bg-surface px-4 py-1.5 text-sm font-medium text-ink hover:bg-paper"
              >
                Hủy
              </button>
              <button
                type="button"
                disabled={selectedToMove.size === 0}
                onClick={handleConfirmMoveDecks}
                className="rounded-md bg-terracotta px-4 py-1.5 text-sm font-medium text-surface hover:bg-terracotta/90 disabled:cursor-not-allowed disabled:opacity-40"
              >
                Chuyển ({selectedToMove.size})
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
