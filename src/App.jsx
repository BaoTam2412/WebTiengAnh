import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowLeft, BookOpen, CloudUpload, LogOut, X } from 'lucide-react';
import Navbar from './components/Layout/Navbar';
import HomeView from './components/DeckManager/HomeView';
import FolderView from './components/DeckManager/FolderView';
import DeckDetail from './components/DeckManager/DeckDetail';
import DeckFormModal from './components/DeckManager/DeckFormModal';
import FolderFormModal from './components/DeckManager/FolderFormModal';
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
  moveDecksToFolderInDb,
  renameFolderInDecksDb,
  touchDeckOpenedInDb,
  updateCardInDb,
  updateCardReviewInDb,
  updateCardStatusInDb,
  updateDeckInDb,
} from './services/deckService';
import { calculateNextSrs } from './utils/srs';
import { clearCloudProgress, clearLocalProgress } from './utils/studyProgress';
import {
  createCloudFolder,
  deleteCloudFolder,
  fetchCloudFolders,
  loadLocalFolders,
  renameCloudFolder,
  saveLocalFolders,
} from './services/folderService';
import {
  getLegacyLocalDecks,
  isLocalDecksMigrated,
  markLocalDecksMigrated,
} from './utils/storage';
import { buildDeckPath, buildFolderPath, useRouter } from './utils/router';

