import {
  BookOpen,
  Folder,
  FolderPlus,
  Home,
  LogOut,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react';
import { buildFolderPath } from '../../utils/router';

export default function Navbar({
  user,
  decks,
  folders,
  activeFolderName,
  onGoHome,
  onSelectFolder,
  onCreateFolder,
  onRenameFolder,
  onDeleteFolder,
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

  const isHomeActive = !activeFolderName;

  return (
    <aside className="w-full shrink-0 border-b border-ink/15 bg-paper lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-64 lg:flex-col lg:justify-between lg:border-b-0 lg:border-r">
      <div className="flex-1 overflow-y-auto p-5 lg:p-6">
        {/* Wordmark */}
        <div className="flex items-center justify-between gap-2 lg:block">
          <a
            href="/"
            onClick={(e) => {
              if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) {
                return;
              }
              e.preventDefault();
              onGoHome();
            }}
            className="flex items-center gap-2.5 text-left focus:outline-none"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-md border border-ink/15 bg-surface text-ink">
              <BookOpen className="h-4 w-4" />
            </span>
            <span className="font-serif text-xl font-semibold tracking-tight text-ink">
              Sổ Từ Vựng
            </span>
          </a>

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

        {/* Primary Nav: Trang chủ (Gần đây) */}
        <nav className="mt-5 lg:mt-6">
          <a
            href="/"
            onClick={(e) => {
              if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) {
                return;
              }
              e.preventDefault();
              onGoHome();
            }}
            className={`flex items-center justify-between gap-2 rounded-md px-3 py-2 text-sm transition ${
              isHomeActive
                ? 'border border-ink/15 bg-surface font-medium text-ink'
                : 'border border-transparent text-muted hover:bg-ink/5 hover:text-ink'
            }`}
          >
            <span className="flex items-center gap-2">
              <Home className="h-4 w-4" />
              <span>Trang chủ</span>
            </span>
            <span className="text-xs text-muted">{decks.length}</span>
          </a>

          {/* Folders List */}
          <div className="mt-5 border-t border-ink/10 pt-4">
            <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-muted">
              Thư mục
            </p>

            <div className="flex flex-wrap gap-1.5 lg:flex-col lg:gap-1">
              {folders.map((folderName) => {
                const isSelected = activeFolderName === folderName;
                const count = decks.filter(
                  (d) => (d.category || 'Khác') === folderName
                ).length;

                return (
                  <div
                    key={folderName}
                    className={`group flex items-center justify-between gap-1 rounded-md border transition lg:w-full ${
                      isSelected
                        ? 'border-ink/15 bg-surface font-medium text-ink'
                        : 'border-transparent text-muted hover:bg-ink/5 hover:text-ink'
                    }`}
                  >
                    <a
                      href={buildFolderPath(folderName)}
                      onClick={(e) => {
                        if (
                          e.metaKey ||
                          e.ctrlKey ||
                          e.shiftKey ||
                          e.button !== 0
                        ) {
                          return;
                        }
                        e.preventDefault();
                        onSelectFolder(folderName);
                      }}
                      className="flex min-w-0 flex-1 items-center gap-2 px-3 py-1.5 text-sm lg:py-2"
                    >
                      <Folder className="h-3.5 w-3.5 shrink-0 text-muted" />
                      <span className="truncate">{folderName}</span>
                    </a>

                    <div className="flex shrink-0 items-center gap-0.5 pr-2">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          onRenameFolder(folderName);
                        }}
                        className="hidden rounded-sm p-1 text-muted opacity-0 transition hover:bg-paper hover:text-ink group-hover:opacity-100 lg:inline-flex"
                        title={`Đổi tên thư mục "${folderName}"`}
                        aria-label={`Đổi tên ${folderName}`}
                      >
                        <Pencil className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          onDeleteFolder(folderName);
                        }}
                        className="hidden rounded-sm p-1 text-muted opacity-0 transition hover:bg-terracotta/10 hover:text-terracotta group-hover:opacity-100 lg:inline-flex"
                        title={`Xóa thư mục "${folderName}"`}
                        aria-label={`Xóa ${folderName}`}
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                      <span className="ml-0.5 text-xs text-muted">{count}</span>
                    </div>
                  </div>
                );
              })}

              {/* + Thư mục mới (giống Quizlet) */}
              <button
                type="button"
                onClick={onCreateFolder}
                className="flex items-center gap-2 rounded-md border border-dashed border-ink/20 px-3 py-1.5 text-left text-sm font-medium text-muted transition hover:border-ink/40 hover:bg-surface hover:text-ink lg:mt-1 lg:w-full lg:py-2"
              >
                <FolderPlus className="h-3.5 w-3.5 shrink-0 text-terracotta" />
                <span>Thư mục mới</span>
              </button>
            </div>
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
            <p
              className="truncate text-xs font-medium text-ink"
              title={user.email}
            >
              {displayName}
            </p>
            {user.email && displayName !== user.email && (
              <p
                className="truncate text-[11px] text-muted"
                title={user.email}
              >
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
