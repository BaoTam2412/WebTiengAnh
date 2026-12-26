import { useEffect, useMemo, useState } from 'react';
import { X } from 'lucide-react';

export default function DeckFormModal({
  isOpen,
  initialDeck,
  defaultFolder = '',
  folders = [],
  onClose,
  onSubmit,
}) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('');
  const [error, setError] = useState('');

  const folderOptions = useMemo(() => {
    const base = [...folders];
    if (initialDeck?.category) base.push(initialDeck.category);
    if (defaultFolder) base.push(defaultFolder);
    return Array.from(new Set(base.map((f) => String(f || '').trim()).filter(Boolean)));
  }, [folders, initialDeck, defaultFolder]);

  useEffect(() => {
    if (isOpen) {
      setTitle(initialDeck?.title || '');
      setDescription(initialDeck?.description || '');
      setCategory(
        initialDeck?.category ||
          defaultFolder ||
          folderOptions[0] ||
          ''
      );
      setError('');
    }
  }, [isOpen, initialDeck, defaultFolder, folderOptions]);

  if (!isOpen) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setError('Nhập tên bộ thẻ.');
      return;
    }
    onSubmit({
      title: trimmedTitle,
      description: description.trim(),
      category: category.trim() || 'Khác',
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-md border border-ink/20 bg-paper p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-5 flex items-center justify-between border-b border-ink/15 pb-3">
          <h2 className="font-serif text-xl font-semibold text-ink">
            {initialDeck ? 'Sửa bộ thẻ' : 'Tạo bộ thẻ mới'}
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

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="deck-title"
              className="mb-1 block text-xs font-medium text-ink"
            >
              Tên bộ thẻ *
            </label>
            <input
              id="deck-title"
              type="text"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                if (error) setError('');
              }}
              placeholder="Ví dụ: Từ vựng TOEIC Part 5"
              autoFocus
              className="w-full rounded-md border border-ink/15 bg-surface px-3 py-2 text-sm text-ink placeholder:text-muted outline-none focus:border-ink"
            />
            {error && <p className="mt-1 text-xs text-terracotta">{error}</p>}
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-ink">
              Thư mục
            </label>
            {folderOptions.length > 0 ? (
              <div className="flex flex-wrap gap-1.5">
                {folderOptions.map((cat) => {
                  const active = category === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setCategory(cat)}
                      className={`rounded-md border px-2.5 py-1 text-xs font-medium transition ${
                        active
                          ? 'border-ink bg-ink text-surface'
                          : 'border-ink/15 bg-surface text-muted hover:text-ink'
                      }`}
                    >
                      {cat}
                    </button>
                  );
                })}
              </div>
            ) : (
              <input
                type="text"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                placeholder="Nhập tên thư mục (tùy chọn)"
                className="w-full rounded-md border border-ink/15 bg-surface px-3 py-2 text-sm text-ink placeholder:text-muted outline-none focus:border-ink"
              />
            )}
          </div>

          <div>
            <label
              htmlFor="deck-desc"
              className="mb-1 block text-xs font-medium text-ink"
            >
              Ghi chú ngắn
            </label>
            <textarea
              id="deck-desc"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Ghi chú nội dung bộ thẻ (tùy chọn)"
              className="w-full resize-none rounded-md border border-ink/15 bg-surface px-3 py-2 text-sm text-ink placeholder:text-muted outline-none focus:border-ink"
            />
          </div>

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
              {initialDeck ? 'Lưu' : 'Tạo bộ thẻ'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
