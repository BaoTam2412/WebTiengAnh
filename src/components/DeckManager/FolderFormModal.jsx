import { useEffect, useState } from 'react';
import { Folder, X } from 'lucide-react';

export default function FolderFormModal({
  isOpen,
  initialName = '',
  existingFolders = [],
  onClose,
  onSubmit,
}) {
  const [name, setName] = useState('');
  const [error, setError] = useState('');

  const isRename = Boolean(initialName);

  useEffect(() => {
    if (isOpen) {
      setName(initialName || '');
      setError('');
    }
  }, [isOpen, initialName]);

  if (!isOpen) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setError('Nhập tên cho thư mục.');
      return;
    }

    const isDuplicate = existingFolders.some(
      (f) =>
        f.toLowerCase() === trimmed.toLowerCase() &&
        f.toLowerCase() !== (initialName || '').toLowerCase()
    );
    if (isDuplicate) {
      setError('Đã có thư mục trùng tên này.');
      return;
    }

    onSubmit(trimmed);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/45 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-md border border-ink/20 bg-paper p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-5 flex items-center justify-between border-b border-ink/15 pb-3">
          <div className="flex items-center gap-2">
            <Folder className="h-4 w-4 text-terracotta" />
            <h2 className="font-serif text-xl font-semibold text-ink">
              {isRename ? 'Đổi tên thư mục' : 'Thư mục mới'}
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

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="folder-name-input"
              className="mb-1.5 block text-xs font-medium text-ink"
            >
              Tên thư mục *
            </label>
            <input
              id="folder-name-input"
              type="text"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (error) setError('');
              }}
              placeholder="Đặt tên cho thư mục của bạn (vd: Vocabulary for IELTS)"
              autoFocus
              className="w-full rounded-md border border-ink/15 bg-surface px-3.5 py-2.5 text-sm text-ink placeholder:text-muted outline-none focus:border-ink"
            />
            {error && <p className="mt-1.5 text-xs text-terracotta">{error}</p>}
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
              className="rounded-md bg-terracotta px-5 py-2 text-sm font-medium text-surface hover:bg-terracotta/90"
            >
              {isRename ? 'Lưu tên mới' : 'Tạo'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
