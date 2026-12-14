import { RotateCw, Volume2 } from 'lucide-react';
import { speakEnglish } from '../../utils/speech';

const STATUS_BADGE = {
  mastered: {
    label: 'Đã thuộc',
    className: 'border-sage/30 bg-sage/10 text-sage',
  },
  learning: {
    label: 'Cần học lại',
    className: 'border-terracotta/30 bg-terracotta/10 text-terracotta',
  },
  new: {
    label: 'Chưa học',
    className: 'border-ink/15 bg-paper text-muted',
  },
};

export default function FlashcardCard({ card, isFlipped, onFlip }) {
  const statusInfo = STATUS_BADGE[card.status || 'new'] || STATUS_BADGE.new;

  const handleSpeakTerm = (e) => {
    e.stopPropagation();
    speakEnglish(card.term);
  };

  const handleSpeakExample = (e) => {
    e.stopPropagation();
    speakEnglish(card.example, 0.92);
  };

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onFlip}
      onKeyDown={(e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          onFlip();
        }
      }}
      aria-label={isFlipped ? 'Lật sang mặt trước' : 'Lật sang mặt sau'}
      className="perspective-1000 h-80 w-full cursor-pointer select-none focus:outline-none sm:h-96"
    >
      <div
        className={`preserve-3d relative h-full w-full transition-transform duration-500 ${
          isFlipped ? 'rotate-y-180' : ''
        }`}
      >
        {/* Front Face: English Term + Phonetic */}
        <div className="backface-hidden absolute inset-0 flex flex-col justify-between rounded-md border border-ink/15 bg-surface p-6 sm:p-8">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium uppercase tracking-wider text-muted">
              Tiếng Anh
            </span>

            <div className="flex items-center gap-2">
              <span
                className={`rounded-sm border px-2 py-0.5 text-[11px] font-medium ${statusInfo.className}`}
              >
                {statusInfo.label}
              </span>
              <button
                type="button"
                onClick={handleSpeakTerm}
                className="rounded-md border border-ink/15 bg-paper p-2 text-ink transition hover:border-terracotta hover:text-terracotta"
                title="Nghe phát âm"
                aria-label={`Phát âm ${card.term}`}
              >
                <Volume2 className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="my-auto flex flex-col items-center px-2 text-center">
            <h2 className="font-serif text-4xl font-semibold tracking-tight text-ink sm:text-5xl">
              {card.term}
            </h2>
            {card.phonetic && (
              <p className="mt-3 text-base text-muted">{card.phonetic}</p>
            )}
          </div>

          <div className="flex items-center justify-center gap-1.5 text-xs text-muted">
            <RotateCw className="h-3.5 w-3.5" />
            <span>Bấm vào thẻ hoặc nhấn Space để xem nghĩa</span>
          </div>
        </div>

        {/* Back Face: Vietnamese Meaning + Example */}
        <div className="backface-hidden rotate-y-180 absolute inset-0 flex flex-col justify-between rounded-md border border-ink/25 bg-surface p-6 sm:p-8">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium uppercase tracking-wider text-muted">
              Nghĩa tiếng Việt
            </span>

            <div className="flex items-center gap-2">
              <span className="font-serif text-sm font-medium text-muted">
                {card.term}
              </span>
              <button
                type="button"
                onClick={handleSpeakTerm}
                className="rounded-md border border-ink/15 bg-paper p-2 text-ink transition hover:border-terracotta hover:text-terracotta"
                title="Nghe lại từ"
                aria-label={`Phát âm ${card.term}`}
              >
                <Volume2 className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="my-auto flex flex-col items-center px-2 text-center">
            <p className="whitespace-pre-line text-xl font-medium leading-relaxed text-ink sm:text-2xl">
              {card.definition}
            </p>

            {card.example && (
              <div className="mt-5 flex max-w-lg items-start gap-2 rounded-md border border-ink/10 bg-paper px-4 py-3 text-left">
                <p className="flex-1 whitespace-pre-line text-sm italic leading-relaxed text-muted">
                  {card.example}
                </p>
                <button
                  type="button"
                  onClick={handleSpeakExample}
                  className="shrink-0 rounded-sm p-1 text-muted transition hover:text-terracotta"
                  title="Nghe câu ví dụ"
                  aria-label="Nghe câu ví dụ"
                >
                  <Volume2 className="h-4 w-4" />
                </button>
              </div>
            )}
          </div>

          <div className="flex items-center justify-center gap-1.5 text-xs text-muted">
            <RotateCw className="h-3.5 w-3.5" />
            <span>Nhấn Space để lật lại mặt trước</span>
          </div>
        </div>
      </div>
    </div>
  );
}
