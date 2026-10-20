import { uploadsApi } from './api';

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
export const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_SIDE = 1600;

/** Photos from a phone are huge, so shrink them in the browser first (keeps PNG/WebP, JPEG stays JPEG). */
async function shrink(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  if (scale === 1 && file.size <= MAX_IMAGE_BYTES / 2) return file;
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  const type = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, 0.85));
  return blob && blob.size < file.size ? blob : file;
}

/** Uploads a photo and returns its public link. Throws an English message that is safe to show. */
export async function uploadImage(file: File): Promise<string> {
  if (!IMAGE_TYPES.includes(file.type)) throw new Error('Only JPG, PNG or WebP photos');
  const blob = await shrink(file);
  if (blob.size > MAX_IMAGE_BYTES) throw new Error('Photos can be up to 5 MB');

  const { data } = await uploadsApi.sign(blob.type, blob.size);
  const form = new FormData();
  form.append('cacheControl', '31536000');
  form.append('', blob);
  const res = await fetch(data.uploadUrl, { method: 'PUT', body: form });
  if (!res.ok) throw new Error('Could not upload the photo. Try again.');
  return data.publicUrl;
}
