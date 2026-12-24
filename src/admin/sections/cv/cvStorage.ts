import type { StorageReference } from 'firebase/storage';
import { app } from '~alias~/lib/firebase';

// The CV is one object in the default Firebase Storage bucket. Writing it needs an admin
// (storage.rules); reading it is public. firebase/storage loads only when this section opens.
export const CV_PATH = 'cv/current.pdf';

export interface StoredCv {
  size: number;
  updated: string;
  /** Changes on every upload; appended to the URL so a replaced CV is never served from cache */
  generation: string;
}

export const storageConfigured = () => Boolean(import.meta.env.VITE_FIREBASE_STORAGE_BUCKET);

async function cvRef(): Promise<{ ref: StorageReference; mod: typeof import('firebase/storage') }> {
  const mod = await import('firebase/storage');
  const storage = mod.getStorage(app);
  if (import.meta.env.VITE_FIREBASE_EMULATOR === 'true') {
    try {
      mod.connectStorageEmulator(storage, '127.0.0.1', 9199);
    } catch {
      // already connected
    }
  }
  return { ref: mod.ref(storage, CV_PATH), mod };
}

/** The stored CV, or null when there is none. */
export async function getStoredCv(): Promise<StoredCv | null> {
  const { ref, mod } = await cvRef();
  try {
    const meta = await mod.getMetadata(ref);
    return { size: meta.size, updated: meta.updated, generation: meta.generation };
  } catch (error) {
    if ((error as { code?: string }).code === 'storage/object-not-found') return null;
    throw error;
  }
}

/** The address the homepage uses. */
export async function getCvUrl(generation: string): Promise<string> {
  const { ref, mod } = await cvRef();
  const url = await mod.getDownloadURL(ref);
  return `${url}${url.includes('?') ? '&' : '?'}v=${encodeURIComponent(generation)}`;
}

export async function uploadCv(bytes: Uint8Array, onProgress: (percent: number) => void): Promise<StoredCv> {
  const { ref, mod } = await cvRef();
  await new Promise<void>((resolve, reject) => {
    const task = mod.uploadBytesResumable(ref, bytes, { contentType: 'application/pdf' });
    task.on(
      'state_changed',
      (snap) => onProgress(snap.totalBytes ? Math.round((snap.bytesTransferred / snap.totalBytes) * 100) : 0),
      reject,
      () => resolve()
    );
  });
  const stored = await getStoredCv();
  if (!stored) throw new Error('Upload finished but the file is missing');
  return stored;
}

export async function deleteCv(): Promise<void> {
  const { ref, mod } = await cvRef();
  try {
    await mod.deleteObject(ref);
  } catch (error) {
    if ((error as { code?: string }).code !== 'storage/object-not-found') throw error;
  }
}
