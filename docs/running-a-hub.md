# Running a hub

The hub is one Node.js process with a PostgreSQL database. It serves the web app and the API on one
port.

## What it needs

- Linux (other systems are not tested).
- Node.js 24 and pnpm (`corepack enable` provides it).
- PostgreSQL, or Docker to run one.
- The hub's and the client's code side by side: `crewstead/server` and `crewstead/client`.

Optional:

| For                         | Needs                                                           |
| --------------------------- | --------------------------------------------------------------- |
| Web search                  | A SearXNG with JSON output, or Podman to run one on the hub     |
| Code sandbox for cloud chats | Rootless Podman                                                |
| Browser on the server       | `pnpm install-browser` (Chromium)                               |
| Local models                | An OpenAI-compatible server, in `HUB_COMPATIBLE_ENDPOINTS`      |

## Install

From the hub's folder:

```bash
pnpm install
pnpm run setup
```

Setup asks whether to start PostgreSQL in Docker or use one you already have, then creates the first
account: its username, and a password of at least 10 characters. That account is the hub's owner.
Running setup again changes nothing that is already set up.

Then:

```bash
pnpm build && pnpm start     # the hub on http://127.0.0.1:4317
```

Open it, sign in, and connect a provider in **Settings → Models**.

## Docker

```bash
cp .env.example .env    # set POSTGRES_PASSWORD to a long random value
docker compose up -d --build
```

This runs the hub, PostgreSQL and SearXNG, with data in volumes, on `127.0.0.1:4317`. For the first
start set `HUB_BOOTSTRAP_LOGIN` and `HUB_BOOTSTRAP_PASSWORD` in `.env`, then remove the password.

## HTTPS

The hub listens on `127.0.0.1` only. To reach it from other devices, put an HTTPS reverse proxy
(nginx, Caddy) in front of it and set:

```bash
HUB_PUBLIC_URL=https://crewstead.example.org   # with Docker; otherwise HUB_CLIENT_ORIGINS
HUB_SECURE_COOKIES=1
HUB_TRUST_PROXY=127.0.0.1
```

The desktop app and computers connect to that address.

## Settings

Settings come from the environment or a `.env` file in the hub's folder; the environment wins.

| Setting                    | Means                                                                     |
| -------------------------- | ------------------------------------------------------------------------- |
| `HUB_DATA_DIR`             | Data folder, `~/.local/share/crewstead` by default                        |
| `HUB_DATABASE_URL`         | PostgreSQL address, instead of the one setup saved                        |
| `HUB_DATABASE_SCHEMA`      | A schema of its own, for several hubs in one database                     |
| `HUB_PORT`                 | Port, 4317 by default                                                     |
| `HUB_HOST`                 | Address to listen on, `127.0.0.1` by default                              |
| `HUB_CLIENT_ORIGINS`       | Addresses the app is opened at, comma-separated                           |
| `HUB_TRUST_PROXY`          | Reverse proxies whose `X-Forwarded-For` is trusted                        |
| `HUB_SECURE_COOKIES`       | `1`: cookies only over HTTPS                                              |
| `HUB_COMPATIBLE_ENDPOINTS` | OpenAI-compatible servers, as `id\|Label\|url`, separated by `;`          |
| `HUB_SEARXNG_URL`          | A SearXNG to search with                                                  |
| `HUB_DISABLE_MODULES`      | Parts of the hub to leave off, comma-separated                            |
| `HUB_BOOTSTRAP_LOGIN`      | Creates this account at start, if it is missing                           |
| `HUB_BOOTSTRAP_PASSWORD`   | Its password; remove it after the first start                             |

A local server in `HUB_COMPATIBLE_ENDPOINTS` may use plain HTTP; any other needs HTTPS:

```bash
HUB_COMPATIBLE_ENDPOINTS="ollama|Ollama|http://127.0.0.1:11434/v1"
```

## Parts you can leave off

Every part below can be left off with `HUB_DISABLE_MODULES`; the hub works without it.

| Id                                   | Part                                              |
| ------------------------------------ | ------------------------------------------------- |
| `organisations`                      | Organisations                                     |
| `connections`                        | Personal provider keys                            |
| `openai-provider`, `anthropic-provider`, `deepseek-provider`, `chatgpt-provider`, `google-provider`, `soniox-provider` | Those providers |
| `openai-compatible`                  | OpenAI-compatible providers and Custom API        |
| `machines`                           | Computers, Claude Code and Antigravity            |
| `local-images`                       | Image servers on your computers, as free image models |
| `planning`, `skills`, `walkthroughs`, `workflows`, `scheduled-tasks`, `mcp-servers` | Those features |
| `web-search`, `server-browser`, `cloud-sandbox` | The hub's built-in tools               |

## Development

```bash
pnpm dev                # http://127.0.0.1:4173, reloads on changes
pnpm dev -- --mock      # adds test models that answer without a provider
pnpm check && pnpm lint && pnpm test
```
