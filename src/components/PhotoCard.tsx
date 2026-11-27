import { useState } from 'react';
import { PROBLEM_COPY, REASON_COPY, type ReasonCopy } from '../features/upload/reasons.ts';
import type { Card } from '../features/upload/types.ts';
import { ImageIcon, RetryIcon, Spinner, TrashIcon } from './icons.tsx';

interface Props {
  card: Card;
  onDelete: (card: Card) => void;
  onRetry: (card: Card) => void;
}

/** Underlined reason label; the explanation appears on hover and on keyboard focus. */
const TOOLTIP_WIDTH = 220;
const VIEWPORT_MARGIN = 12;

function ReasonLabel({ copy }: { copy: ReasonCopy }) {
  const [alignRight, setAlignRight] = useState(false);

  // Decide on hover/focus (not render) because it depends on where the label currently is on screen.
  const place = (el: HTMLElement) => {
    const { left } = el.getBoundingClientRect();
    setAlignRight(left + TOOLTIP_WIDTH > window.innerWidth - VIEWPORT_MARGIN);
  };

  return (
    <span className="reason" onMouseEnter={(e) => place(e.currentTarget)} onFocus={(e) => place(e.currentTarget)}>
      <button type="button" className="reason__label">
        {copy.label}
      </button>
      <span role="tooltip" className={`reason__tooltip${alignRight ? ' is-right' : ''}`}>
        <strong>Try again</strong>
        <span>{copy.description}</span>
      </span>
    </span>
  );
}

export function PhotoCard({ card, onDelete, onRetry }: Props) {
  const processing = card.kind === 'processing';
  const reasonCopies: ReasonCopy[] =
    card.kind === 'rejected'
      ? card.reasons.map((r) => REASON_COPY[r])
      : card.kind === 'failed'
        ? [PROBLEM_COPY.failed]
        : card.kind === 'interrupted'
          ? [PROBLEM_COPY.interrupted]
          : card.kind === 'uploadError'
            ? [PROBLEM_COPY.uploadError]
            : [];

  return (
    <li className={`photo photo--${card.kind}`}>
      <div className="photo__frame">
        {card.previewUrl ? (
          <img className={`photo__img${processing ? ' is-blurred' : ''}`} src={card.previewUrl} alt={processing ? `Checking ${card.name}` : card.name} loading="lazy" draggable={false} />
        ) : (
          <div className="photo__placeholder" aria-hidden>
            {/* While processing, the overlay spinner is the only indicator (no overlapping icons). */}
            {!processing && <ImageIcon size={28} />}
          </div>
        )}

        {processing && (
          <div className="photo__overlay">
            <Spinner size={22} />
            <span>{card.progress !== null ? `Uploading ${Math.round(card.progress * 100)}%` : 'Checking…'}</span>
          </div>
        )}

        {!processing && (
          <button type="button" className="photo__delete" aria-label={`Delete ${card.name}`} onClick={() => onDelete(card)}>
            <TrashIcon size={16} />
          </button>
        )}

        {card.kind === 'failed' && (
          <button type="button" className="photo__retry" onClick={() => onRetry(card)}>
            <RetryIcon size={14} /> Retry
          </button>
        )}
      </div>

      {reasonCopies.length > 0 && (
        <div className="photo__reasons">
          {reasonCopies.map((copy) => (
            <ReasonLabel key={copy.label} copy={copy} />
          ))}
        </div>
      )}
    </li>
  );
}

export function PhotoGrid({ cards, onDelete, onRetry }: { cards: Card[]; onDelete: (c: Card) => void; onRetry: (c: Card) => void }) {
  return (
    <ul className="grid">
      {cards.map((card) => (
        <PhotoCard key={card.key} card={card} onDelete={onDelete} onRetry={onRetry} />
      ))}
    </ul>
  );
}
