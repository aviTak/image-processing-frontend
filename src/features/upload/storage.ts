import type { UploadTicket } from '../../apollo/operations.ts';

/**
 * Sends the file straight to object storage with the presigned POST fields.
 * XMLHttpRequest (not fetch) because only XHR reports upload progress.
 * Field order matters for S3 POST policies: every field first, the file last.
 */
export function uploadToStorage(ticket: UploadTicket, file: File, onProgress: (fraction: number) => void): Promise<void> {
  return new Promise((resolve, reject) => {
    const form = new FormData();
    for (const { name, value } of ticket.fields) form.append(name, value);
    form.append('file', file);

    const xhr = new XMLHttpRequest();
    xhr.open('POST', ticket.url);
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) onProgress(e.loaded / e.total);
    };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        onProgress(1);
        resolve();
      } else if (/EntityTooLarge/.test(xhr.responseText)) {
        reject(new Error('The file is larger than the allowed size'));
      } else {
        reject(new Error(`Upload failed (${xhr.status})`));
      }
    };
    xhr.onerror = () => reject(new Error('Network error while uploading'));
    xhr.ontimeout = () => reject(new Error('Upload timed out'));
    xhr.timeout = 5 * 60 * 1000;
    xhr.send(form);
  });
}
