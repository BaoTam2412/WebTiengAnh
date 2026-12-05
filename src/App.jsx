import { useEffect, useMemo, useState } from 'react';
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

export default function App() {
  const [decks, setDecks] = useState(() => loadDecks());
  const [activeDeckId, setActiveDeckId] = useState(null);
  const [viewMode, setViewMode] = useState('detail'); // 'detail' | 'flashcard' | 'learn'
  const [selectedCategory, setSelectedCategory] = useState('Tất cả');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingDeck, setEditingDeck] = useState(null);

  useEffect(() => {
    saveDecks(decks);
  }, [decks]);

  const categories = useMemo(() => {
    const unique = Array.from(new Set(decks.map((d) => d.category || 'Khác')));
    return ['Tất cả', ...unique];
  }, [decks]);

  const activeDeck = decks.find((d) => d.id === activeDeckId) || null;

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
        cards: [],
      };
      setDecks((prev) => [newDeck, ...prev]);
      setActiveDeckId(newDeck.id);
      setViewMode('detail');
    }
    setIsModalOpen(false);
    setEditingDeck(null);
  };

  const handleDeleteDeck = (deck) => {
    const confirmed = window.confirm(`Xóa bộ thẻ "${deck.title}"?`);
    if (!confirmed) return;
    setDecks((prev) => prev.filter((d) => d.id !== deck.id));
    if (activeDeckId === deck.id) {
      setActiveDeckId(null);
      setViewMode('detail');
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

  return (
    <div className="min-h-screen bg-paper text-ink lg:flex">
      <Navbar
        decks={decks}
        activeDeckId={activeDeckId}
        categories={categories}
        selectedCategory={selectedCategory}
        onSelectCategory={setSelectedCategory}
        onGoHome={() => {
          setActiveDeckId(null);
          setViewMode('detail');
        }}
        onCreateDeck={handleOpenCreateModal}
      />

      <div className="min-w-0 flex-1">
        {activeDeck ? (
          viewMode === 'flashcard' ? (
            <FlashcardMode
              deck={activeDeck}
              onExit={() => setViewMode('detail')}
              onUpdateCardStatus={handleUpdateCardStatus}
            />
          ) : viewMode === 'learn' ? (
            <LearnMode
              deck={activeDeck}
              onExit={() => setViewMode('detail')}
              onUpdateCardStatus={handleUpdateCardStatus}
            />
          ) : (
            <DeckDetail
              deck={activeDeck}
              onBack={() => {
                setActiveDeckId(null);
                setViewMode('detail');
              }}
              onStartFlashcard={() => setViewMode('flashcard')}
              onStartLearn={() => setViewMode('learn')}
              onEditDeck={handleOpenEditModal}
              onDeleteDeck={handleDeleteDeck}
              onAddCard={handleAddCard}
              onBulkAddCards={handleBulkAddCards}
              onUpdateCard={handleUpdateCard}
              onDeleteCard={handleDeleteCard}
            />
          )
        ) : (
          <HomeView
            decks={decks}
            selectedCategory={selectedCategory}
            onSelectDeck={(id) => {
              setActiveDeckId(id);
              setViewMode('detail');
            }}
            onCreateDeck={handleOpenCreateModal}
            onEditDeck={handleOpenEditModal}
            onDeleteDeck={handleDeleteDeck}
            onResetSamples={handleResetSamples}
          />
        )}
      </div>

      <DeckFormModal
        isOpen={isModalOpen}
        initialDeck={editingDeck}
        onClose={() => {
          setIsModalOpen(false);
          setEditingDeck(null);
        }}
        onSubmit={handleSubmitDeckModal}
      />
    </div>
  );
}
