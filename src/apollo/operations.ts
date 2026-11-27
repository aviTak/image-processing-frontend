import { gql, type TypedDocumentNode } from '@apollo/client';
import type { ImageStatus, RejectionReason } from '../gql/schema-types.ts';

export interface ImageFields {
  __typename?: 'Image';
  id: string;
  originalName: string;
  status: ImageStatus;
  rejectionReasons: RejectionReason[];
  failureMessage: string | null;
  width: number | null;
  height: number | null;
  thumbnailUrl: string | null;
  createdAt: string;
}

export interface PhotoSetFields {
  __typename?: 'PhotoSet';
  id: string;
  minRequired: number;
  maxAccepted: number;
  maxAttempts: number;
  acceptedCount: number;
  attemptCount: number;
  remainingSlots: number;
  canContinue: boolean;
}

export interface UploadTicket {
  imageId: string;
  url: string;
  fields: { name: string; value: string }[];
  expiresAt: string;
}

const IMAGE_FIELDS = `
  id originalName status rejectionReasons failureMessage width height thumbnailUrl createdAt
`;
const PHOTO_SET_FIELDS = `
  id minRequired maxAccepted maxAttempts acceptedCount attemptCount remainingSlots canContinue
`;

export const CREATE_PHOTO_SET: TypedDocumentNode<{ createPhotoSet: { token: string; photoSet: PhotoSetFields } }> = gql`
  mutation CreatePhotoSet {
    createPhotoSet {
      token
      photoSet { ${PHOTO_SET_FIELDS} }
    }
  }
`;

/** One request per poll: counts and the image list together. A set holds at most 20 images, so one page is enough. */
export const PHOTO_SET_STATE: TypedDocumentNode<{
  photoSet: PhotoSetFields;
  images: { items: ImageFields[]; hasMore: boolean };
}> = gql`
  query PhotoSetState {
    photoSet { ${PHOTO_SET_FIELDS} }
    images(first: 100) {
      hasMore
      items { ${IMAGE_FIELDS} }
    }
  }
`;

export const CREATE_UPLOADS: TypedDocumentNode<
  { createUploads: UploadTicket[] },
  { files: { name: string; mimeType: string; sizeBytes: number }[] }
> = gql`
  mutation CreateUploads($files: [FileInput!]!) {
    createUploads(files: $files) {
      imageId
      url
      expiresAt
      fields { name value }
    }
  }
`;

export const COMPLETE_UPLOAD: TypedDocumentNode<{ completeUpload: { id: string; status: ImageStatus } }, { id: string }> = gql`
  mutation CompleteUpload($id: ID!) {
    completeUpload(id: $id) { id status }
  }
`;

export const DELETE_IMAGE: TypedDocumentNode<{ deleteImage: boolean }, { id: string }> = gql`
  mutation DeleteImage($id: ID!) {
    deleteImage(id: $id)
  }
`;

export const CLEAR_PHOTO_SET: TypedDocumentNode<{ clearPhotoSet: number }> = gql`
  mutation ClearPhotoSet {
    clearPhotoSet
  }
`;

export const RETRY_IMAGE: TypedDocumentNode<{ retryImage: { id: string; status: ImageStatus } }, { id: string }> = gql`
  mutation RetryImage($id: ID!) {
    retryImage(id: $id) { id status }
  }
`;
