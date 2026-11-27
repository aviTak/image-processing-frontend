import { useRef, useState, type DragEvent } from 'react';
import { MAX_FILE_MB } from '../features/upload/clientValidation.ts';
import { Spinner, UploadIcon } from './icons.tsx';

interface Props {
  busy: boolean;
  remainingSlots: number;
  disabled: boolean;
  onFiles: (files: File[]) => void;
}

const ACCEPT = '.jpg,.jpeg,.png,.heic,.heif,image/jpeg,image/png,image/heic,image/heif';

export function Dropzone({ busy, remainingSlots, disabled, onFiles }: Props) {
  const input = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  const handle = (list: FileList | null) => {
    if (list && list.length > 0) onFiles(Array.from(list));
    if (input.current) input.current.value = ''; // allow picking the same file again
  };

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setDragging(false);
    if (!disabled) handle(e.dataTransfer.files);
  };

  return (
    <div
      className={`dropzone${dragging ? ' is-dragging' : ''}${disabled ? ' is-disabled' : ''}`}
      onDragOver={(e) => {
        e.preventDefault();
        if (!disabled) setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={onDrop}
    >
      <input ref={input} type="file" multiple accept={ACCEPT} hidden onChange={(e) => handle(e.target.files)} />
      <button type="button" className="btn btn--primary" disabled={disabled || busy} onClick={() => input.current?.click()}>
        {busy ? (
          <>
            <Spinner size={16} /> Uploading…
          </>
        ) : (
          <>
            <UploadIcon size={16} /> Upload files
          </>
        )}
      </button>
      <p className="dropzone__text">
        <strong>Click to upload or drag and drop</strong>
        <span>
          PNG, JPG, HEIC up to {MAX_FILE_MB} MB
        </span>
      </p>
      <p className="dropzone__slots" aria-live="polite">
        {remainingSlots > 0 ? `${remainingSlots} upload slot${remainingSlots === 1 ? '' : 's'} left` : 'No upload slots left. Delete a photo to upload another.'}
      </p>
    </div>
  );
}
