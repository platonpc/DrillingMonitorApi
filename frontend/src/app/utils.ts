export function sortItems<T>(items: T[], active: string, direction: 'asc' | 'desc' | ''): T[] {
  if (!active || !direction) return items;
  const dir = direction === 'asc' ? 1 : -1;
  return [...items].sort((a, b) => {
    const va = (a as Record<string, unknown>)[active];
    const vb = (b as Record<string, unknown>)[active];
    if (typeof va === 'number' && typeof vb === 'number') {
      return (va - vb) * dir;
    }
    return String(va ?? '').localeCompare(String(vb ?? ''), 'ru') * dir;
  });
}
