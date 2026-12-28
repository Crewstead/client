<script lang="ts">
  import SettingsHeading from '#lib/components/SettingsHeading.svelte';
  import LoadingRows from '#lib/components/LoadingRows.svelte';
  import OptionPicker from '#lib/components/OptionPicker.svelte';
  import { siteData, type SiteCount } from '#lib/desktop/site-data.ts';
  import { notices } from '#lib/notices.svelte.ts';
  import '@crewstead/ui/settings-cards.css';
  import '@crewstead/ui/projects.css';
  import '@crewstead/ui/providers.css';
  import '@crewstead/ui/site-data.css';
  const plural = (count: number) => (count === 1 ? '1 cookie' : `${count} cookies`);
  /** Shows why the app could not do it, without the app's own prefix. */
  const failed = (cause: unknown) =>
    notices.show(
      (cause instanceof Error ? cause.message : String(cause)).replace(
        /^Error invoking[^:]*: /,
        '',
      ),
    );

  let kept = $state<SiteCount[]>();
  /** The kept sites could not be read: no more loading rows. */
  let unread = $state(false);
  async function refresh() {
    try {
      kept = await siteData.kept();
    } catch (cause) {
      unread = true;
      failed(cause);
    }
  }
  async function remove(site: string) {
    await siteData.remove(site).catch(failed);
    await refresh();
  }

  let sources = $state<{ id: string; label: string }[]>([]);
  let source = $state('');
  let sites = $state<SiteCount[]>();
  let filter = $state('');
  let chosen = $state<string[]>([]);
  let busy = $state(false);
  let note = $state('');
  const shown = $derived(
    (sites ?? []).filter((entry) => entry.site.includes(filter.trim().toLowerCase())),
  );
  async function pick(id: string) {
    source = id;
    sites = undefined;
    chosen = [];
    note = '';
    if (!id) return;
    try {
      sites = await siteData.sites(id);
    } catch (cause) {
      failed(cause);
    }
  }
  async function bring() {
    busy = true;
    note = '';
    try {
      const done = await siteData.import(source, chosen);
      if (!done.cancelled) {
        note =
          `Imported ${plural(done.imported)}` +
          (done.skipped ? `; ${plural(done.skipped)} could not be read and were left out.` : '.');
        chosen = [];
        await refresh();
      }
    } catch (cause) {
      failed(cause);
    } finally {
      busy = false;
    }
  }
  $effect(() => {
    void refresh();
    void siteData.sources().then(
      (found) => (sources = found),
      () => (sources = []),
    );
  });
</script>

<!-- The desktop app's own browser: the sites it keeps data for, and importing sign-ins into it. -->
<SettingsHeading page title="App browser">
  The browser chats on this computer use, in the panel beside the chat. It keeps its own sign-ins,
  apart from your other browsers.
</SettingsHeading>
<section class="settings-section" aria-label="Sites in the app browser">
  <SettingsHeading title="Sites it keeps data for" />
  <div class="settings-card setting-lines site-kept">
    {#if !kept && !unread}<LoadingRows label="Loading sites" />{/if}
    <ul>
      {#each kept ?? [] as entry (entry.site)}
        <li aria-label={entry.site}>
          <span class="row-name">{entry.site}</span>
          <span class="row-status">{plural(entry.cookies)}</span>
          <button class="button subtle small" onclick={() => remove(entry.site)}>Remove</button>
        </li>
      {:else}
        {#if kept}<li class="provider-empty">
            No sites yet. Sign in to one there, or import sign-ins below.
          </li>{/if}
      {/each}
    </ul>
  </div>
</section>

<section class="settings-section" aria-label="Import sign-ins">
  <SettingsHeading title="Import from another browser">
    Copy chosen sites’ cookies, sign-ins included, from a browser on this computer. They stay on
    this computer, and Crewstead asks before each import.
  </SettingsHeading>
  <div class="settings-card site-import">
    {#if sources.length}
      <div class="site-import-source">
        <span aria-hidden="true">From</span>
        <OptionPicker
          value={source}
          options={sources.map((entry) => ({ value: entry.id, label: entry.label }))}
          label="Import from"
          placeholder="Choose a browser"
          wide
          onchange={pick}
        />
      </div>
    {:else}
      <p class="row-status">No Chrome, Chromium, Edge, Brave or Vivaldi profile found here.</p>
    {/if}
    {#if sites}
      <input type="search" placeholder="Find a site" aria-label="Find a site" bind:value={filter} />
      <ul class="choose-list site-import-list" aria-label="Sites to import">
        {#each shown as entry (entry.site)}
          <li>
            <label class="choose-row">
              <input type="checkbox" value={entry.site} bind:group={chosen} />
              <span>{entry.site}</span>
              <span class="row-status">{plural(entry.cookies)}</span>
            </label>
          </li>
        {:else}<li class="provider-empty row-status">No sites match.</li>{/each}
      </ul>
      <div class="site-import-actions">
        {#if note}<span class="row-status" role="status">{note}</span>{/if}
        <button class="button primary" disabled={busy || !chosen.length} onclick={bring}
          >{chosen.length > 1 ? `Import ${chosen.length} sites` : 'Import'}</button
        >
      </div>
    {/if}
  </div>
</section>
