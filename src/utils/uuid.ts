// uuid.ts
// Simple UUID v4 generator (RFC4122 compliant)
export function generateUUID(): string {
  // https://stackoverflow.com/a/2117523/6463558
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
    const r = Math.random() * 16 | 0, v = c === 'x' ? r : (r & 0x3 | 0x8);
    return v.toString(16);
  });
}
