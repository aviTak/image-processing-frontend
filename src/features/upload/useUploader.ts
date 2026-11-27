import { useApolloClient } from '@apollo/client/react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { errorCode, errorExtensions, errorMessage } from '../../apollo/client.ts';
import { CLEAR_PHOTO_SET, COMPLETE_UPLOAD, CREATE_UPLOADS, DELETE_IMAGE, RETRY_IMAGE, type ImageFields } from '../../apollo/operations.ts';
import { declaredMime, isHeicFile, validateClientFile } from './clientValidation.ts';
import { runWithConcurrency } from './concurrency.ts';
import { uploadToStorage } from './storage.ts';
import type { Card, LocalItem } from './types.ts';

const TRANSFER_CONCURRENCY = 3;

export type Notify = (message: string, kind?: 'success' | 'error' | 'info') => void;

interface Options {
  remainingSlots: number;
  serverImages: ImageFields[];
  refetch: () => Promise<unknown>;
  notify: Notify;
}

/**
 * Owns the whole upload process in the browser:
 *   pick -> client checks (extension, size, magic bytes) -> createUploads (all-or-nothing)
 *   -> direct-to-storage transfer (3 at a time, with progress) -> completeUpload -> server verification.
 * Server-side status is read through Apollo polling in the caller; this hook only tracks the
 * browser-only phases (see LocalItem).
 */
