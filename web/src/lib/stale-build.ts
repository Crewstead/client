import { version } from '$app/env';

/**
 * A page opened before the hub was updated still runs the old build, whose parts that load later
 * (a walkthrough's viewer, a diagram) are gone from the hub. When one fails to load and the hub
 * now has another build, the page reloads into it; with the same build, the failure is real and
 * stays with whatever asked for the part.
 */
export function reloadWhenStale() {
  let checking = false;
  const failed = async () => {
    if (checking) return;
    checking = true;
    try {
      const response = await fetch('/_app/version.json', { cache: 'no-store' });
      const hub = response.ok
        ? ((await response.json()) as { version?: string }).version
        : undefined;
      if (hub && hub !== version) location.reload();
    } catch {
      // The hub is out of reach; the part's own error says so.
    } finally {
      checking = false;
    }
  };
  window.addEventListener('vite:preloadError', failed);
  return () => window.removeEventListener('vite:preloadError', failed);
}
