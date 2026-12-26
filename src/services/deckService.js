import { supabase } from '../lib/supabase';

function mapCardFromDb(row) {
  return {
    id: row.id,
    term: row.term,
    phonetic: row.phonetic || '',
    definition: row.definition,
    example: row.example || '',
    status: row.status || 'new',
    position: row.position ?? 0,
  };
}

function mapDeckFromDb(row) {
  const sortedCards = [...(row.cards || [])]
    .sort((a, b) => {
      const posDiff = (a.position ?? 0) - (b.position ?? 0);
      if (posDiff !== 0) return posDiff;
      return (Date.parse(a.created_at || 0) || 0) - (Date.parse(b.created_at || 0) || 0);
    })
    .map(mapCardFromDb);

  return {
    id: row.id,
    title: row.title,
    description: row.description || '',
    category: row.category || 'Khác',
    createdAt: row.created_at,
    lastOpenedAt: row.last_opened_at || row.created_at,
    cards: sortedCards,
  };
}

export async function fetchUserDecks(userId) {
  const { data, error } = await supabase
    .from('decks')
    .select(
      'id, title, description, category, created_at, last_opened_at, cards(id, term, phonetic, definition, example, status, position, created_at)'
    )
    .eq('user_id', userId)
    .order('last_opened_at', { ascending: false });

  if (error) throw error;
  return (data || []).map(mapDeckFromDb);
}

export async function createDeckInDb(userId, { title, description, category }) {
  const now = new Date().toISOString();
  const { data, error } = await supabase
    .from('decks')
    .insert({
      user_id: userId,
      title,
      description: description || '',
      category: category || 'Khác',
      created_at: now,
      last_opened_at: now,
    })
    .select('id, title, description, category, created_at, last_opened_at')
    .single();

  if (error) throw error;
  return mapDeckFromDb({ ...data, cards: [] });
}

export async function updateDeckInDb(deckId, { title, description, category }) {
  const { error } = await supabase
    .from('decks')
    .update({
      title,
      description: description || '',
      category: category || 'Khác',
    })
    .eq('id', deckId);

  if (error) throw error;
}

export async function renameFolderInDecksDb(userId, oldName, newName) {
  const { error } = await supabase
    .from('decks')
    .update({ category: newName })
    .eq('user_id', userId)
    .eq('category', oldName);

  if (error) throw error;
}

export async function moveDecksToFolderInDb(userId, deckIds, targetFolder) {
  if (!deckIds || deckIds.length === 0) return;
  const { error } = await supabase
    .from('decks')
    .update({ category: targetFolder })
    .eq('user_id', userId)
    .in('id', deckIds);

  if (error) throw error;
}

export async function deleteDeckInDb(deckId) {
  const { error } = await supabase.from('decks').delete().eq('id', deckId);
  if (error) throw error;
}

export async function touchDeckOpenedInDb(deckId, isoTime) {
  const { error } = await supabase
    .from('decks')
    .update({ last_opened_at: isoTime })
    .eq('id', deckId);

  if (error) throw error;
}

export async function addCardInDb(userId, deckId, cardData, position = 0) {
  const { data, error } = await supabase
    .from('cards')
    .insert({
      user_id: userId,
      deck_id: deckId,
      term: cardData.term,
      phonetic: cardData.phonetic || '',
      definition: cardData.definition,
      example: cardData.example || '',
      status: cardData.status || 'new',
      position,
    })
    .select('id, term, phonetic, definition, example, status, position, created_at')
    .single();

  if (error) throw error;
  return mapCardFromDb(data);
}

export async function bulkAddCardsInDb(userId, deckId, cardsList, startPosition = 0) {
  if (!cardsList || cardsList.length === 0) return [];

  const rows = cardsList.map((item, idx) => ({
    user_id: userId,
    deck_id: deckId,
    term: item.term,
    phonetic: item.phonetic || '',
    definition: item.definition,
    example: item.example || '',
    status: item.status || 'new',
    position: startPosition + idx,
  }));

  const { data, error } = await supabase
    .from('cards')
    .insert(rows)
    .select('id, term, phonetic, definition, example, status, position, created_at');

  if (error) throw error;
  return (data || [])
    .sort((a, b) => (a.position ?? 0) - (b.position ?? 0))
    .map(mapCardFromDb);
}

export async function updateCardInDb(cardId, updatedData) {
  const { error } = await supabase
    .from('cards')
    .update({
      term: updatedData.term,
      phonetic: updatedData.phonetic || '',
      definition: updatedData.definition,
      example: updatedData.example || '',
    })
    .eq('id', cardId);

  if (error) throw error;
}

export async function updateCardStatusInDb(cardId, status) {
  const { error } = await supabase
    .from('cards')
    .update({ status })
    .eq('id', cardId);

  if (error) throw error;
}

export async function deleteCardInDb(cardId) {
  const { error } = await supabase.from('cards').delete().eq('id', cardId);
  if (error) throw error;
}

export async function bulkDeleteCardsInDb(cardIds) {
  if (!cardIds || cardIds.length === 0) return;
  const { error } = await supabase.from('cards').delete().in('id', cardIds);
  if (error) throw error;
}

export async function importDecksToDb(userId, sourceDecks) {
  const importedDecks = [];

  for (const deck of sourceDecks) {
    const createdDeck = await createDeckInDb(userId, {
      title: deck.title,
      description: deck.description || '',
      category: deck.category || 'Khác',
    });

    const cards = deck.cards || [];
    if (cards.length > 0) {
      const createdCards = await bulkAddCardsInDb(
        userId,
        createdDeck.id,
        cards,
        0
      );
      createdDeck.cards = createdCards;
    }

    importedDecks.push(createdDeck);
  }

  return importedDecks;
}
