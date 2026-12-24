/** Largest CV the admin accepts. storage.rules enforces the same limit on the server. */
export const MAX_CV_BYTES = 5 * 1024 * 1024;

export type CvFileProblem = 'notPdf' | 'tooBig' | 'empty';

const PDF_MAGIC = [0x25, 0x50, 0x44, 0x46, 0x2d]; // "%PDF-"

/** Cheap checks on the chosen file before reading it. Returns null when the file looks fine. */
export function checkCvFile(file: { name: string; type: string; size: number }): CvFileProblem | null {
  if (file.size === 0) return 'empty';
  const looksPdf = file.type === 'application/pdf' || (file.type === '' && /\.pdf$/i.test(file.name));
  if (!looksPdf) return 'notPdf';
  if (file.size > MAX_CV_BYTES) return 'tooBig';
  return null;
}

/** A real PDF starts with "%PDF-". Catches a renamed image or web page. */
export function hasPdfSignature(bytes: Uint8Array): boolean {
  return PDF_MAGIC.every((byte, i) => bytes[i] === byte);
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
