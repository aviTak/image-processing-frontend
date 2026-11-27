import type { ImageFields } from '../../apollo/operations.ts';
import type { Card, LocalItem } from './types.ts';

/**
 * Merges what the server knows (images) with what only the browser knows (local items) into one
 * list of cards, so an image does not jump or duplicate while it moves from "uploading" to "verified".
 */
export function buildCards(images: ImageFields[], locals: LocalItem[]): Card[] {
  const localByImageId = new Map(locals.filter((l) => l.imageId).map((l) => [l.imageId!, l]));
  const serverIds = new Set(images.map((i) => i.id));
  const cards: Card[] = [];

  for (const image of images) {
    const local = localByImageId.get(image.id);
    const base = {
      key: image.id,
      name: image.originalName,
      // Prefer the server thumbnail; fall back to the instant local preview until it exists.
      previewUrl: image.thumbnailUrl ?? local?.previewUrl ?? null,
      imageId: image.id,
      localId: local?.localId ?? null,
      sortKey: Date.parse(image.createdAt),
      reasons: [],
      progress: null,
    } satisfies Partial<Card>;

    switch (image.status) {
      case 'PENDING_UPLOAD':
        if (local?.phase === 'uploading') cards.push({ ...base, kind: 'processing', progress: local.progress });
        else if (local?.phase === 'error') cards.push({ ...base, kind: 'uploadError' });
        else if (local?.phase === 'verifying') cards.push({ ...base, kind: 'processing' }); // completeUpload just returned
        else cards.push({ ...base, kind: 'interrupted' }); // left over from a previous page load
        break;
      case 'QUEUED':
      case 'PROCESSING':
        cards.push({ ...base, kind: 'processing' });
        break;
      case 'ACCEPTED':
        cards.push({ ...base, kind: 'accepted' });
        break;
      case 'REJECTED':
        cards.push({ ...base, kind: 'rejected', reasons: image.rejectionReasons });
        break;
      case 'FAILED':
        cards.push({ ...base, kind: 'failed' });
        break;
    }
  }

  // Items the server list does not (yet) contain.
  for (const local of locals) {
    if (local.imageId && serverIds.has(local.imageId)) continue;
    const base = {
      key: local.localId,
      name: local.name,
      previewUrl: local.previewUrl,
      imageId: local.imageId,
      localId: local.localId,
      sortKey: local.createdAt,
      reasons: [],
      progress: local.phase === 'uploading' ? local.progress : null,
    } satisfies Partial<Card>;
    if (local.phase === 'rejected') cards.push({ ...base, kind: 'rejected', reasons: local.reason ? [local.reason] : [] });
    else if (local.phase === 'error') cards.push({ ...base, kind: 'uploadError' });
    else cards.push({ ...base, kind: 'processing' });
  }

  return cards.sort((a, b) => a.sortKey - b.sortKey);
}

export function splitCards(cards: Card[]) {
  return {
    processing: cards.filter((c) => c.kind === 'processing'),
    accepted: cards.filter((c) => c.kind === 'accepted'),
    problems: cards.filter((c) => c.kind !== 'processing' && c.kind !== 'accepted'),
  };
}
