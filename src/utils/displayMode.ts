type FullscreenDoc = Document & {
  webkitFullscreenElement?: Element | null;
  webkitFullscreenEnabled?: boolean;
  webkitExitFullscreen?: () => Promise<void> | void;
};

type FullscreenEl = HTMLElement & {
  webkitRequestFullscreen?: () => Promise<void> | void;
};

type LockableOrientation = ScreenOrientation & {
  lock?: (orientation: 'landscape' | 'landscape-primary' | 'landscape-secondary' | 'any') => Promise<void>;
  unlock?: () => void;
};

export function isFullscreenSupported(): boolean {
  if (typeof document === 'undefined') return false;
  const doc = document as FullscreenDoc;
  const el = document.documentElement as FullscreenEl;
  const hasApi = typeof el.requestFullscreen === 'function' || typeof el.webkitRequestFullscreen === 'function';
  if (!hasApi) return false;
  if (typeof doc.fullscreenEnabled === 'boolean') return doc.fullscreenEnabled;
  if (typeof doc.webkitFullscreenEnabled === 'boolean') return doc.webkitFullscreenEnabled;
  return true;
}

export function isFullscreenActive(): boolean {
  if (typeof document === 'undefined') return false;
  const doc = document as FullscreenDoc;
  return Boolean(doc.fullscreenElement || doc.webkitFullscreenElement);
}

export function isLandscapeViewport(): boolean {
  if (typeof window === 'undefined') return true;
  if (window.innerWidth > window.innerHeight) return true;
  if (window.innerWidth === window.innerHeight) return true;
  return false;
}

export async function requestLandscapeOrientation(): Promise<boolean> {
  if (typeof screen === 'undefined' || !screen.orientation) return false;
  const orientation = screen.orientation as LockableOrientation;
  if (typeof orientation.lock !== 'function') return false;
  try {
    await orientation.lock('landscape');
    return true;
  } catch {
    return false;
  }
}

export async function enterFullscreenAndLandscape(): Promise<{
  fullscreenOk: boolean;
  orientationOk: boolean;
  error?: string;
}> {
  let fullscreenOk = isFullscreenActive();
  let error: string | undefined;

  if (!fullscreenOk && isFullscreenSupported()) {
    const el = document.documentElement as FullscreenEl;
    try {
      if (typeof el.requestFullscreen === 'function') {
        await el.requestFullscreen({ navigationUI: 'hide' } as FullscreenOptions);
        fullscreenOk = isFullscreenActive();
      } else if (typeof el.webkitRequestFullscreen === 'function') {
        await el.webkitRequestFullscreen();
        fullscreenOk = isFullscreenActive();
      }
    } catch {
      fullscreenOk = isFullscreenActive();
      error = 'Your browser blocked automatic fullscreen. Tap the button below or enable fullscreen in your browser menu.';
    }
  } else if (!fullscreenOk) {
    error = 'Fullscreen mode is not supported by this browser window.';
  }

  const orientationOk = await requestLandscapeOrientation();
  return { fullscreenOk, orientationOk, error };
}

export async function exitFullscreen(): Promise<void> {
  if (typeof document === 'undefined') return;
  const doc = document as FullscreenDoc;
  try {
    if (doc.fullscreenElement && typeof doc.exitFullscreen === 'function') {
      await doc.exitFullscreen();
    } else if (doc.webkitFullscreenElement && typeof doc.webkitExitFullscreen === 'function') {
      await doc.webkitExitFullscreen();
    }
  } catch {
    // Ignore exit failures
  }
  try {
    const orientation = screen.orientation as LockableOrientation | undefined;
    orientation?.unlock?.();
  } catch {
    // Ignore unlock failures
  }
}

export async function toggleFullscreenAndLandscape(): Promise<boolean> {
  if (isFullscreenActive()) {
    await exitFullscreen();
    return false;
  }
  const res = await enterFullscreenAndLandscape();
  return res.fullscreenOk;
}
