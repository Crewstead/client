# Crewstead client

What people use to reach a [Crewstead](https://github.com/Crewstead/server) hub:

| Folder    | What it is                                                                                 |
| --------- | ------------------------------------------------------------------------------------------ |
| `web/`    | The Svelte 5 / SvelteKit web app the hub serves                                            |
| `ui/`     | Its shared styles and design tokens                                                        |
| `daemon/` | The computer service: lets chats work in this computer's projects and use Claude Code here |

| `desktop/` | The desktop app (Electron): the hub's web app in a window, with the computer service built in |

Planned here too: a mobile app. See `docs/plan/28-distribution.md` in the server repository.

## The desktop app

Each release has installers: `Crewstead-<version>-linux-x86_64.AppImage` (one file),
`Crewstead-<version>-win-x64.exe` (installs for you, no admin rights) and `.dmg` files for Macs
(Apple silicon and Intel). For Linux and Windows there is also `…-portable.AppImage` and
`…-portable.exe`: one file that installs nothing, keeps its settings and sign-ins in a `Crewstead Data`
folder beside it, does not start with the computer and does not update itself; delete both and
nothing is left. They are not signed yet: Windows warns once (More info → Run anyway),
macOS asks you to open it with right-click → Open.

On first start it asks for your hub's address, then you sign in. It then asks once whether chats may
use this computer; yes registers it with the hub as you and runs the computer service in the
background, nothing to copy or install. Closing the window keeps it in the tray, and it starts with the
computer (the tray menu turns that off, allows folders for projects and switches whole-computer chats).
Project commands run in a sandbox: bubblewrap on Linux; on Windows `crewstead-sandbox.exe`
(`sandbox-windows/`, as Codex does it), which keeps them from writing outside the project, and after
the tray's "Isolate commands in a sandbox…" (Windows asks for an administrator once) runs them as a
hidden user that cannot read your files and has no network unless a command asks for it. On macOS,
and wherever no sandbox works, you approve each command yourself. It does not update itself yet:
install a newer release over it.

```bash
pnpm --filter @crewstead/desktop start   # run it from this checkout
pnpm --filter @crewstead/desktop dist    # build this system's installer into desktop/dist
```

## Development

Check out `core`, `client` and `server` side by side, then:

```bash
pnpm install
pnpm check && pnpm lint && pnpm test
```

The web app is developed through the server: `pnpm dev` in `server` runs the hub and this web app
together (http://127.0.0.1:4173). `pnpm build` here builds it for `pnpm start` there.

## Run the app without a window

`Crewstead --headless` (the AppImage, the portable file or the installed app) runs only this
computer's service, in the terminal, with no window or tray and no screen needed:

```bash
./Crewstead.AppImage --headless connect https://hub.example   # once: the token from Settings → Projects → Connect a computer
./Crewstead.AppImage --headless                               # later: the saved connection
```

What follows `--headless` is the service's command line (`help`, `status`, `allow <folder>`, …). To
start it with the computer, run it from the system's own service manager (a systemd user unit, Task
Scheduler). Opening the app with its window takes the connection over.

## Connect a computer without the app

A computer without a screen (a server, a build machine) joins a hub from a checkout of this repository
(Linux):

```bash
pnpm install
pnpm machine connect http://127.0.0.1:4173   # paste the token from the hub's Settings
```

It installs the `crewstead` command and a user service that starts with the computer;
`crewstead help` lists the rest. Project commands run isolated with `bwrap`, which must be installed.
Rules for contributors are in [AGENTS.md](AGENTS.md).
