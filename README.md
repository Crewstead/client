# Crewstead client

Crewstead is a self-hosted place to work with AI models. This repository is its client: the web app
the hub serves, the desktop app, and the service that lets chats work on a computer.

| Folder     | What it is                                                     |
| ---------- | -------------------------------------------------------------- |
| `web/`     | The web app (Svelte 5, SvelteKit)                              |
| `ui/`      | Shared styles and design tokens                                |
| `daemon/`  | The computer service: projects, commands, browsers             |
| `desktop/` | The desktop app (Electron), with the computer service built in |

## Development

```bash
pnpm install
pnpm check && pnpm lint && pnpm test
```
