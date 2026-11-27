import { describe, expect, it } from 'vitest';
import type { ImageFields } from '../../apollo/operations.ts';
import { RejectionReasonValues } from '../../gql/schema-types.ts';
import { buildCards, splitCards } from './cards.ts';
import { sniffMagicBytes, validateClientFile, MAX_FILE_BYTES } from './clientValidation.ts';
import { runWithConcurrency } from './concurrency.ts';
import { REASON_COPY } from './reasons.ts';
import type { LocalItem } from './types.ts';

const bytes = (...b: number[]) => new Uint8Array(b);
const heicHead = (brand: string) => bytes(0, 0, 0, 24, ...[...'ftyp'].map((c) => c.charCodeAt(0)), ...[...brand].map((c) => c.charCodeAt(0)));
const file = (head: Uint8Array<ArrayBuffer>, name: string, pad = 100) => new File([head, new Uint8Array(pad)], name);

describe('sniffMagicBytes', () => {
  it('recognises JPEG, PNG and HEIC brands', () => {
    expect(sniffMagicBytes(bytes(0xff, 0xd8, 0xff, 0xe0))).toBe('jpeg');
    expect(sniffMagicBytes(bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a))).toBe('png');
    expect(sniffMagicBytes(heicHead('heic'))).toBe('heic');
    expect(sniffMagicBytes(heicHead('mif1'))).toBe('heic');
  });
  it('rejects GIF, text and other ISO-BMFF brands (e.g. mp4)', () => {
    expect(sniffMagicBytes(new TextEncoder().encode('GIF89a......'))).toBeNull();
    expect(sniffMagicBytes(new TextEncoder().encode('hello world, not an image'))).toBeNull();
    expect(sniffMagicBytes(heicHead('isom'))).toBeNull();
    expect(sniffMagicBytes(bytes())).toBeNull();
  });
});

describe('validateClientFile', () => {
  it('accepts real JPEG/PNG/HEIC, including a .heic with an empty MIME type', async () => {
    expect((await validateClientFile(file(bytes(0xff, 0xd8, 0xff, 0xe0), 'a.jpg'))).ok).toBe(true);
    expect((await validateClientFile(file(bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a), 'a.PNG'))).ok).toBe(true);
    expect((await validateClientFile(file(heicHead('heic'), 'IMG_0001.HEIC'))).ok).toBe(true);
  });
  it('rejects a disguised file even with a .jpg name', async () => {
    const res = await validateClientFile(file(new TextEncoder().encode('MZ executable'), 'evil.jpg'));
    expect(res).toEqual({ ok: false, reason: 'UNSUPPORTED_FORMAT' });
  });
  it('rejects wrong extensions, empty and oversized files', async () => {
    expect(await validateClientFile(file(bytes(0xff, 0xd8, 0xff), 'a.gif'))).toMatchObject({ ok: false, reason: 'UNSUPPORTED_FORMAT' });
    expect(await validateClientFile(new File([], 'empty.jpg'))).toMatchObject({ ok: false, reason: 'FILE_TOO_SMALL' });
    const big = { name: 'big.jpg', size: MAX_FILE_BYTES + 1 } as File;
    expect(await validateClientFile(big)).toMatchObject({ ok: false, reason: 'FILE_TOO_LARGE' });
  });
});

describe('REASON_COPY', () => {
  it('has copy for every rejection reason the server can send', () => {
    for (const reason of RejectionReasonValues) {
      expect(REASON_COPY[reason]?.label, reason).toBeTruthy();
      expect(REASON_COPY[reason]?.description, reason).toBeTruthy();
    }
  });
});

describe('runWithConcurrency', () => {
  it('never exceeds the limit and processes everything', async () => {
    let active = 0;
    let peak = 0;
    const seen: number[] = [];
    await runWithConcurrency([1, 2, 3, 4, 5, 6, 7], 3, async (n) => {
      active++;
      peak = Math.max(peak, active);
      await new Promise((r) => setTimeout(r, 5));
      seen.push(n);
      active--;
    });
    expect(peak).toBe(3);
    expect(seen.sort()).toEqual([1, 2, 3, 4, 5, 6, 7]);
  });
});

const image = (over: Partial<ImageFields>): ImageFields => ({
  id: 'i1', originalName: 'a.jpg', status: 'ACCEPTED', rejectionReasons: [], failureMessage: null,
  width: 1000, height: 1000, thumbnailUrl: 'https://s/t.jpg', createdAt: '2026-01-01T00:00:00.000Z', ...over,
});
const local = (over: Partial<LocalItem>): LocalItem => ({
  localId: 'l1', name: 'a.jpg', size: 1, previewUrl: 'blob:x', phase: 'uploading', progress: 0.5, imageId: null, createdAt: 1, ...over,
});

describe('buildCards', () => {
  it('maps server statuses to card kinds', () => {
    const cards = buildCards(
      [
        image({ id: 'a', status: 'ACCEPTED', createdAt: '2026-01-01T00:00:01Z' }),
        image({ id: 'b', status: 'REJECTED', rejectionReasons: ['BLURRY'], createdAt: '2026-01-01T00:00:02Z' }),
        image({ id: 'c', status: 'PROCESSING', thumbnailUrl: null, createdAt: '2026-01-01T00:00:03Z' }),
        image({ id: 'd', status: 'FAILED', createdAt: '2026-01-01T00:00:04Z' }),
        image({ id: 'e', status: 'PENDING_UPLOAD', thumbnailUrl: null, createdAt: '2026-01-01T00:00:05Z' }),
      ],
      [],
    );
    expect(cards.map((c) => c.kind)).toEqual(['accepted', 'rejected', 'processing', 'failed', 'interrupted']);
    expect(cards[1]!.reasons).toEqual(['BLURRY']);
  });

  it('does not duplicate an image that exists both locally and on the server, and keeps the instant preview until a thumbnail exists', () => {
    const cards = buildCards([image({ id: 'x', status: 'QUEUED', thumbnailUrl: null })], [local({ imageId: 'x', phase: 'verifying' })]);
    expect(cards).toHaveLength(1);
    expect(cards[0]).toMatchObject({ kind: 'processing', previewUrl: 'blob:x' });
  });

  it('shows client-rejected and in-flight local items that the server does not know yet', () => {
    const cards = buildCards([], [
      local({ localId: 'r', phase: 'rejected', reason: 'UNSUPPORTED_FORMAT', createdAt: 1 }),
      local({ localId: 'u', phase: 'uploading', progress: 0.3, createdAt: 2 }),
      local({ localId: 'e', phase: 'error', createdAt: 3 }),
    ]);
    expect(cards.map((c) => c.kind)).toEqual(['rejected', 'processing', 'uploadError']);
    expect(cards[1]!.progress).toBe(0.3);
  });

  it('splits cards into sections', () => {
    const cards = buildCards([image({ id: 'a' }), image({ id: 'b', status: 'REJECTED', rejectionReasons: ['NO_FACE'] }), image({ id: 'c', status: 'QUEUED' })], []);
    const { accepted, problems, processing } = splitCards(cards);
    expect([accepted.length, problems.length, processing.length]).toEqual([1, 1, 1]);
  });
});
