/** "Aarav Shah" → "Aarav"; used where a child is named in one word. */
export function firstName(fullName: string): string {
  return fullName.trim().split(/\s+/)[0] ?? '';
}
