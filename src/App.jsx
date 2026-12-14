import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, BookOpen } from 'lucide-react';
import Navbar from './components/Layout/Navbar';
import HomeView from './components/DeckManager/HomeView';
import DeckDetail from './components/DeckManager/DeckDetail';
import DeckFormModal from './components/DeckManager/DeckFormModal';
import FlashcardMode from './components/Flashcard/FlashcardMode';
import LearnMode from './components/Learn/LearnMode';
import {
  createId,
  loadDecks,
  resetToSampleDecks,
  saveDecks,
} from './utils/storage';
import { buildDeckPath, useRouter } from './utils/router';

export default function App() {
  const [decks, setDecks] = useState(() => loadDecks());
  const [selectedCategory, setSelectedCategory] = useState('Tất cả');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingDeck, setEditingDeck] = useState(null);

  const { route, navigate } = useRouter();

  useEffect(() => {
    saveDecks(decks);
  }, [decks]);

  const categories = useMemo(() => {
    const unique = Array.from(new Set(decks.map((d) => d.category || 'Khác')));
    return ['Tất cả', ...unique];
  }, [decks]);

  const activeDeck = route.deckId
    ? decks.find((d) => d.id === route.deckId) || null
    : null;

  const touchDeckOpened = (deckId) => {
    const now = new Date().toISOString();
    setDecks((prev) =>
      prev.map((d) => (d.id === deckId ? { ...d, lastOpenedAt: now } : d))
    );
  };

  // Cập nhật thời điểm mở gần nhất khi truy cập trực tiếp bằng URL / tab mới
  useEffect(() => {
    if (!route.deckId) return;
    touchDeckOpened(route.deckId);
  }, [route.deckId]);

  // Đồng bộ tiêu đề tab trình duyệt theo từng trang riêng
  useEffect(() => {
    if (!activeDeck) {
      document.title = 'Sổ Từ Vựng — Học Tiếng Anh';
      return;
    }
    if (route.page === 'flashcard') {
      document.title = `Thẻ ghi nhớ: ${activeDeck.title} — Sổ Từ Vựng`;
    } else if (route.page === 'learn') {
      document.title = `Học: ${activeDeck.title} — Sổ Từ Vựng`;
    } else {
      document.title = `${activeDeck.title} — Sổ Từ Vựng`;
    }
  }, [activeDeck, route.page]);

  const handleOpenCreateModal = () => {
    setEditingDeck(null);
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (deck) => {
    setEditingDeck(deck);
    setIsModalOpen(true);
  };

  const handleSubmitDeckModal = ({ title, description, category }) => {
    if (editingDeck) {
      setDecks((prev) =>
        prev.map((d) =>
          d.id === editingDeck.id ? { ...d, title, description, category } : d
        )
      );
    } else {
      const newDeck = {
        id: createId('deck'),
        title,
        description,
        category,
        createdAt: new Date().toISOString(),
        lastOpenedAt: new Date().toISOString(),
        cards: [],
      };
      setDecks((prev) => [newDeck, ...prev]);
      navigate(buildDeckPath(newDeck.id));
    }
    setIsModalOpen(false);
    setEditingDeck(null);
  };

  const handleDeleteDeck = (deck) => {
    const confirmed = window.confirm(`Xóa bộ thẻ "${deck.title}"?`);
    if (!confirmed) return;
    setDecks((prev) => prev.filter((d) => d.id !== deck.id));
    if (route.deckId === deck.id) {
      navigate('/', { replace: true });
    }
  };

  const handleResetSamples = () => {
    const samples = resetToSampleDecks();
    setDecks(samples);
    setSelectedCategory('Tất cả');
  };

  const handleAddCard = (deckId, cardData) => {
    const newCard = {
      id: createId('card'),
      ...cardData,
      status: 'new',
    };
    setDecks((prev) =>
      prev.map((d) =>
        d.id === deckId ? { ...d, cards: [...d.cards, newCard] } : d
      )
    );
  };

  const handleBulkAddCards = (deckId, cardsList) => {
    if (!cardsList || cardsList.length === 0) return;
    const newCards = cardsList.map((item) => ({
      id: createId('card'),
      term: item.term,
      phonetic: item.phonetic || '',
      definition: item.definition,
      example: item.example || '',
      status: 'new',
    }));
    setDecks((prev) =>
      prev.map((d) =>
        d.id === deckId ? { ...d, cards: [...d.cards, ...newCards] } : d
      )
    );
  };

  const handleUpdateCard = (deckId, cardId, updatedData) => {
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
  };

  const handleDeleteCard = (deckId, cardId) => {
    const confirmed = window.confirm('Xóa từ này khỏi bộ thẻ?');
    if (!confirmed) return;
    setDecks((prev) =>
      prev.map((d) =>
        d.id === deckId
          ? { ...d, cards: d.cards.filter((c) => c.id !== cardId) }
          : d
      )
    );
  };

  const handleBulkDeleteCards = (deckId, cardIds) => {
    if (!cardIds || cardIds.length === 0) return;
    const confirmed = window.confirm(
      `Xóa ${cardIds.length} từ đã chọn khỏi bộ thẻ?`
    );
    if (!confirmed) return false;
    const idSet = new Set(cardIds);
    setDecks((prev) =>
      prev.map((d) =>
        d.id === deckId
          ? { ...d, cards: d.cards.filter((c) => !idSet.has(c.id)) }
          : d
      )
    );
    return true;
  };

  const isHomePage = route.page === 'home';

  return (
    <>
      {isHomePage ? (
        /* Trang chủ: bố cục 2 cột giữ nguyên */
        <div className="min-h-screen bg-paper text-ink lg:flex">
          <Navbar
            decks={decks}
            activeDeckId={null}
            categories={categories}
            selectedCategory={selectedCategory}
            onSelectCategory={setSelectedCategory}
            onGoHome={() => navigate('/')}
            onCreateDeck={handleOpenCreateModal}
          />

          <div className="min-w-0 flex-1">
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

              <a
                href="/"
                onClick={(e) => {
                  if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) {
                    return;
                  }
                  e.preventDefault();
                  navigate('/');
                }}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-ink/15 bg-surface px-3 py-1.5 text-xs font-medium text-ink transition hover:border-ink/40"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Trang chủ</span>
              </a>
            </div>
          </header>

          {!activeDeck ? (
            <main className="mx-auto max-w-xl px-5 py-16 text-center">
              <div className="rounded-md border border-ink/15 bg-surface p-8">
                <h1 className="font-serif text-2xl font-semibold text-ink">
                  Không tìm thấy bộ thẻ này
                </h1>
                <p className="mt-2 text-sm text-muted">
                  Bộ thẻ có thể đã bị xóa hoặc đường dẫn không đúng.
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
              deck={activeDeck}
              onExit={() => navigate(buildDeckPath(activeDeck.id))}
              onUpdateCardStatus={handleUpdateCardStatus}
            />
          ) : route.page === 'learn' ? (
            <LearnMode
              deck={activeDeck}
              onExit={() => navigate(buildDeckPath(activeDeck.id))}
              onUpdateCardStatus={handleUpdateCardStatus}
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
