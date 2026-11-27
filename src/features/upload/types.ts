import type { RejectionReason } from '../../gql/schema-types.ts';

/**
 * Browser-only upload state. It is deliberately separate from the server's ImageStatus: this is
 * what the user sees *before* the server knows about the file (picking, validating, transferring).
 *  - uploading: validating / requesting tickets / sending bytes to storage
 *  - verifying: bytes are stored and the server has been told; the server status takes over
 *  - done:      the server finished (accepted/rejected/failed) but we keep the local preview because the
 *               server produced no thumbnail (e.g. rejected before decoding). Hidden from the upload queue.
 *  - rejected:  failed the client-side checks (never sent)
 *  - error:     the transfer itself failed
 */
export type LocalPhase = 'uploading' | 'verifying' | 'done' | 'rejected' | 'error';

export interface LocalItem {
  localId: string;
  name: string;
  size: number;
  /** Object URL for instant preview. Null for HEIC (browsers cannot render it). */
  previewUrl: string | null;
  phase: LocalPhase;
  /** 0..1 transfer progress. */
  progress: number;
  imageId: string | null;
  createdAt: number;
  reason?: RejectionReason;
  errorMessage?: string;
}

export type CardKind = 'processing' | 'accepted' | 'rejected' | 'failed' | 'interrupted' | 'uploadError';

export interface Card {
  key: string;
  kind: CardKind;
  name: string;
  previewUrl: string | null;
  reasons: RejectionReason[];
  /** Server id, when the image exists server-side (needed to delete / retry). */
  imageId: string | null;
  localId: string | null;
  /** 0..1, only while a transfer is in flight. */
  progress: number | null;
  sortKey: number;
}
