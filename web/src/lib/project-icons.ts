import { accountHeaders, apiUrl } from './auth/connection.ts';

/**
 * A local address for a project's icon (hub GET /api/projects/<id>/icon), fetched with the account's
 * headers like a chat's files. Kept per version: a changed icon is a new version, fetched anew.
 */
const urls = new Map<string, Promise<string | undefined>>();
export function projectIconUrl(id: string, version: string) {
  const key = `${id}\n${version}`;
  let url = urls.get(key);
  if (!url) {
    url = fetch(apiUrl(`/projects/${encodeURIComponent(id)}/icon`), {
      credentials: 'include',
      redirect: 'error',
      headers: accountHeaders(),
    })
      .then(async (response) =>
        response.ok ? URL.createObjectURL(await response.blob()) : undefined,
      )
      .catch(() => undefined);
    // A failed fetch is tried again the next time the projects bar shows it.
    void url.then((found) => found || urls.delete(key));
    urls.set(key, url);
  }
  return url;
}
