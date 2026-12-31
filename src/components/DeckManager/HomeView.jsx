import { useMemo, useState } from 'react';
import {
  ArrowUpDown,
  Folder,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Trash2,
} from 'lucide-react';
import { buildDeckPath, buildFolderPath } from '../../utils/router';
import { loadSettings, saveSettings } from '../../utils/storage';
import { getDeckDueCounts } from '../../utils/srs';

const SORT_OPTIONS = [
  { id: 'recent', label: 'Vừa mở gần đây' },
  { id: 'due', label: 'Cần ôn trước' },
  { id: 'title-asc', label: 'Tiêu đề (A → Z)' },
  { id: 'title-desc', label: 'Tiêu đề (Z → A)' },
];

export default function HomeView({
  decks,
  onSelectDeck,
  onSelectFolder,
  onCreateDeck,
  onEditDeck,
  onDeleteDeck,
  onResetSamples,
}) {
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState(
    () => loadSettings().homeSortBy || 'recent'
  );

  const handleChangeSort = (nextSort) => {
    setSortBy(nextSort);
    saveSettings({ homeSortBy: nextSort });
  };

  const filteredDecks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const matched = decks.filter((deck) => {
      if (!q) return true;
      return (
        deck.title.toLowerCase().includes(q) ||
        (deck.category || '').toLowerCase().includes(q) ||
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
      // Mặc định Trang chủ: các bộ thẻ vừa mở gần đây lên đầu (giống Recents của Quizlet)
      const timeA = Date.parse(a.lastOpenedAt || a.createdAt || 0) || 0;
      const timeB = Date.parse(b.lastOpenedAt || b.createdAt || 0) || 0;
      return timeB - timeA;
    });
  }, [decks, searchQuery, sortBy]);

  return (
    <main className="mx-auto max-w-5xl px-5 py-8 sm:px-8 lg:py-10">
      {/* Header Row */}
      <header className="mb-8 flex flex-col gap-4 border-b border-ink/15 pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-muted">
            Trang chủ
          </p>
          <h1 className="mt-1 font-serif text-3xl font-semibold tracking-tight text-ink">
            Mở gần đây
          </h1>
        </div>

        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
          <div className="relative flex items-center">
            <ArrowUpDown className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-muted" />
            <select
              aria-label="Sắp xếp bộ thẻ"
              value={sortBy}
              onChange={(e) => handleChangeSort(e.target.value)}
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
              placeholder="Tìm bộ thẻ hoặc từ..."
              className="w-full rounded-md border border-ink/15 bg-surface py-2 pl-9 pr-3 text-sm text-ink placeholder:text-muted outline-none transition focus:border-ink"
            />
          </div>
        </div>
      </header>

      {/* Flat Deck Grid */}
      {filteredDecks.length > 0 ? (
        <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {filteredDecks.map((deck) => {
            const total = deck.cards.length;
            const mastered = deck.cards.filter(
              (c) => c.status === 'mastered'
            ).length;
            const { dueCount } = getDeckDueCounts(deck.cards);
            const progress = total > 0 ? Math.round((mastered / total) * 100) : 0;
            const folderName = deck.category || 'Khác';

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
                    <button
                      type="button"
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        onSelectFolder(folderName);
                      }}
                      title={`Mở thư mục ${folderName}`}
                      data-href={buildFolderPath(folderName)}
                      className="inline-flex items-center gap-1 rounded-sm border border-ink/15 bg-paper px-2 py-0.5 text-xs font-medium text-muted transition hover:border-ink/40 hover:text-ink"
                    >
                      <Folder className="h-3 w-3" />
                      <span>{folderName}</span>
                    </button>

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
            {decks.length === 0
              ? 'Chưa có bộ thẻ nào'
              : 'Không tìm thấy bộ thẻ phù hợp'}
          </p>
          <p className="mt-1 text-sm text-muted">
            {decks.length === 0
              ? 'Tạo bộ thẻ mới hoặc khôi phục 2 bộ mẫu Giao tiếp & TOEIC.'
              : 'Thử từ khóa khác.'}
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={onCreateDeck}
              className="inline-flex items-center gap-1.5 rounded-md bg-terracotta px-4 py-2 text-sm font-medium text-surface transition hover:bg-terracotta/90"
            >
              <Plus className="h-4 w-4" />
              <span>Tạo bộ thẻ</span>
            </button>
            {decks.length === 0 && (
              <button
                type="button"
                onClick={onResetSamples}
                className="inline-flex items-center gap-1.5 rounded-md border border-ink/15 bg-paper px-4 py-2 text-sm font-medium text-ink transition hover:border-ink/40"
              >
                <RotateCcw className="h-4 w-4" />
                <span>Khôi phục bộ mẫu</span>
              </button>
            )}
          </div>
        </section>
      )}
    </main>
  );
}
