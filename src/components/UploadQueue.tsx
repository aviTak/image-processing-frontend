import type { LocalItem } from '../features/upload/types.ts';
import { CheckCircleIcon, ImageIcon, Spinner, XCircleIcon } from './icons.tsx';

/** File-by-file transfer status shown under the dropzone while uploading. */
export function UploadQueue({ items }: { items: LocalItem[] }) {
  // Client-rejected files have their own card, and 'done' ones already moved into a result section.
  const visible = items.filter((i) => i.phase !== 'rejected' && i.phase !== 'done');
  if (visible.length === 0) return null;
  return (
    <div className="queue">
      <p className="queue__note">It can take up to 1 minute to upload</p>
      <ul className="queue__list">
        {visible.map((item) => (
          <li key={item.localId} className="queue__item">
            <span className="queue__icon">
              <ImageIcon size={16} />
            </span>
            <span className="queue__name" title={item.name}>
              {item.name}
            </span>
            <span className="queue__status">
              {item.phase === 'uploading' && (
                <>
                  <span className="queue__pct">{Math.round(item.progress * 100)}%</span>
                  <Spinner size={14} />
                </>
              )}
              {item.phase === 'verifying' && <CheckCircleIcon size={16} className="ok" aria-label="Uploaded" />}
              {item.phase === 'error' && <XCircleIcon size={16} className="bad" aria-label={item.errorMessage ?? 'Upload failed'} />}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
