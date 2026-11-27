import { RejectionReason } from '../../gql/schema-types.ts';

export const MAX_FILE_MB = Number(import.meta.env.VITE_MAX_FILE_MB ?? 25);
export const MAX_FILE_BYTES = MAX_FILE_MB * 1024 * 1024;

const EXTENSIONS = new Set(['jpg', 'jpeg', 'png', 'heic', 'heif']);
const HEIC_BRANDS = new Set(['heic', 'heix', 'hevc', 'hevx', 'heim', 'heis', 'hevm', 'hevs', 'mif1', 'msf1']);

export type ClientCheck = { ok: true } | { ok: false; reason: RejectionReason; detail?: string };

/**
 * Real format from the first bytes (not file.type or the extension): Chrome on Windows reports an
 * empty type for .heic, and anything can be renamed to .jpg. The server re-checks from the stored bytes.
 */
export function sniffMagicBytes(head: Uint8Array): 'jpeg' | 'png' | 'heic' | null {
  if (head.length >= 3 && head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff) return 'jpeg';
  if (head.length >= 8 && [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a].every((b, i) => head[i] === b)) return 'png';
  if (head.length >= 12 && String.fromCharCode(head[4]!, head[5]!, head[6]!, head[7]!) === 'ftyp') {
    const brand = String.fromCharCode(head[8]!, head[9]!, head[10]!, head[11]!);
    if (HEIC_BRANDS.has(brand)) return 'heic';
  }
  return null;
}

export async function validateClientFile(file: File): Promise<ClientCheck> {
  const ext = file.name.includes('.') ? file.name.split('.').pop()!.toLowerCase() : '';
  if (!EXTENSIONS.has(ext)) return { ok: false, reason: RejectionReason.UNSUPPORTED_FORMAT };
  if (file.size === 0) return { ok: false, reason: RejectionReason.FILE_TOO_SMALL };
  if (file.size > MAX_FILE_BYTES) return { ok: false, reason: RejectionReason.FILE_TOO_LARGE };
  const head = new Uint8Array(await file.slice(0, 16).arrayBuffer());
  if (!sniffMagicBytes(head)) return { ok: false, reason: RejectionReason.UNSUPPORTED_FORMAT };
  return { ok: true };
}

export function isHeicFile(file: File): boolean {
  const ext = file.name.split('.').pop()?.toLowerCase();
  return ext === 'heic' || ext === 'heif' || /hei[cf]/.test(file.type);
}

/** MIME type sent to createUploads. Browsers may report '' for HEIC, which the server tolerates. */
export function declaredMime(file: File): string {
  if (file.type) return file.type;
  return isHeicFile(file) ? 'image/heic' : '';
}
