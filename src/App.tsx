import { useQuery } from '@apollo/client/react';
import { useEffect, useMemo, useRef } from 'react';
import { errorCode } from './apollo/client.ts';
import { PHOTO_SET_STATE } from './apollo/operations.ts';
import { Dropzone } from './components/Dropzone.tsx';
import { PhotoGrid } from './components/PhotoCard.tsx';
import { ProgressHeader } from './components/ProgressHeader.tsx';
import { Requirements } from './components/Requirements.tsx';
import { Section } from './components/Section.tsx';
import { Toasts } from './components/Toasts.tsx';
import { UploadQueue } from './components/UploadQueue.tsx';
import { CheckCircleIcon, PersonIcon, RetryIcon, Spinner, XCircleIcon } from './components/icons.tsx';
import { buildCards, splitCards } from './features/upload/cards.ts';
import { useSession } from './features/upload/useSession.ts';
import { useToasts } from './features/upload/useToasts.ts';
import { useUploader } from './features/upload/useUploader.ts';

const POLL_MS = 1500;

export default function App() {
  const session = useSession();
  const { toasts, notify, dismiss } = useToasts();
  const ready = session.state.status === 'ready';

  const { data, error, refetch, startPolling, stopPolling } = useQuery(PHOTO_SET_STATE, { skip: !ready });
  const photoSet = data?.photoSet;
  const images = useMemo(() => data?.images.items ?? [], [data]);

  // A stored token the server no longer knows (e.g. database reset): start a fresh session, once.
  const resetOnce = useRef(false);
  useEffect(() => {
    if (error && errorCode(error) === 'UNAUTHENTICATED' && !resetOnce.current) {
      resetOnce.current = true;
      void session.reset().finally(() => {
        resetOnce.current = false;
      });
    }
  }, [error, session]);

  const uploader = useUploader({ remainingSlots: photoSet?.remainingSlots ?? 0, serverImages: images, refetch: () => refetch(), notify });

  // Poll only while something is in flight; idle pages make no requests.
  const inFlight = images.some((i) => i.status === 'QUEUED' || i.status === 'PROCESSING') || uploader.busy;
  useEffect(() => {
    if (inFlight) startPolling(POLL_MS);
    else stopPolling();
    return () => stopPolling();
  }, [inFlight, startPolling, stopPolling]);

  const cards = useMemo(() => buildCards(images, uploader.locals), [images, uploader.locals]);
  const { processing, accepted, problems } = useMemo(() => splitCards(cards), [cards]);

  if (session.state.status === 'error') {
    return (
      <Shell>
        <div className="banner banner--error" role="alert">
          <XCircleIcon /> We couldn't start a session: {session.state.message}
          <button type="button" className="btn btn--ghost" onClick={() => void session.reset()}>
            Try again
          </button>
        </div>
      </Shell>
    );
  }

  if (!photoSet) {
    return (
      <Shell>
        {error && errorCode(error) !== 'UNAUTHENTICATED' ? (
          <div className="banner banner--error" role="alert">
            <XCircleIcon /> We couldn't reach the server.
            <button type="button" className="btn btn--ghost" onClick={() => void refetch()}>
              Retry
            </button>
          </div>
        ) : (
          <div className="loading">
            <Spinner size={28} />
          </div>
        )}
      </Shell>
    );
  }

  return (
    <Shell>
      <div className="layout">
        <aside className="layout__left">
          <div className="intro">
            <span className="intro__icon">
              <PersonIcon size={22} />
            </span>
            <h1>Upload photos</h1>
            <p>
              Now the fun begins! Select at least <strong>{photoSet.minRequired} of your best photos</strong>. Uploading <strong>a mix of close-ups, selfies and mid-range shots</strong> helps us capture you best.
            </p>
          </div>
          <Dropzone busy={uploader.busy} remainingSlots={photoSet.remainingSlots} disabled={false} onFiles={(files) => void uploader.addFiles(files)} />
          <UploadQueue items={uploader.locals} />
          <button
            type="button"
            className="btn btn--link"
            disabled={uploader.busy || cards.length === 0}
            onClick={() => {
              if (window.confirm('Start over? This removes all your uploaded photos and frees every upload slot.')) void uploader.clearAll();
            }}
          >
            <RetryIcon size={14} /> Start over
          </button>
        </aside>

        <main className="layout__right">
          <ProgressHeader accepted={photoSet.acceptedCount} max={photoSet.maxAccepted} min={photoSet.minRequired} />

          {error && errorCode(error) !== 'UNAUTHENTICATED' && (
            <div className="banner banner--error" role="alert">
              <XCircleIcon /> Connection problem. Your photos are safe, we'll keep trying.
            </div>
          )}

          {processing.length > 0 && (
            <Section
              title="Checking your photos…"
              subtitle="You're almost there! We're just verifying the quality of your uploads to make sure you get the best results."
              icon={<Spinner size={16} />}
            >
              <PhotoGrid cards={processing} onDelete={(c) => void uploader.remove(c)} onRetry={(c) => void uploader.retry(c)} />
            </Section>
          )}

          {accepted.length > 0 && (
            <Section
              title="Accepted Photos"
              subtitle="These images passed our checks and will all be used."
              tone="good"
              icon={<CheckCircleIcon size={18} />}
            >
              <PhotoGrid cards={accepted} onDelete={(c) => void uploader.remove(c)} onRetry={(c) => void uploader.retry(c)} />
            </Section>
          )}

          {problems.length > 0 && (
            <Section
              title="Some Photos Didn't Meet Our Guidelines"
              subtitle={
                photoSet.canContinue
                  ? `You can move to the next step as you've uploaded ${photoSet.acceptedCount} good photos. Replacing these is optional.`
                  : `Delete these and upload better photos. You need at least ${photoSet.minRequired} accepted photos.`
              }
              tone="warn"
              icon={<XCircleIcon size={18} />}
            >
              <PhotoGrid cards={problems} onDelete={(c) => void uploader.remove(c)} onRetry={(c) => void uploader.retry(c)} />
            </Section>
          )}

          {cards.length === 0 && (
            <div className="empty">
              <p>
                <strong>No photos yet.</strong> Drop a few photos on the left and we'll check each one: format, size, blur, faces and duplicates.
              </p>
            </div>
          )}

          <Requirements />
        </main>
      </div>
      <Toasts toasts={toasts} onDismiss={dismiss} />
    </Shell>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="app">
      <header className="topbar">
        <span className="brand">
          <span className="brand__mark" aria-hidden />
          PhotoCheck
        </span>
      </header>
      <div className="content">{children}</div>
    </div>
  );
}
