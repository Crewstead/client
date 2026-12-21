import type {
  ConnectionView,
  ContextId,
  ModelEntryView,
  ProviderInfo,
} from '@crewstead/core/protocol';
import { request, scoped } from '#lib/api.ts';
import { serverUrl } from '#lib/auth/connection.ts';

const desktopReturn = () =>
  (globalThis as { crewsteadDesktop?: { signInReturn?: () => Promise<number | string> } })
    .crewsteadDesktop?.signInReturn;

const send = (method: 'POST' | 'PATCH' | 'DELETE', body?: unknown): RequestInit => ({
  method,
  ...(body === undefined ? {} : { body: JSON.stringify(body) }),
});

/** Provider connections. API keys are sent once and never returned. */
export const connections = {
  providers: () => request<ProviderInfo[]>('/providers'),
  list: (context: ContextId) => request<ConnectionView[]>(scoped('/connections', context)),
  get: (id: string) => request<ConnectionView>(`/connections/${id}`),
  create: (
    context: ContextId,
    body: { provider: string; label: string; apiKey: string; dailyLimitUsd: number },
  ) => request<ConnectionView>(scoped('/connections', context), send('POST', body)),
  update: (
    id: string,
    patch: { label?: string; apiKey?: string; dailyLimitUsd?: number; maxRunning?: number | null },
  ) => request<ConnectionView>(`/connections/${id}`, send('PATCH', patch)),
  refresh: (id: string) => request<ConnectionView>(`/connections/${id}/refresh`, send('POST')),
  /**
   * Starts signing in at the provider and leaves this page for its consent screen. The hub returns
   * the browser to the provider's page here (or to this page with `signin_error`).
   */
  async signIn(options: {
    context: ContextId;
    provider: string;
    connectionId?: string;
    label?: string;
    dailyLimitUsd?: number;
  }) {
    // In the Crewstead app the consent screen opens in the computer's browser and comes back to the
    // app's return page on 127.0.0.1 (desktop/src/oauth-return.ts), which Sign in with ChatGPT needs.
    const port = await desktopReturn()?.().catch(() => undefined);
    const loopback = typeof port === 'number' ? port : undefined;
    const { authorizeUrl } = await request<{ authorizeUrl: string }>(
      '/connections/sign-in',
      send('POST', {
        ...options,
        server: serverUrl(),
        returnPath: `${location.pathname}${location.search}`.replace(/[?&]signin_error=[^&]*/, ''),
        ...(loopback ? { loopback } : {}),
      }),
    );
    if (loopback) window.open(authorizeUrl, '_blank');
    else location.assign(authorizeUrl);
  },
  remove: (id: string) => request(`/connections/${id}`, send('DELETE')),
  /** Turns an image model on or off; image_generate offers the ones that are on. */
  updateImageModel: (id: string, modelId: string, enabled: boolean) =>
    request<ConnectionView>(
      `/connections/${id}/image-models/${modelId}`,
      send('PATCH', { enabled }),
    ),
  updateModel: (
    id: string,
    modelId: string,
    patch: Partial<
      Pick<ModelEntryView, 'enabled' | 'inputUsd' | 'cachedInputUsd' | 'outputUsd'>
    > & {
      /** Follow the provider's listed price, discount included. */
      followListed?: true;
    },
  ) => request<ConnectionView>(`/connections/${id}/models/${modelId}`, send('PATCH', patch)),
};
