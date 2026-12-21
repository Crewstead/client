import { net, type Session } from 'electron';
import { createServer, type Server, type ServerResponse } from 'node:http';

/**
 * The return page on this computer for sign-ins whose service only sends people back to this
 * computer. MCP: the hub registers `http://localhost:<PORT>/mcp-oauth/callback` (server
 * sign-in-routes.ts); the service sends the owner's browser here, and this page forwards the answer
 * as it came to the hub's own return page, which finishes the sign-in. A provider sign-in (Sign in
 * with ChatGPT takes only 127.0.0.1) comes back to `SIGN_IN_PATH`; `finish` hands it to the hub as
 * the account signed in to the app, since the hub checks who finishes. Nothing is kept here: the hub
 * alone holds the sign-in's state and proof.
 */

/** Fixed, so a service that keeps the registered address sees the same one every time. */
export const PORT = 47_821;
const PATH = '/mcp-oauth/callback';
/** The hub's own provider sign-in return path, here on this computer. */
export const SIGN_IN_PATH = '/api/connections/sign-in/callback';
/** As long as the hub waits for the owner to approve. */
const OPEN_MS = 10 * 60_000;

let servers: Server[] = [];
let timer: ReturnType<typeof setTimeout> | undefined;
let hub = '';
let finish: ((search: string) => Promise<string>) | undefined;

/** Closes the return page (it also closes by itself). */
export function closeReturn() {
  clearTimeout(timer);
  timer = undefined;
  for (const server of servers) server.close();
  servers = [];
}

const escape = (text: string) => text.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);
function answer(response: ServerResponse, text: string) {
  response.writeHead(200, {
    'Content-Type': 'text/html; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  response.end(
    `<!doctype html><meta charset="utf-8"><title>Crewstead</title><p>${escape(text)}</p>`,
  );
}

function listen(host: string) {
  const server = createServer((request, response) => {
    const url = new URL(request.url ?? '/', `http://localhost:${PORT}`);
    if (request.method === 'GET' && url.pathname === SIGN_IN_PATH && finish) {
      const done = finish;
      finish = undefined;
      void done(url.search).then(
        (text) => answer(response, text),
        () => answer(response, 'The hub could not be reached. Start again in Crewstead.'),
      );
      return;
    }
    if (request.method !== 'GET' || url.pathname !== PATH || !hub) {
      response.writeHead(404).end();
      return;
    }
    response.writeHead(302, {
      Location: `${hub}/api/mcp-oauth/callback${url.search}`,
      'Cache-Control': 'no-store',
    });
    response.end();
  });
  return new Promise<Server>((done, fail) => {
    server.once('error', fail);
    server.listen(PORT, host, () => done(server));
  });
}

/**
 * Opens the return page for a sign-in started at `address` (the hub's origin), for 10 minutes
 * from the latest start; resolves its port, or rejects when the port is taken. `signIn` takes a
 * provider sign-in's answer once and says, for the browser tab, how it went.
 */
export async function openReturn(address: string, signIn?: (search: string) => Promise<string>) {
  hub = address;
  if (signIn) finish = signIn;
  if (!servers.length) {
    // `localhost` may mean either address in the owner's browser; IPv6 is optional.
    servers = [await listen('127.0.0.1')];
    await listen('::1').then(
      (server) => servers.push(server),
      () => {},
    );
  }
  clearTimeout(timer);
  timer = setTimeout(closeReturn, OPEN_MS);
  timer.unref();
  return PORT;
}

/** A GET as the app's session (its hub sign-in): where it redirects to, else its page's text. */
function ask(session: Session, url: string) {
  return new Promise<{ location?: string; text: string }>((done, fail) => {
    const request = net.request({
      url,
      session,
      useSessionCookies: true,
      redirect: 'manual',
      bypassCustomProtocolHandlers: true,
    });
    request.on('redirect', (_status, _method, location) => {
      request.abort();
      done({ location, text: '' });
    });
    request.on('response', (response) => {
      let text = '';
      response.on('data', (chunk) => (text += chunk.toString()));
      response.on('end', () => done({ text }));
    });
    request.on('error', fail);
    request.end();
  });
}

/**
 * Hands a provider sign-in's answer to the hub at `address` as the app's signed-in account, and
 * `open`s the page the hub sends it to in the app's window; says, for the browser tab, how it went.
 */
export function handOver(session: Session, address: string, open: (url: string) => void) {
  return async (search: string) => {
    const { location, text } = await ask(session, `${address}${SIGN_IN_PATH}${search}`);
    const next = location ? new URL(location, address) : undefined;
    if (next?.origin === address) {
      open(next.href);
      return 'Done. Close this tab and go back to Crewstead.';
    }
    return (
      text.replace(/<[^>]*>/g, ' ').trim() || 'Signing in did not finish. Start again in Crewstead.'
    );
  };
}
