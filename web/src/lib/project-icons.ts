import { accountHeaders, apiUrl } from './auth/connection.ts';

export interface ProjectIconImage {
  url: string;
  /** It fills its square to the edges (its own background), so it takes the tile's place and shape. */
  full: boolean;
  /**
   * Its edges are one colour: the tile takes that colour and the picture keeps the size of the rail's
   * other icons, instead of its drawing growing with the tile.
   */
  background?: string;
}

/** Whether the picture is solid along its edges (a badge, not a logo on nothing), and in which colour. */
async function badge(url: string): Promise<Omit<ProjectIconImage, 'url'>> {
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 32;
    const context = canvas.getContext('2d', { willReadFrequently: true });
    if (!context) return { full: false };
    context.drawImage(image, 0, 0, 32, 32);
    // Along each edge, clear of rounded corners.
    const points = [8, 16, 23].flatMap((at) => [
      [at, 0],
      [0, at],
      [31, at],
      [at, 31],
    ]);
    const colours = points.map(([x, y]) => context.getImageData(x!, y!, 1, 1).data);
    if (!colours.every((colour) => colour[3]! > 200)) return { full: false };
    const [first] = colours;
    const even = colours.every((colour) =>
      [0, 1, 2].every((channel) => Math.abs(colour[channel]! - first![channel]!) <= 8),
    );
    return {
      full: true,
      ...(even && { background: `rgb(${first![0]} ${first![1]} ${first![2]})` }),
    };
  } catch {
    return { full: false };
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
        return { url, ...(await badge(url)) };
      })
      .catch(() => undefined);
    // A failed fetch is tried again the next time the projects bar shows it.
    void url.then((found) => found || urls.delete(key));
    urls.set(key, url);
  }
  return url;
}
