const rawBase = (import.meta.env.VITE_API_BASE_URL ?? '').trim().replace(/\/+$/, '');

export function getApiBaseUrl(): string {
  return rawBase;
}

export function apiUrl(path: string): string {
  const normalized = path.startsWith('/') ? path : `/${path}`;
  return rawBase ? `${rawBase}${normalized}` : normalized;
}

export function wsUrl(path = '/ws'): string {
  const normalized = path.startsWith('/') ? path : `/${path}`;
  if (rawBase) {
    try {
      const parsed = new URL(rawBase);
      const proto = parsed.protocol === 'https:' ? 'wss:' : 'ws:';
      return `${proto}//${parsed.host}${normalized}`;
    } catch {
      // fall through to same-origin
    }
  }
  const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${proto}//${window.location.host}${normalized}`;
}
