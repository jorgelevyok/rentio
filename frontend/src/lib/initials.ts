export function getInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter((part) => part.length > 0);

  if (parts.length === 0) {
    return 'R';
  }

  const first = parts[0]?.[0] ?? '';
  const second =
    parts.length > 1 ? (parts[1]?.[0] ?? '') : (parts[0]?.[1] ?? '');

  return `${first}${second}`.toUpperCase();
}
