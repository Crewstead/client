import { accountHeaders, apiUrl } from './auth/connection.ts';

export interface ProjectIconImage {
  url: string;
  /** It fills its square to the edges (its own background), so it takes the tile's place and shape. */
  full: boolean;
}

/** Whether the picture is solid at the middle of each edge: a badge, not a logo on nothing. */
async function fillsSquare(url: string) {
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 32;
    const context = canvas.getContext('2d', { willReadFrequently: true });
    if (!context) return false;
    context.drawImage(image, 0, 0, 32, 32);
    const edges = [
      [16, 0],
      [0, 16],
      [31, 16],
      [16, 31],
    ];
    return edges.every(([x, y]) => context.getImageData(x!, y!, 1, 1).data[3]! > 200);
  } catch {
    return false;
  }
}

/**
 * A local address for a project's icon (hub GET /api/projects/<id>/icon), fetched with the account's
 * headers like a chat's files. Kept per version: a changed icon is a new version, fetched anew.
 */
const urls = new Map<string, Promise<ProjectIconImage | undefined>>();
export function projectIconUrl(id: string, version: string) {
  const key = `${id}\n${version}`;
  let url = urls.get(key);
  if (!url) {
    url = fetch(apiUrl(`/projects/${encodeURIComponent(id)}/icon`), {
      credentials: 'include',
      redirect: 'error',
      headers: accountHeaders(),
    })
      .then(async (response) => {
        if (!response.ok) return undefined;
        const url = URL.createObjectURL(await response.blob());
        return { url, full: await fillsSquare(url) };
      })
      .catch(() => undefined);
    // A failed fetch is tried again the next time the projects bar shows it.
    void url.then((found) => found || urls.delete(key));
    urls.set(key, url);
  }
  return url;
}
