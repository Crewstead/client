# Crewstead

Crewstead is a self-hosted place to work with AI models: chats with your own models, in your own
projects, on your own computers. This repository is its client: the web app, the desktop app and the
service that lets chats work on a computer.

![A chat in a project: the model writes a file, and the change shows as a diff](docs/screenshots/chat-edit.png)

## What it does

- **Your models.** Connect a provider with an API key or by signing in, or a local model server.
  Each chat picks its model.
- **Your projects.** A chat can work in a project folder on one of your computers: read and edit
  files, run commands, use a browser.
- **You stay in control.** Commands run in a sandbox. Each action is asked first, checked by a
  reviewing model, or allowed, as you choose per chat.
- **Changes in view.** Edits show as diffs in the chat, and the side panel has the project's source
  control, terminals, browsers and subagents.
- **Work that runs by itself.** Scheduled tasks, subagents, workflows, skills and MCP servers.

![The end of a reply, with its changes in Source Control beside the chat](docs/screenshots/chat-summary.png)

![Models from a provider connected in Settings](docs/screenshots/models.png)

## Install the desktop app

Download it from [Releases](https://github.com/Crewstead/client/releases):

| System  | File                                                           |
| ------- | -------------------------------------------------------------- |
| Linux   | `Crewstead-<version>-linux-x86_64.AppImage`                    |
| Windows | `Crewstead-<version>-win-x64.exe` (no administrator needed)    |
| macOS   | `Crewstead-<version>-mac-arm64.dmg` or `…-mac-x64.dmg` (Intel) |

The `-portable` files for Linux and Windows install nothing: settings stay in a `Crewstead Data`
folder beside the file, and deleting both removes everything.

The apps are not signed yet. On Windows choose **More info → Run anyway**; on macOS right-click the
app and choose **Open**.

On first start the app asks for your hub's address, then you sign in. It then asks whether chats may
use this computer. After that it runs in the tray and starts with the computer.

### Sandbox

- **Linux:** commands run in bubblewrap.
- **Windows:** commands cannot write outside the project. The tray's **Isolate commands in a
  sandbox…** also runs them as a separate user with no access to your files.
- **macOS:** no sandbox yet, so you approve each command.

## Headless

`--headless` runs the app without a window, in a terminal (a server, a build machine):

```bash
./Crewstead.AppImage --headless connect https://hub.example   # once, with a token from the hub
./Crewstead.AppImage --headless                               # later
```

The token comes from the hub: **Settings → Projects → Connect a computer**. To start it with the
computer, run it from a systemd user unit or Task Scheduler. `--headless help` lists its commands.

## Documentation

[The documentation](docs/README.md) covers models, chats, approvals, computers and projects, tools,
skills, automation, and running a hub.

## Development

```bash
pnpm install
pnpm check && pnpm lint && pnpm test
pnpm --filter @crewstead/desktop start   # the desktop app from this checkout
pnpm --filter @crewstead/desktop dist    # its installer, in desktop/dist
```

| Folder             | What it is                                            |
| ------------------ | ----------------------------------------------------- |
| `web/`             | The web app (Svelte 5, SvelteKit) the hub serves      |
| `ui/`              | Shared styles and design tokens                       |
| `desktop/`         | The desktop app (Electron), with the computer service |
| `daemon/`          | The computer service: projects, commands, browsers    |
| `sandbox-windows/` | The Windows command sandbox                           |

