import { BookOpen, Folder, LogOut, Plus } from 'lucide-react';

export default function Navbar({
  user,
  decks,
  activeDeckId,
  categories,
  selectedCategory,
  onSelectCategory,
  onGoHome,
  onCreateDeck,
  onSignOut,
}) {
  const totalCards = decks.reduce((sum, d) => sum + d.cards.length, 0);
  const masteredCards = decks.reduce(
    (sum, d) => sum + d.cards.filter((c) => c.status === 'mastered').length,
    0
  );

  const displayName =
    user?.user_metadata?.full_name || user?.email || 'Tài khoản';

  return (
    <aside className="w-full shrink-0 border-b border-ink/15 bg-paper lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-64 lg:flex-col lg:justify-between lg:border-b-0 lg:border-r">
      <div className="p-5 lg:p-6">
        {/* Wordmark */}
        <div className="flex items-center justify-between gap-2 lg:block">
          <button
            type="button"
            onClick={onGoHome}
            className="flex items-center gap-2.5 text-left focus:outline-none"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-md border border-ink/15 bg-surface text-ink">
              <BookOpen className="h-4 w-4" />
            </span>
            <span className="font-serif text-xl font-semibold tracking-tight text-ink">
              Sổ Từ Vựng
            </span>
          </button>

          {/* Mobile Create + Sign Out */}
          <div className="flex items-center gap-1.5 lg:hidden">
            <button
              type="button"
              onClick={onCreateDeck}
              className="inline-flex items-center gap-1.5 rounded-md bg-terracotta px-3 py-1.5 text-xs font-medium text-surface transition hover:bg-terracotta/90"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Tạo bộ thẻ</span>
            </button>
            <button
              type="button"
              onClick={onSignOut}
              className="rounded-md border border-ink/15 bg-surface p-1.5 text-muted hover:text-ink"
              title="Đăng xuất"
              aria-label="Đăng xuất"
            >
              <LogOut className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Desktop Create Button */}
        <button
          type="button"
          onClick={onCreateDeck}
          className="mt-6 hidden w-full items-center justify-center gap-2 rounded-md bg-terracotta px-4 py-2.5 text-sm font-medium text-surface transition hover:bg-terracotta/90 lg:inline-flex"
        >
          <Plus className="h-4 w-4" />
          <span>Tạo bộ thẻ mới</span>
        </button>

        {/* Navigation / Category Filter */}
        <nav className="mt-5 lg:mt-8">
          <p className="mb-2 hidden text-[11px] font-semibold uppercase tracking-wider text-muted lg:block">
            Chủ đề
          </p>
          <div className="flex flex-wrap gap-1.5 lg:flex-col lg:gap-1">
            {categories.map((cat) => {
              const isSelected = !activeDeckId && selectedCategory === cat;
              const count =
                cat === 'Tất cả'
                  ? decks.length
                  : decks.filter((d) => (d.category || 'Khác') === cat).length;

              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => {
                    onSelectCategory(cat);
                    if (activeDeckId) onGoHome();
                  }}
                  className={`flex items-center justify-between gap-2 rounded-md px-3 py-1.5 text-left text-sm transition lg:w-full lg:py-2 ${
                    isSelected
                      ? 'border border-ink/15 bg-surface font-medium text-ink'
                      : 'border border-transparent text-muted hover:bg-ink/5 hover:text-ink'
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <Folder className="hidden h-3.5 w-3.5 text-muted lg:inline" />
                    <span>{cat}</span>
                  </span>
                  <span className="text-xs text-muted">{count}</span>
                </button>
              );
            })}
          </div>
        </nav>
      </div>

      {/* Study Summary & Account at bottom of Sidebar */}
      <div className="hidden border-t border-ink/15 p-6 lg:block">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">
          Tiến độ chung
        </p>
        <p className="mt-2 text-sm font-medium text-ink">
          {decks.length} bộ thẻ • {totalCards} từ
        </p>
        <p className="mt-0.5 text-xs text-sage">
          Đã thuộc {masteredCards}/{totalCards} từ
        </p>

        {user && (
          <div className="mt-5 border-t border-ink/10 pt-4">
            <p className="truncate text-xs font-medium text-ink" title={user.email}>
              {displayName}
            </p>
            {user.email && displayName !== user.email && (
              <p className="truncate text-[11px] text-muted" title={user.email}>
                {user.email}
              </p>
            )}
            <button
              type="button"
              onClick={onSignOut}
              className="mt-2.5 inline-flex items-center gap-1.5 text-xs font-medium text-muted transition hover:text-terracotta"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Đăng xuất</span>
            </button>
          </div>
        )}
      </div>
    </aside>
  );
}
