import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowLeft, BookOpen, CloudUpload, LogOut, X } from 'lucide-react';
import Navbar from './components/Layout/Navbar';
import HomeView from './components/DeckManager/HomeView';
import DeckDetail from './components/DeckManager/DeckDetail';
import DeckFormModal from './components/DeckManager/DeckFormModal';
import FlashcardMode from './components/Flashcard/FlashcardMode';
import LearnMode from './components/Learn/LearnMode';
import TestMode from './components/Test/TestMode';
import AuthPage from './components/Auth/AuthPage';
import { useAuth } from './contexts/AuthContext';
import { SAMPLE_DECKS } from './data/sampleDecks';
import {
  addCardInDb,
  bulkAddCardsInDb,
  bulkDeleteCardsInDb,
  createDeckInDb,
  deleteCardInDb,
  deleteDeckInDb,
  fetchUserDecks,
  importDecksToDb,
  touchDeckOpenedInDb,
  updateCardInDb,
  updateCardStatusInDb,
  updateDeckInDb,
} from './services/deckService';
import {
  getLegacyLocalDecks,
  isLocalDecksMigrated,
  markLocalDecksMigrated,
} from './utils/storage';
import { buildDeckPath, useRouter } from './utils/router';

export default function App() {
  const { user, loading: authLoading, signOut } = useAuth();
  const { route, navigate } = useRouter();

  const [decks, setDecks] = useState([]);
  const [decksLoading, setDecksLoading] = useState(false);
  const [dbError, setDbError] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('Tất cả');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingDeck, setEditingDeck] = useState(null);

  const [legacyDecks, setLegacyDecks] = useState([]);
  const [migrating, setMigrating] = useState(false);

  const userId = user?.id || null;

  // Chuyển về trang chủ nếu đã đăng nhập mà đang đứng ở /login
  useEffect(() => {
    if (userId && route.page === 'login') {
      navigate('/', { replace: true });
    }
  }, [userId, route.page, navigate]);

  // Tải danh sách bộ thẻ của tài khoản từ Supabase (chỉ tải lại khi đổi tài khoản, không reload khi chuyển tab)
  useEffect(() => {
    if (!userId) {
      setDecks([]);
      setLegacyDecks([]);
      setDbError('');
      return;
    }

    let isCancelled = false;
    setDecksLoading(true);
    setDbError('');

    fetchUserDecks(userId)
      .then((rows) => {
        if (!isCancelled) {
          setDecks(rows);
        }
      })
      .catch((err) => {
        if (!isCancelled) {
          setDbError(err?.message || 'Không thể tải dữ liệu từ cơ sở dữ liệu.');
        }
      })
      .finally(() => {
        if (!isCancelled) setDecksLoading(false);
      });

    if (!isLocalDecksMigrated(userId)) {
      const local = getLegacyLocalDecks();
      setLegacyDecks(local);
    } else {
      setLegacyDecks([]);
    }

    return () => {
      isCancelled = true;
    };
  }, [userId]);

  const categories = useMemo(() => {
    const unique = Array.from(new Set(decks.map((d) => d.category || 'Khác')));
    return ['Tất cả', ...unique];
  }, [decks]);

  const activeDeck = route.deckId
    ? decks.find((d) => d.id === route.deckId) || null
    : null;

  const touchDeckOpened = useCallback((deckId) => {
    const now = new Date().toISOString();
    setDecks((prev) =>
      prev.map((d) => (d.id === deckId ? { ...d, lastOpenedAt: now } : d))
    );
    touchDeckOpenedInDb(deckId, now).catch(() => {
      // Bỏ qua lỗi phụ khi cập nhật thời gian mở
    });
  }, []);

  // Cập nhật thời điểm mở gần nhất khi vào trực tiếp bằng URL / tab mới
  useEffect(() => {
    if (!userId || !route.deckId || decksLoading) return;
    if (!decks.some((d) => d.id === route.deckId)) return;
    touchDeckOpened(route.deckId);
  }, [userId, route.deckId, decksLoading, touchDeckOpened]);

  // Đồng bộ tiêu đề tab trình duyệt
  useEffect(() => {
    if (!user) {
      document.title = 'Đăng nhập — Sổ Từ Vựng';
      return;
    }
    if (!activeDeck) {
      document.title = 'Sổ Từ Vựng — Học Tiếng Anh';
      return;
    }
    if (route.page === 'flashcard') {
      document.title = `Thẻ ghi nhớ: ${activeDeck.title} — Sổ Từ Vựng`;
    } else if (route.page === 'learn') {
      document.title = `Học: ${activeDeck.title} — Sổ Từ Vựng`;
    } else if (route.page === 'test') {
      document.title = `Kiểm tra: ${activeDeck.title} — Sổ Từ Vựng`;
    } else {
      document.title = `${activeDeck.title} — Sổ Từ Vựng`;
    }
  }, [user, activeDeck, route.page]);

  const handleMigrateLegacyDecks = async () => {
    if (!user || legacyDecks.length === 0 || migrating) return;
    setMigrating(true);
    setDbError('');
    try {
      const imported = await importDecksToDb(user.id, legacyDecks);
      setDecks((prev) => [...imported, ...prev]);
      markLocalDecksMigrated(user.id);
      setLegacyDecks([]);
    } catch (err) {
      setDbError(err?.message || 'Không thể đồng bộ dữ liệu cũ lên tài khoản.');
    } finally {
      setMigrating(false);
    }
  };

  const handleDismissLegacyBanner = () => {
    if (user) markLocalDecksMigrated(user.id);
    setLegacyDecks([]);
  };

  const handleSignOut = async () => {
    try {
      await signOut();
      navigate('/login', { replace: true });
    } catch (err) {
      setDbError(err?.message || 'Không thể đăng xuất.');
    }
  };

  const handleOpenCreateModal = () => {
    setEditingDeck(null);
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (deck) => {
    setEditingDeck(deck);
    setIsModalOpen(true);
  };

  const handleSubmitDeckModal = async ({ title, description, category }) => {
    if (!user) return;
    setDbError('');
    try {
      if (editingDeck) {
        await updateDeckInDb(editingDeck.id, { title, description, category });
        setDecks((prev) =>
          prev.map((d) =>
            d.id === editingDeck.id ? { ...d, title, description, category } : d
          )
        );
      } else {
        const newDeck = await createDeckInDb(user.id, {
          title,
          description,
          category,
        });
        setDecks((prev) => [newDeck, ...prev]);
        navigate(buildDeckPath(newDeck.id));
      }
      setIsModalOpen(false);
      setEditingDeck(null);
    } catch (err) {
      setDbError(err?.message || 'Không thể lưu bộ thẻ.');
    }
  };

  const handleDeleteDeck = async (deck) => {
    const confirmed = window.confirm(`Xóa bộ thẻ "${deck.title}"?`);
    if (!confirmed) return;
    setDbError('');
    const prevDecks = decks;
    setDecks((prev) => prev.filter((d) => d.id !== deck.id));
    if (route.deckId === deck.id) {
      navigate('/', { replace: true });
    }
    try {
      await deleteDeckInDb(deck.id);
    } catch (err) {
      setDecks(prevDecks);
      setDbError(err?.message || 'Không thể xóa bộ thẻ.');
    }
  };

  const handleResetSamples = async () => {
    if (!user) return;
    setDbError('');
    setDecksLoading(true);
    try {
      const imported = await importDecksToDb(user.id, SAMPLE_DECKS);
      setDecks((prev) => [...imported, ...prev]);
      setSelectedCategory('Tất cả');
    } catch (err) {
      setDbError(err?.message || 'Không thể tạo bộ thẻ mẫu.');
    } finally {
      setDecksLoading(false);
    }
  };

  const handleAddCard = async (deckId, cardData) => {
    if (!user) return;
    setDbError('');
    const targetDeck = decks.find((d) => d.id === deckId);
    const nextPosition = targetDeck ? targetDeck.cards.length : 0;
    try {
      const createdCard = await addCardInDb(
        user.id,
        deckId,
        cardData,
        nextPosition
      );
      setDecks((prev) =>
        prev.map((d) =>
          d.id === deckId ? { ...d, cards: [...d.cards, createdCard] } : d
        )
      );
    } catch (err) {
      setDbError(err?.message || 'Không thể thêm từ vựng.');
    }
  };

  const handleBulkAddCards = async (deckId, cardsList) => {
    if (!user || !cardsList || cardsList.length === 0) return;
    setDbError('');
    const targetDeck = decks.find((d) => d.id === deckId);
    const startPosition = targetDeck ? targetDeck.cards.length : 0;
    try {
      const createdCards = await bulkAddCardsInDb(
        user.id,
        deckId,
        cardsList,
        startPosition
      );
      setDecks((prev) =>
        prev.map((d) =>
          d.id === deckId
            ? { ...d, cards: [...d.cards, ...createdCards] }
            : d
        )
      );
    } catch (err) {
      setDbError(err?.message || 'Không thể nhập hàng loạt từ vựng.');
    }
  };

  const handleUpdateCard = async (deckId, cardId, updatedData) => {
    setDbError('');
    const prevDecks = decks;
    setDecks((prev) =>
      prev.map((d) => {
        if (d.id !== deckId) return d;
        return {
          ...d,
          cards: d.cards.map((c) =>
            c.id === cardId ? { ...c, ...updatedData } : c
          ),
        };
      })
    );
    try {
      await updateCardInDb(cardId, updatedData);
    } catch (err) {
      setDecks(prevDecks);
      setDbError(err?.message || 'Không thể cập nhật từ vựng.');
    }
  };

  const handleUpdateCardStatus = (deckId, cardId, status) => {
    setDecks((prev) =>
      prev.map((d) => {
        if (d.id !== deckId) return d;
        return {
          ...d,
          cards: d.cards.map((c) => (c.id === cardId ? { ...c, status } : c)),
        };
      })
    );
    updateCardStatusInDb(cardId, status).catch((err) => {
      setDbError(err?.message || 'Không thể lưu tiến độ từ vựng.');
    });
  };

  const handleDeleteCard = async (deckId, cardId) => {
    const confirmed = window.confirm('Xóa từ này khỏi bộ thẻ?');
    if (!confirmed) return;
    setDbError('');
    const prevDecks = decks;
    setDecks((prev) =>
      prev.map((d) =>
        d.id === deckId
          ? { ...d, cards: d.cards.filter((c) => c.id !== cardId) }
          : d
      )
    );
    try {
      await deleteCardInDb(cardId);
    } catch (err) {
      setDecks(prevDecks);
      setDbError(err?.message || 'Không thể xóa từ vựng.');
    }
  };

  const handleBulkDeleteCards = (deckId, cardIds) => {
    if (!cardIds || cardIds.length === 0) return false;
    const confirmed = window.confirm(
      `Xóa ${cardIds.length} từ đã chọn khỏi bộ thẻ?`
    );
    if (!confirmed) return false;
    setDbError('');
    const prevDecks = decks;
    const idSet = new Set(cardIds);
    setDecks((prev) =>
      prev.map((d) =>
        d.id === deckId
          ? { ...d, cards: d.cards.filter((c) => !idSet.has(c.id)) }
          : d
      )
    );
    bulkDeleteCardsInDb(cardIds).catch((err) => {
      setDecks(prevDecks);
      setDbError(err?.message || 'Không thể xóa hàng loạt từ vựng.');
    });
    return true;
  };

  // Trạng thái đang kiểm tra phiên đăng nhập
  if (authLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-paper text-sm text-muted">
        Đang kiểm tra tài khoản...
      </div>
    );
  }

  // Chưa đăng nhập -> hiển thị trang Đăng nhập / Tạo tài khoản
  if (!user) {
    return <AuthPage />;
  }

  const isHomePage = route.page === 'home' || route.page === 'login';
  const legacyCardCount = legacyDecks.reduce(
    (sum, d) => sum + (d.cards?.length || 0),
    0
  );

  return (
    <>
      {dbError && (
        <div className="border-b border-terracotta/40 bg-terracotta/10 px-5 py-2.5 text-xs font-medium text-terracotta">
          <div className="mx-auto flex max-w-5xl items-center justify-between gap-3">
            <span>{dbError}</span>
            <button
              type="button"
              onClick={() => setDbError('')}
              className="rounded-sm p-0.5 hover:bg-terracotta/15"
              aria-label="Đóng thông báo lỗi"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {isHomePage ? (
        /* Trang chủ: bố cục 2 cột giữ nguyên */
        <div className="min-h-screen bg-paper text-ink lg:flex">
          <Navbar
            user={user}
            decks={decks}
            activeDeckId={null}
            categories={categories}
            selectedCategory={selectedCategory}
            onSelectCategory={setSelectedCategory}
            onGoHome={() => navigate('/')}
            onCreateDeck={handleOpenCreateModal}
            onSignOut={handleSignOut}
          />

          <div className="min-w-0 flex-1">
            {legacyDecks.length > 0 && (
              <div className="mx-auto max-w-5xl px-5 pt-6 sm:px-8">
                <div className="flex flex-col justify-between gap-3 rounded-md border border-terracotta/40 bg-surface p-4 sm:flex-row sm:items-center">
                  <div className="flex items-start gap-2.5">
                    <CloudUpload className="mt-0.5 h-4 w-4 shrink-0 text-terracotta" />
                    <div>
                      <p className="text-sm font-medium text-ink">
                        Phát hiện {legacyDecks.length} bộ thẻ ({legacyCardCount}{' '}
                        từ) lưu trên máy này
                      </p>
                      <p className="text-xs text-muted">
                        Đẩy lên tài khoản để đồng bộ với điện thoại và các thiết
                        bị khác.
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <button
                      type="button"
                      onClick={handleDismissLegacyBanner}
                      disabled={migrating}
                      className="rounded-md border border-ink/15 bg-paper px-3 py-1.5 text-xs font-medium text-muted hover:text-ink"
                    >
                      Bỏ qua
                    </button>
                    <button
                      type="button"
                      onClick={handleMigrateLegacyDecks}
                      disabled={migrating}
                      className="rounded-md bg-terracotta px-3.5 py-1.5 text-xs font-medium text-surface hover:bg-terracotta/90 disabled:opacity-50"
                    >
                      {migrating ? 'Đang đồng bộ...' : 'Đồng bộ lên tài khoản'}
                    </button>
                  </div>
                </div>
              </div>
            )}

            {decksLoading ? (
              <main className="mx-auto max-w-5xl px-5 py-16 text-center text-sm text-muted sm:px-8">
                Đang tải danh sách bộ thẻ...
              </main>
            ) : (
              <HomeView
                decks={decks}
                selectedCategory={selectedCategory}
                onSelectDeck={(id) => {
                  touchDeckOpened(id);
                  navigate(buildDeckPath(id));
                }}
                onCreateDeck={handleOpenCreateModal}
                onEditDeck={handleOpenEditModal}
                onDeleteDeck={handleDeleteDeck}
                onResetSamples={handleResetSamples}
              />
            )}
          </div>
        </div>
      ) : (
        /* Trang riêng biệt cho từng bộ thẻ / chế độ học */
        <div className="min-h-screen bg-paper text-ink">
          <header className="sticky top-0 z-20 border-b border-ink/15 bg-paper/95">
            <div className="mx-auto flex h-14 max-w-5xl items-center justify-between gap-3 px-5 sm:px-8">
              <div className="flex min-w-0 items-center gap-3">
                <a
                  href="/"
                  onClick={(e) => {
                    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) {
                      return;
                    }
                    e.preventDefault();
                    navigate('/');
                  }}
                  className="inline-flex shrink-0 items-center gap-2 text-ink transition hover:text-terracotta"
                >
                  <span className="flex h-7 w-7 items-center justify-center rounded-md border border-ink/15 bg-surface">
                    <BookOpen className="h-3.5 w-3.5" />
                  </span>
                  <span className="font-serif text-lg font-semibold">
                    Sổ Từ Vựng
                  </span>
                </a>

                {activeDeck && (
                  <>
                    <span className="text-muted">/</span>
                    <span className="truncate text-sm text-muted">
                      {activeDeck.title}
                    </span>
                  </>
                )}
              </div>

              <div className="flex shrink-0 items-center gap-2">
                <a
                  href="/"
                  onClick={(e) => {
                    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) {
                      return;
                    }
                    e.preventDefault();
                    navigate('/');
                  }}
                  className="inline-flex items-center gap-1.5 rounded-md border border-ink/15 bg-surface px-3 py-1.5 text-xs font-medium text-ink transition hover:border-ink/40"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  <span>Trang chủ</span>
                </a>

                <button
                  type="button"
                  onClick={handleSignOut}
                  className="rounded-md border border-ink/15 bg-surface p-1.5 text-muted transition hover:border-ink/40 hover:text-terracotta"
                  title="Đăng xuất"
                  aria-label="Đăng xuất"
                >
                  <LogOut className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </header>

          {decksLoading ? (
            <main className="mx-auto max-w-xl px-5 py-16 text-center text-sm text-muted">
              Đang tải bộ thẻ...
            </main>
          ) : !activeDeck ? (
            <main className="mx-auto max-w-xl px-5 py-16 text-center">
              <div className="rounded-md border border-ink/15 bg-surface p-8">
                <h1 className="font-serif text-2xl font-semibold text-ink">
                  Không tìm thấy bộ thẻ này
                </h1>
                <p className="mt-2 text-sm text-muted">
                  Bộ thẻ có thể đã bị xóa hoặc thuộc về tài khoản khác.
                </p>
                <button
                  type="button"
                  onClick={() => navigate('/')}
                  className="mt-5 inline-flex items-center gap-1.5 rounded-md bg-terracotta px-4 py-2 text-sm font-medium text-surface hover:bg-terracotta/90"
                >
                  <ArrowLeft className="h-4 w-4" />
                  <span>Về trang chủ</span>
                </button>
              </div>
            </main>
          ) : route.page === 'flashcard' ? (
            <FlashcardMode
              userId={userId}
              deck={activeDeck}
              onExit={() => navigate(buildDeckPath(activeDeck.id))}
              onUpdateCardStatus={handleUpdateCardStatus}
            />
          ) : route.page === 'learn' ? (
            <LearnMode
              userId={userId}
              deck={activeDeck}
              onExit={() => navigate(buildDeckPath(activeDeck.id))}
              onUpdateCardStatus={handleUpdateCardStatus}
            />
          ) : route.page === 'test' ? (
            <TestMode
              deck={activeDeck}
              onExit={() => navigate(buildDeckPath(activeDeck.id))}
            />
          ) : (
            <DeckDetail
              deck={activeDeck}
              onBack={() => navigate('/')}
              onStartFlashcard={() =>
                navigate(buildDeckPath(activeDeck.id, 'flashcard'))
              }
              onStartLearn={() =>
                navigate(buildDeckPath(activeDeck.id, 'learn'))
              }
              onStartTest={() =>
                navigate(buildDeckPath(activeDeck.id, 'test'))
              }
              onEditDeck={handleOpenEditModal}
              onDeleteDeck={handleDeleteDeck}
              onAddCard={handleAddCard}
              onBulkAddCards={handleBulkAddCards}
              onUpdateCard={handleUpdateCard}
              onDeleteCard={handleDeleteCard}
              onBulkDeleteCards={handleBulkDeleteCards}
            />
          )}
        </div>
      )}

      <DeckFormModal
        isOpen={isModalOpen}
        initialDeck={editingDeck}
        onClose={() => {
          setIsModalOpen(false);
          setEditingDeck(null);
        }}
        onSubmit={handleSubmitDeckModal}
      />
    </>
  );
}
