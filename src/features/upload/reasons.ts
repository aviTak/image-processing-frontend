import type { RejectionReason } from '../../gql/schema-types.ts';

export interface ReasonCopy {
  /** Short underlined label under the photo. */
  label: string;
  /** Tooltip body. */
  description: string;
}

/**
 * Keyed by the generated RejectionReason type, so adding a reason to the backend schema
 * (then `npm run gen:types`) is a compile error here until the copy is written.
 */
export const REASON_COPY: Record<RejectionReason, ReasonCopy> = {
  UNSUPPORTED_FORMAT: {
    label: 'Unsupported file type',
    description: 'We only accept JPG, PNG and HEIC photos. Please upload a different file.',
  },
  FILE_TOO_LARGE: {
    label: 'File is too large',
    description: 'This file is larger than the allowed size. Try a smaller or lower-resolution version.',
  },
  FILE_TOO_SMALL: {
    label: 'File is too small',
    description: 'This file is too small to be a usable photo. Upload the original image instead.',
  },
  LOW_RESOLUTION: {
    label: 'Resolution is too low',
    description: 'This photo has too few pixels. Please upload a higher-resolution version.',
  },
  CORRUPT: {
    label: "Couldn't read this file",
    description: 'The file looks damaged or incomplete. Try exporting the photo again.',
  },
  TOO_SIMILAR: {
    label: 'Too similar to another upload',
    description:
      "You've already uploaded images similar to this photo. Try uploading a variety of photos with different backgrounds, lighting and clothing.",
  },
  NO_FACE: {
    label: 'No face detected',
    description: "We couldn't find a face in this photo. Make sure your face is clearly visible.",
  },
  MULTIPLE_FACES: {
    label: 'Multiple faces detected',
    description: 'Only you should appear in the photo. Please upload a photo with a single face.',
  },
  FACE_TOO_SMALL: {
    label: 'Face is too far away',
    description: 'Your face is too far from the camera. Please make sure your face fills more of the frame.',
  },
  BLURRY: {
    label: 'Blurry face detected',
    description: 'We detected a blurry face. Please make sure your face is in focus.',
  },
  LIMIT_REACHED: {
    label: 'Photo limit reached',
    description: "You've already uploaded the maximum number of accepted photos. Delete one to make room.",
  },
};

export const PROBLEM_COPY = {
  interrupted: {
    label: 'Upload interrupted',
    description: 'This upload never finished, for example because the page was closed. Remove it and try again.',
  },
  failed: {
    label: "We couldn't check this photo",
    description: 'Something went wrong on our side while checking this photo. You can retry.',
  },
  uploadError: {
    label: 'Upload failed',
    description: 'The file could not be uploaded. Check your connection and try again.',
  },
} as const;