export default function App() {
  const { user, loading: authLoading, signOut } = useAuth();
  const { route, navigate } = useRouter();

  const [decks, setDecks] = useState([]);
  const [savedFolders, setSavedFolders] = useState([]);
  const [decksLoading, setDecksLoading] = useState(false);
  const [dbError, setDbError] = useState('');

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingDeck, setEditingDeck] = useState(null);
  const [defaultDeckFolder, setDefaultDeckFolder] = useState('');

  const [isFolderModalOpen, setIsFolderModalOpen] = useState(false);
  const [renamingFolderName, setRenamingFolderName] = useState('');

  const [legacyDecks, setLegacyDecks] = useState([]);
  const [migrating, setMigrating] = useState(false);
  const [studyScope, setStudyScope] = useState(null); // { deckId, mode, scope, cardIds }

  const userId = user?.id || null;

  // Chuyển về trang chủ nếu đã đăng nhập mà đang đứng ở /login
  useEffect(() => {
    if (userId && route.page === 'login') {
      navigate('/', { replace: true });
    }
  }, [userId, route.page, navigate]);

  // Tải danh sách bộ thẻ & thư mục của tài khoản
  useEffect(() => {
    if (!userId) {
      setDecks([]);
      setSavedFolders([]);
      setLegacyDecks([]);
      setDbError('');
      return;
    }

    let isCancelled = false;
    setDecksLoading(true);
    setDbError('');
    setSavedFolders(loadLocalFolders(userId));

    Promise.all([fetchUserDecks(userId), fetchCloudFolders(userId)])
      .then(([deckRows, cloudFolders]) => {
        if (isCancelled) return;
        setDecks(deckRows);
        if (Array.isArray(cloudFolders)) {
          setSavedFolders((prev) => {
            const merged = Array.from(new Set([...prev, ...cloudFolders]));
            saveLocalFolders(userId, merged);
            return merged;
          });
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

  // Hợp nhất thư mục tự tạo + mọi thư mục (category) đang có trong các bộ thẻ
  const allFolders = useMemo(() => {
    const deckFolders = decks.map((d) => (d.category || 'Khác').trim()).filter(Boolean);
    const merged = [...savedFolders, ...deckFolders];
    return Array.from(new Set(merged));
  }, [savedFolders, decks]);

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

  // Đồng bộ tiêu đề tab trình duyệt theo từng trang (Trang chủ / Thư mục / Bộ thẻ / Học / Kiểm tra)
  useEffect(() => {
    if (!user) {
      document.title = 'Đăng nhập — Sổ Từ Vựng';
      return;
    }
    if (route.page === 'folder' && route.folderName) {
      document.title = `${route.folderName} — Sổ Từ Vựng`;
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
  }, [user, activeDeck, route.page, route.folderName]);

  // ---------------- FOLDER HANDLERS ----------------
  const handleOpenCreateFolderModal = () => {
    setRenamingFolderName('');
    setIsFolderModalOpen(true);
  };

  const handleOpenRenameFolderModal = (folderName) => {
    setRenamingFolderName(folderName);
    setIsFolderModalOpen(true);
  };

  const handleSubmitFolderModal = async (newName) => {
    if (!userId) return;
    setDbError('');

    if (renamingFolderName) {
      const oldName = renamingFolderName;
      if (oldName === newName) {
        setIsFolderModalOpen(false);
        setRenamingFolderName('');
        return;
      }

      const prevDecks = decks;
      const prevFolders = savedFolders;

      // Optimistic update: đổi tên thư mục và toàn bộ bộ thẻ trong thư mục đó
      setDecks((prev) =>
        prev.map((d) =>
          (d.category || 'Khác') === oldName ? { ...d, category: newName } : d
        )
      );
      setSavedFolders((prev) => {
        const replaced = prev.map((f) => (f === oldName ? newName : f));
        if (!replaced.includes(newName)) replaced.push(newName);
        const unique = Array.from(new Set(replaced));
        saveLocalFolders(userId, unique);
        return unique;
      });

      setIsFolderModalOpen(false);
      setRenamingFolderName('');

      if (route.page === 'folder' && route.folderName === oldName) {
        navigate(buildFolderPath(newName), { replace: true });
      }

      try {
        await renameFolderInDecksDb(userId, oldName, newName);
        await renameCloudFolder(userId, oldName, newName);
      } catch (err) {
        setDecks(prevDecks);
        setSavedFolders(prevFolders);
        saveLocalFolders(userId, prevFolders);
        setDbError(err?.message || 'Không thể đổi tên thư mục.');
      }
    } else {
      // Tạo thư mục mới và mở thẳng trang thư mục đó
      setSavedFolders((prev) => {
        const next = Array.from(new Set([...prev, newName]));
        saveLocalFolders(userId, next);
        return next;
      });
      setIsFolderModalOpen(false);
      navigate(buildFolderPath(newName));
      createCloudFolder(userId, newName).catch(() => {});
    }
  };

  const handleDeleteFolder = async (folderName) => {
    if (!userId) return;
    const decksInFolder = decks.filter(
      (d) => (d.category || 'Khác') === folderName
    );

    if (folderName === 'Khác' && decksInFolder.length > 0) {
      window.alert(
        'Thư mục "Khác" đang chứa bộ thẻ. Hãy chuyển bộ thẻ sang thư mục khác hoặc đổi tên thư mục này.'
      );
      return;
    }

    const message =
      decksInFolder.length > 0
        ? `Xóa thư mục "${folderName}"? (${decksInFolder.length} bộ thẻ bên trong sẽ được chuyển sang thư mục "Khác", không bị mất từ vựng.)`
        : `Xóa thư mục trống "${folderName}"?`;

    if (!window.confirm(message)) return;

    setDbError('');
    const prevDecks = decks;
    const prevFolders = savedFolders;

    if (decksInFolder.length > 0) {
      setDecks((prev) =>
        prev.map((d) =>
          (d.category || 'Khác') === folderName ? { ...d, category: 'Khác' } : d
        )
      );
    }
    setSavedFolders((prev) => {
      const next = prev.filter((f) => f !== folderName);
      saveLocalFolders(userId, next);
      return next;
    });

    if (route.page === 'folder' && route.folderName === folderName) {
      navigate('/', { replace: true });
    }

    try {
      if (decksInFolder.length > 0) {
        await renameFolderInDecksDb(userId, folderName, 'Khác');
      }
      await deleteCloudFolder(userId, folderName);
    } catch (err) {
      setDecks(prevDecks);
      setSavedFolders(prevFolders);
      saveLocalFolders(userId, prevFolders);
      setDbError(err?.message || 'Không thể xóa thư mục.');
    }
  };

  const handleMoveDecksToFolder = async (deckIds, targetFolder) => {
    if (!userId || !deckIds || deckIds.length === 0) return;
    setDbError('');
    const idSet = new Set(deckIds);
    const prevDecks = decks;

    setDecks((prev) =>
      prev.map((d) =>
        idSet.has(d.id) ? { ...d, category: targetFolder } : d
      )
    );

    try {
      await moveDecksToFolderInDb(userId, deckIds, targetFolder);
    } catch (err) {
      setDecks(prevDecks);
      setDbError(err?.message || 'Không thể chuyển bộ thẻ vào thư mục.');
    }
  };

  // ---------------- LEGACY & AUTH HANDLERS ----------------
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

  // ---------------- DECK & CARD HANDLERS ----------------
  const handleOpenCreateModal = (presetFolder = '') => {
    setEditingDeck(null);
    setDefaultDeckFolder(
      presetFolder || (route.page === 'folder' ? route.folderName || '' : '')
    );
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (deck) => {
    setEditingDeck(deck);
    setDefaultDeckFolder('');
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

  const handleReviewCard = (deckId, cardId, quality) => {
    const targetDeck = decks.find((d) => d.id === deckId);
    const targetCard = targetDeck?.cards.find((c) => c.id === cardId);
    if (!targetCard) return;

    const nextSrs = calculateNextSrs(targetCard, quality);
    setDecks((prev) =>
      prev.map((d) => {
        if (d.id !== deckId) return d;
        return {
          ...d,
          cards: d.cards.map((c) =>
            c.id === cardId ? { ...c, ...nextSrs } : c
          ),
        };
      })
    );

    updateCardReviewInDb(userId, cardId, nextSrs).catch((err) => {
      setDbError(err?.message || 'Không thể lưu lịch ôn lặp lại ngắt quãng.');
    });
  };

  const handleStartStudyMode = (deckId, mode, scopeConfig) => {
    const modeKey = mode === 'flashcard' ? 'flashcard' : 'learn';
    // Xóa tiến trình cũ khi người dùng chọn phạm vi ôn tập mới từ hộp thoại
    if (scopeConfig) {
      clearLocalProgress(userId, deckId, modeKey);
      clearCloudProgress(userId, deckId, modeKey);
      setStudyScope({
        deckId,
        mode: modeKey,
        scope: scopeConfig.scope || 'all',
        cardIds: scopeConfig.cardIds || null,
      });
    } else {
      setStudyScope(null);
    }
    navigate(buildDeckPath(deckId, mode));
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

  const isSidebarLayout =
    route.page === 'home' || route.page === 'login' || route.page === 'folder';
  const activeFolderName = route.page === 'folder' ? route.folderName : null;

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

      {isSidebarLayout ? (
        /* Trang chủ (Mở gần đây) & Trang riêng từng Thư mục (/folder/:name) */
        <div className="min-h-screen bg-paper text-ink lg:flex">
          <Navbar
            user={user}
            decks={decks}
            folders={allFolders}
            activeFolderName={activeFolderName}
            onGoHome={() => navigate('/')}
            onSelectFolder={(folderName) =>
              navigate(buildFolderPath(folderName))
            }
            onCreateFolder={handleOpenCreateFolderModal}
            onRenameFolder={handleOpenRenameFolderModal}
            onDeleteFolder={handleDeleteFolder}
            onCreateDeck={() => handleOpenCreateModal()}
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
                Đang tải dữ liệu...
              </main>
            ) : activeFolderName ? (
              <FolderView
                folderName={activeFolderName}
                allDecks={decks}
                onSelectDeck={(id) => {
                  touchDeckOpened(id);
                  navigate(buildDeckPath(id));
                }}
                onCreateDeckInFolder={(name) => handleOpenCreateModal(name)}
                onRenameFolder={handleOpenRenameFolderModal}
                onDeleteFolder={handleDeleteFolder}
                onMoveDecksToFolder={handleMoveDecksToFolder}
                onEditDeck={handleOpenEditModal}
                onDeleteDeck={handleDeleteDeck}
              />
            ) : (
              <HomeView
                decks={decks}
                onSelectDeck={(id) => {
                  touchDeckOpened(id);
                  navigate(buildDeckPath(id));
                }}
                onSelectFolder={(folderName) =>
                  navigate(buildFolderPath(folderName))
                }
                onCreateDeck={() => handleOpenCreateModal('')}
                onEditDeck={handleOpenEditModal}
                onDeleteDeck={handleDeleteDeck}
                onResetSamples={handleResetSamples}
              />
            )}
          </div>
        </div>
      ) : (
        /* Trang riêng biệt cho từng bộ thẻ / chế độ học / kiểm tra */
        <div className="min-h-screen bg-paper text-ink">
          <header className="sticky top-0 z-20 border-b border-ink/15 bg-paper/95">
            <div className="mx-auto flex h-14 max-w-5xl items-center justify-between gap-3 px-5 sm:px-8">
              <div className="flex min-w-0 items-center gap-2.5">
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
                    <span className="hidden text-muted sm:inline">/</span>
                    <a
                      href={buildFolderPath(activeDeck.category || 'Khác')}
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
                        navigate(
                          buildFolderPath(activeDeck.category || 'Khác')
                        );
                      }}
                      className="hidden shrink-0 text-sm text-muted transition hover:text-ink sm:inline"
                    >
                      {activeDeck.category || 'Khác'}
                    </a>
                    <span className="text-muted">/</span>
                    <span className="truncate text-sm text-ink">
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
              studyScope={
                studyScope &&
                studyScope.deckId === activeDeck.id &&
                studyScope.mode === 'flashcard'
                  ? studyScope
                  : null
              }
              onExit={() => navigate(buildDeckPath(activeDeck.id))}
              onUpdateCardStatus={handleUpdateCardStatus}
              onReviewCard={handleReviewCard}
            />
          ) : route.page === 'learn' ? (
            <LearnMode
              userId={userId}
              deck={activeDeck}
              studyScope={
                studyScope &&
                studyScope.deckId === activeDeck.id &&
                studyScope.mode === 'learn'
                  ? studyScope
                  : null
              }
              onExit={() => navigate(buildDeckPath(activeDeck.id))}
              onUpdateCardStatus={handleUpdateCardStatus}
              onReviewCard={handleReviewCard}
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
              onStartFlashcard={(scopeConfig) =>
                handleStartStudyMode(activeDeck.id, 'flashcard', scopeConfig)
              }
              onStartLearn={(scopeConfig) =>
                handleStartStudyMode(activeDeck.id, 'learn', scopeConfig)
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
        defaultFolder={defaultDeckFolder}
        folders={allFolders}
        onClose={() => {
          setIsModalOpen(false);
          setEditingDeck(null);
          setDefaultDeckFolder('');
        }}
        onSubmit={handleSubmitDeckModal}
      />

      <FolderFormModal
        isOpen={isFolderModalOpen}
        initialName={renamingFolderName}
        existingFolders={allFolders}
        onClose={() => {
          setIsFolderModalOpen(false);
          setRenamingFolderName('');
        }}
        onSubmit={handleSubmitFolderModal}
      />
    </>
  );
}
