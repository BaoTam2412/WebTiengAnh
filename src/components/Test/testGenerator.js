function shuffleArray(list) {
  const arr = [...list];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function normalizeTestAnswer(str) {
  return (str || '')
    .replace(/\([^)]*\)/g, '')
    .replace(/[’']/g, "'")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
}

export function getDefaultTestOptions(cardCount) {
  const canMulti = cardCount >= 2;
  return {
    questionCount: Math.min(20, Math.max(1, cardCount)),
    types: {
      truefalse: canMulti,
      mcq: canMulti,
      matching: canMulti,
      written: true,
    },
    answerInEnglish: true,
    answerInVietnamese: false,
  };
}

function pickAnswerLang(options) {
  if (options.answerInEnglish && options.answerInVietnamese) {
    return Math.random() < 0.5 ? 'en' : 'vi';
  }
  if (options.answerInVietnamese && !options.answerInEnglish) {
    return 'vi';
  }
  return 'en';
}

/**
 * Sinh bài kiểm tra gồm các khối câu hỏi theo đúng thứ tự Quizlet:
 * 1. Đúng/Sai -> 2. Trắc nghiệm -> 3. Ghép thẻ -> 4. Tự luận
 */
export function generateTestBlocks(allCards, options, sourceCards = allCards) {
  if (!sourceCards || sourceCards.length === 0) return [];

  const totalWanted = Math.max(
    1,
    Math.min(options.questionCount || sourceCards.length, sourceCards.length)
  );
  const pool = shuffleArray(sourceCards).slice(0, totalWanted);
  const canUseDistractors = allCards.length >= 2;

  const enabledTypes = [];
  if (options.types.truefalse && canUseDistractors) enabledTypes.push('truefalse');
  if (options.types.mcq && canUseDistractors) enabledTypes.push('mcq');
  if (options.types.matching && canUseDistractors && pool.length >= 2) {
    enabledTypes.push('matching');
  }
  if (options.types.written || enabledTypes.length === 0) {
    enabledTypes.push('written');
  }

  // Chia đều số câu cho từng dạng đã bật
  const buckets = {
    truefalse: [],
    mcq: [],
    matching: [],
    written: [],
  };

  const baseCount = Math.floor(pool.length / enabledTypes.length);
  let remainder = pool.length % enabledTypes.length;
  let cursor = 0;

  enabledTypes.forEach((type) => {
    const take = baseCount + (remainder > 0 ? 1 : 0);
    if (remainder > 0) remainder -= 1;
    buckets[type] = pool.slice(cursor, cursor + take);
    cursor += take;
  });

  // Nếu Ghép thẻ bị lẻ đúng 1 từ thì chuyển sang Tự luận hoặc Trắc nghiệm
  if (buckets.matching.length === 1) {
    const orphan = buckets.matching.pop();
    if (options.types.written) {
      buckets.written.push(orphan);
    } else if (options.types.mcq && canUseDistractors) {
      buckets.mcq.push(orphan);
    } else if (options.types.truefalse && canUseDistractors) {
      buckets.truefalse.push(orphan);
    } else {
      buckets.written.push(orphan);
    }
  }

  const blocks = [];
  let qNum = 1;

  // 1. Đúng / Sai
  buckets.truefalse.forEach((card) => {
    const shouldBeTrue = Math.random() < 0.5;
    let shownDefinition = card.definition;
    let isTrue = true;

    if (!shouldBeTrue) {
      const others = allCards.filter((c) => c.id !== card.id);
      if (others.length > 0) {
        const fakeCard = others[Math.floor(Math.random() * others.length)];
        shownDefinition = fakeCard.definition;
        isTrue = false;
      }
    }

    blocks.push({
      id: `q-tf-${qNum}-${card.id}`,
      type: 'truefalse',
      number: qNum,
      card,
      shownDefinition,
      isTrue,
    });
    qNum += 1;
  });

  // 2. Trắc nghiệm (Nhiều lựa chọn)
  buckets.mcq.forEach((card) => {
    const answerLang = pickAnswerLang(options);
    const distractors = shuffleArray(
      allCards.filter((c) => c.id !== card.id)
    ).slice(0, 3);
    const choices = shuffleArray([card, ...distractors]).map((c) => ({
      cardId: c.id,
      label: answerLang === 'en' ? c.term : c.definition,
      phonetic: c.phonetic || '',
    }));

    blocks.push({
      id: `q-mcq-${qNum}-${card.id}`,
      type: 'mcq',
      number: qNum,
      card,
      answerLang,
      promptLabel: answerLang === 'en' ? 'Định nghĩa' : 'Thuật ngữ',
      promptText: answerLang === 'en' ? card.definition : card.term,
      choices,
      correctCardId: card.id,
    });
    qNum += 1;
  });

  // 3. Ghép thẻ (mỗi nhóm tối đa 5 cặp giống Quizlet)
  const MATCH_GROUP_SIZE = 5;
  for (let i = 0; i < buckets.matching.length; i += MATCH_GROUP_SIZE) {
    const chunk = buckets.matching.slice(i, i + MATCH_GROUP_SIZE);
    // Nếu còn dư đúng 1 từ ở nhóm cuối thì gộp vào nhóm trước (nếu có)
    if (chunk.length === 1 && blocks.length > 0 && blocks[blocks.length - 1].type === 'matching') {
      const prevBlock = blocks[blocks.length - 1];
      const extraCard = chunk[0];
      const answerLang = prevBlock.answerLang;
      prevBlock.items.push({
        id: `q-match-${qNum}-${extraCard.id}`,
        number: qNum,
        card: extraCard,
        promptText: answerLang === 'en' ? extraCard.definition : extraCard.term,
        correctChipId: extraCard.id,
        correctLabel: answerLang === 'en' ? extraCard.term : extraCard.definition,
      });
      prevBlock.chips = shuffleArray([
        ...prevBlock.chips,
        {
          chipId: extraCard.id,
          label: answerLang === 'en' ? extraCard.term : extraCard.definition,
        },
      ]);
      prevBlock.endNumber = qNum;
      qNum += 1;
      continue;
    }

    const answerLang = pickAnswerLang(options);
    const startNumber = qNum;
    const items = chunk.map((card) => {
      const itemNumber = qNum;
      qNum += 1;
      return {
        id: `q-match-${itemNumber}-${card.id}`,
        number: itemNumber,
        card,
        promptText: answerLang === 'en' ? card.definition : card.term,
        correctChipId: card.id,
        correctLabel: answerLang === 'en' ? card.term : card.definition,
      };
    });

    const chips = shuffleArray(
      chunk.map((card) => ({
        chipId: card.id,
        label: answerLang === 'en' ? card.term : card.definition,
      }))
    );

    blocks.push({
      id: `q-match-group-${startNumber}`,
      type: 'matching',
      startNumber,
      endNumber: qNum - 1,
      answerLang,
      items,
      chips,
    });
  }

  // 4. Tự luận (Điền từ)
  buckets.written.forEach((card) => {
    const answerLang = pickAnswerLang(options);
    blocks.push({
      id: `q-written-${qNum}-${card.id}`,
      type: 'written',
      number: qNum,
      card,
      answerLang,
      promptLabel: answerLang === 'en' ? 'Định nghĩa' : 'Thuật ngữ',
      promptText: answerLang === 'en' ? card.definition : card.term,
      expectedAnswer: answerLang === 'en' ? card.term : card.definition,
    });
    qNum += 1;
  });

  return blocks;
}

/**
 * Trả về danh sách phẳng từng câu hỏi (để đếm tổng số câu, mục lục sidebar, chấm điểm)
 */
export function flattenTestQuestions(blocks) {
  const flat = [];
  blocks.forEach((block) => {
    if (block.type === 'matching') {
      block.items.forEach((item) => {
        flat.push({
          questionId: item.id,
          blockId: block.id,
          type: 'matching',
          number: item.number,
          card: item.card,
          correctChipId: item.correctChipId,
        });
      });
    } else {
      flat.push({
        questionId: block.id,
        blockId: block.id,
        type: block.type,
        number: block.number,
        card: block.card,
        block,
      });
    }
  });
  return flat;
}

export function isQuestionAnswered(flatItem, answers) {
  const val = answers[flatItem.questionId];
  if (flatItem.type === 'truefalse') {
    return val === true || val === false;
  }
  if (flatItem.type === 'mcq' || flatItem.type === 'matching') {
    return Boolean(val);
  }
  if (flatItem.type === 'written') {
    return typeof val === 'string' && val.trim().length > 0;
  }
  return false;
}

export function isQuestionCorrect(flatItem, answers, overrides = {}) {
  if (overrides[flatItem.questionId]) return true;
  const val = answers[flatItem.questionId];

  if (flatItem.type === 'truefalse') {
    return val === flatItem.block.isTrue;
  }
  if (flatItem.type === 'mcq') {
    return val === flatItem.block.correctCardId;
  }
  if (flatItem.type === 'matching') {
    return val === flatItem.correctChipId;
  }
  if (flatItem.type === 'written') {
    if (typeof val !== 'string' || !val.trim()) return false;
    return (
      normalizeTestAnswer(val) ===
      normalizeTestAnswer(flatItem.block.expectedAnswer)
    );
  }
  return false;
}
