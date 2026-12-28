<script lang="ts">
  import SettingsHeading from '#lib/components/SettingsHeading.svelte';
  import LoadingRows from '#lib/components/LoadingRows.svelte';
  import RowMenu from '#lib/components/RowMenu.svelte';
  import { Check, Copy } from '@lucide/svelte';
  import { request } from '#lib/api.ts';
  import { showError } from '#lib/notices.svelte.ts';
  import '@crewstead/ui/settings-cards.css';
  import '@crewstead/ui/account-settings.css';
  import '@crewstead/ui/hub-accounts.css';
  interface Account {
    id: string;
    login: string;
    owner: boolean;
    mustChangePassword?: boolean;
  }
  const id = $props.id();
  let accounts = $state<Account[]>([]);
  let login = $state('');
  let busy = $state(false);
  /** The list was asked for once, whether or not it came. */
  let loaded = $state(false);
  /** A one-time password just made, shown until dismissed; it is never shown again. */
  let issued = $state<{ login: string; password: string; added: boolean }>();
  let copied = $state(false);
  async function load() {
    try {
      accounts = await request<Account[]>('/hub/accounts');
    } catch (cause) {
      showError(cause, 'Could not load the accounts.');
    } finally {
      loaded = true;
    }
  }
  void load();
  async function act(work: () => Promise<void>) {
    busy = true;
    copied = false;
    try {
      await work();
      await load();
    } catch (cause) {
      showError(cause, 'That did not work.');
    } finally {
      busy = false;
    }
  }
  const add = (event: SubmitEvent) => {
    event.preventDefault();
    return act(async () => {
      const result = await request<{ user: Account; temporaryPassword: string }>('/hub/accounts', {
        method: 'POST',
        body: JSON.stringify({ login: login.trim() }),
      });
      issued = { login: result.user.login, password: result.temporaryPassword, added: true };
      login = '';
    });
  };
  const reset = (account: Account) =>
    act(async () => {
      const result = await request<{ temporaryPassword: string }>(
        `/hub/accounts/${account.id}/reset`,
        { method: 'POST' },
      );
      issued = { login: account.login, password: result.temporaryPassword, added: false };
    });
  const remove = (account: Account) =>
    act(async () => {
      await request(`/hub/accounts/${account.id}`, { method: 'DELETE' });
      if (issued?.login === account.login) issued = undefined;
    });
  async function copy() {
    if (!issued) return;
    await navigator.clipboard.writeText(issued.password);
    copied = true;
  }
</script>

<section class="settings-section" aria-label="People on this hub">
  <SettingsHeading page title="People on this hub">
    Everyone who can sign in here. A new account gets a one-time password, and its person chooses
    their own at the first sign-in.
  </SettingsHeading>
  {#if issued}
    <div class="settings-card issued-password" role="status">
      <p>
        {issued.added ? 'Added' : 'New password for'} <strong>{issued.login}</strong>. Give them
        this one-time password privately; it is shown only now.
      </p>
      <div class="issued-line">
        <code>{issued.password}</code>
        <button class="button subtle small" onclick={copy} aria-label="Copy password"
          >{#if copied}<Check size={14} />Copied{:else}<Copy size={14} />Copy{/if}</button
        >
        <button class="link-button" onclick={() => (issued = undefined)}>Done</button>
      </div>
    </div>
  {/if}
  <div class="settings-card">
    <!-- The owner is always listed, so an empty list means it is still loading. -->
    {#if !accounts.length && !loaded}<LoadingRows label="Loading accounts" />{/if}
    <ul aria-label="Accounts">
      {#each accounts as account (account.id)}
        <li>
          <span class="profile-avatar small" aria-hidden="true"
            >{account.login[0]?.toUpperCase()}</span
          >
          <span class="row-name"
            >{account.login}{#if account.owner}<small class="role-tag">Owner</small
              >{:else if account.mustChangePassword}<small class="muted-text"
                >Has not chosen a password yet</small
              >{/if}</span
          >
          {#if !account.owner}
            <RowMenu
              label={`Manage ${account.login}`}
              title={account.login}
              disabled={busy}
              items={[
                {
                  label: 'Reset password',
                  confirm: 'Reset? It signs them out',
                  run: () => reset(account),
                },
                {
                  label: 'Delete',
                  confirm: 'Delete with all their chats?',
                  run: () => remove(account),
                },
              ]}
            />
          {/if}
        </li>
      {/each}
    </ul>
    <form class="card-footer inline-form" onsubmit={add} aria-label="Add account">
      <label for={`${id}-login`} class="sr-only">New account’s username</label>
      <input
        id={`${id}-login`}
        bind:value={login}
        required
        maxlength="64"
        autocapitalize="none"
        spellcheck="false"
        placeholder="New account’s username"
      />
      <button type="submit" class="button subtle small" disabled={busy || !login.trim()}
        >Add account</button
      >
    </form>
  </div>
</section>