export function useUploader({ remainingSlots, serverImages, refetch, notify }: Options) {
  const client = useApolloClient();
  const [locals, setLocals] = useState<LocalItem[]>([]);
  const slotsRef = useRef(remainingSlots);
  slotsRef.current = remainingSlots;
  const localsRef = useRef(locals);
  localsRef.current = locals;

  const patch = useCallback((localId: string, changes: Partial<LocalItem>) => {
    setLocals((prev) => prev.map((l) => (l.localId === localId ? { ...l, ...changes } : l)));
  }, []);

  const drop = useCallback((localIds: string[]) => {
    setLocals((prev) => {
      for (const l of prev) if (localIds.includes(l.localId) && l.previewUrl) URL.revokeObjectURL(l.previewUrl);
      return prev.filter((l) => !localIds.includes(l.localId));
    });
  }, []);

  // When the server reaches a final status for an image:
  //  - with a thumbnail, the instant local preview is no longer needed -> drop it (and free the blob URL);
  //  - without one (rejected before decoding: bad format, too small, corrupt, ...) keep the local preview for
  //    the card, but mark the item 'done' so the upload queue stops showing it as still in progress.
  useEffect(() => {
    const dropIds: string[] = [];
    const doneIds: string[] = [];
    for (const l of locals) {
      if (!l.imageId || l.phase === 'done') continue;
      const image = serverImages.find((i) => i.id === l.imageId);
      if (!image || !['ACCEPTED', 'REJECTED', 'FAILED'].includes(image.status)) continue;
      (image.thumbnailUrl ? dropIds : doneIds).push(l.localId);
    }
    if (dropIds.length) drop(dropIds);
    if (doneIds.length) setLocals((prev) => prev.map((l) => (doneIds.includes(l.localId) ? { ...l, phase: 'done' } : l)));
  }, [serverImages, locals, drop]);

  // Free every object URL on unmount.
  useEffect(
    () => () => {
      for (const l of localsRef.current) if (l.previewUrl) URL.revokeObjectURL(l.previewUrl);
    },
    [],
  );

  const addFiles = useCallback(
    async (files: File[]) => {
      if (files.length === 0) return;
      const now = Date.now();
      const items: LocalItem[] = files.map((file, i) => ({
        localId: crypto.randomUUID(),
        name: file.name,
        size: file.size,
        previewUrl: null,
        phase: 'uploading',
        progress: 0,
        imageId: null,
        createdAt: now + i,
      }));
      setLocals((prev) => [...prev, ...items]);

      // 1. client-side checks
      const checks = await Promise.all(files.map(validateClientFile));
      const valid: { file: File; item: LocalItem }[] = [];
      checks.forEach((check, i) => {
        const item = items[i]!;
        if (check.ok) {
          const previewUrl = isHeicFile(files[i]!) ? null : URL.createObjectURL(files[i]!);
          valid.push({ file: files[i]!, item: { ...item, previewUrl } });
        } else {
          patch(item.localId, { phase: 'rejected', reason: check.reason });
        }
      });
      const rejectedCount = files.length - valid.length;
      if (rejectedCount > 0) notify(`${rejectedCount} file${rejectedCount > 1 ? 's' : ''} can't be uploaded. See the details below.`, 'error');
      if (valid.length === 0) return;
      for (const v of valid) if (v.item.previewUrl) patch(v.item.localId, { previewUrl: v.item.previewUrl });

      // 2. fail early (and as a whole) when the batch does not fit the remaining slots
      if (valid.length > slotsRef.current) {
        notify(
          slotsRef.current === 0
            ? 'You have no upload slots left. Delete a photo to upload another.'
            : `You can upload ${slotsRef.current} more photo${slotsRef.current > 1 ? 's' : ''}, but you selected ${valid.length}.`,
          'error',
        );
        drop(valid.map((v) => v.item.localId));
        return;
      }

      // 3. reserve slots + get presigned tickets (all-or-nothing on the server too)
      let tickets;
      try {
        const res = await client.mutate({
          mutation: CREATE_UPLOADS,
          variables: { files: valid.map(({ file }) => ({ name: file.name, mimeType: declaredMime(file), sizeBytes: file.size })) },
        });
        tickets = res.data!.createUploads;
      } catch (err) {
        if (errorCode(err) === 'UPLOAD_SLOTS_EXCEEDED') {
          const remaining = errorExtensions(err).remaining;
          notify(`Only ${String(remaining)} upload slot${remaining === 1 ? '' : 's'} left. Try fewer photos.`, 'error');
          drop(valid.map((v) => v.item.localId));
        } else {
          notify(errorMessage(err), 'error');
          for (const v of valid) patch(v.item.localId, { phase: 'error', errorMessage: errorMessage(err) });
        }
        await refetch();
        return;
      }
      valid.forEach((v, i) => patch(v.item.localId, { imageId: tickets[i]!.imageId }));
      await refetch(); // PENDING_UPLOAD rows now exist server-side (counts update)

      // 4. transfer + complete, a few at a time
      let succeeded = 0;
      await runWithConcurrency(valid, TRANSFER_CONCURRENCY, async ({ file, item }, i) => {
        try {
          await uploadToStorage(tickets[i]!, file, (progress) => patch(item.localId, { progress }));
          await client.mutate({ mutation: COMPLETE_UPLOAD, variables: { id: tickets[i]!.imageId } });
          patch(item.localId, { phase: 'verifying', progress: 1 });
          succeeded++;
        } catch (err) {
          // A transfer that never completed must not keep eating one of the limited upload slots:
          // free the server-side reservation (best effort; the reconciler purges it later anyway)
          // and keep only a local "Upload failed" card the user can dismiss.
          patch(item.localId, { phase: 'error', errorMessage: errorMessage(err), imageId: null });
          client.mutate({ mutation: DELETE_IMAGE, variables: { id: tickets[i]!.imageId } }).catch(() => undefined);
        }
        await refetch();
      });
      if (succeeded > 0) notify('Your photos have been uploaded. We are checking them now.', 'success');
      if (succeeded < valid.length) notify(`${valid.length - succeeded} upload${valid.length - succeeded > 1 ? 's' : ''} failed.`, 'error');
    },
    [client, drop, notify, patch, refetch],
  );

  const remove = useCallback(
    async (card: Card) => {
      if (card.localId) drop([card.localId]);
      if (!card.imageId) return;
      try {
        await client.mutate({ mutation: DELETE_IMAGE, variables: { id: card.imageId } });
      } catch (err) {
        notify(errorMessage(err), 'error');
      }
      await refetch();
    },
    [client, drop, notify, refetch],
  );

  const retry = useCallback(
    async (card: Card) => {
      if (!card.imageId) return;
      try {
        await client.mutate({ mutation: RETRY_IMAGE, variables: { id: card.imageId } });
      } catch (err) {
        notify(errorMessage(err), 'error');
      }
      await refetch();
    },
    [client, notify, refetch],
  );

  /** "Start over": removes every photo of this set on the server and every local item here. */
  const clearAll = useCallback(async () => {
    try {
      await client.mutate({ mutation: CLEAR_PHOTO_SET });
      drop(localsRef.current.map((l) => l.localId));
      notify('Started over. All photos were removed.', 'success');
    } catch (err) {
      notify(errorMessage(err), 'error');
    }
    await refetch();
  }, [client, drop, notify, refetch]);

  const busy = useMemo(() => locals.some((l) => l.phase === 'uploading'), [locals]);

  return { locals, addFiles, remove, retry, clearAll, busy };
}
