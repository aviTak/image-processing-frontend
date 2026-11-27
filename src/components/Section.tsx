import { useId, useState, type ReactNode } from 'react';
import { ChevronIcon } from './icons.tsx';

interface Props {
  title: ReactNode;
  subtitle?: ReactNode;
  tone?: 'neutral' | 'good' | 'warn';
  icon?: ReactNode;
  defaultOpen?: boolean;
  children: ReactNode;
}

/** Collapsible card. The header is a real button, so it is keyboard- and screen-reader-friendly. */
export function Section({ title, subtitle, tone = 'neutral', icon, defaultOpen = true, children }: Props) {
  const [open, setOpen] = useState(defaultOpen);
  const bodyId = useId();
  return (
    <section className={`section section--${tone}`}>
      <button type="button" className="section__header" aria-expanded={open} aria-controls={bodyId} onClick={() => setOpen((o) => !o)}>
        <span className="section__titles">
          <span className="section__title">
            {icon}
            {title}
          </span>
          {subtitle && <span className="section__subtitle">{subtitle}</span>}
        </span>
        <ChevronIcon className={`section__chevron${open ? ' is-open' : ''}`} />
      </button>
      {open && (
        <div id={bodyId} className="section__body">
          {children}
        </div>
      )}
    </section>
  );
}
