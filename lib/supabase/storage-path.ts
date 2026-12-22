/**
 * Validates that a storage object path stays strictly inside the owning user's folder
 * (`<userId>/<filename>`) without path traversal, backslashes, or nested escape segments.
 */
export function isSafeUserStoragePath(storagePath: string, userId: string): boolean {
  if (!storagePath || !userId) return false;
  if (storagePath.includes('\\') || /[\u0000-\u001f\u007f]/.test(storagePath)) {
    return false;
  }

  const parts = storagePath.split('/');
  if (parts.length !== 2) return false;

  const [ownerSegment, fileSegment] = parts;
  if (ownerSegment !== userId) return false;
  if (!fileSegment || fileSegment === '.' || fileSegment === '..') return false;

  return true;
}
