# Built-in tools

What a model can do depends on where its chat works. A project chat gets the project's files,
commands and browser; every chat gets the hub's own tools.

## The hub's tools

**Settings → Built-in tools** lists the tools the hub gives every chat, also without a project. Only
the hub's owner changes them.

- **Web search**, under **Where searches go**:
  - **Run on this hub**: the hub starts its own [SearXNG](https://docs.searxng.org/). Needs Podman on
    the server.
  - **Use an address**: a SearXNG you run elsewhere, in **SearXNG address**. It must have JSON output
    turned on.
  - **Off**: chats get no search tools.
- **Browser on the server**: a browser on the hub for chats without a project. It opens public sites
  only. If Chromium is missing, the row says what to run.
- **Code sandbox**: a throwaway Linux sandbox for each chat without a project, to write files and run
  code. It has no access to the hub's data or your computers and reaches public websites only. A
  sandbox is deleted after a day unused; turning the switch off deletes them all.

## Live browsers

A chat's browser is a real browser you can watch. **Live browsers** in the sidebar shows every chat's
browser; **Open in full view, to watch or take control** in a chat's side panel opens one.

- **Back**, **Forward**, **Reload** and the address bar work as in any browser.
- **Take control** lets you click, scroll, type, copy and paste in the page yourself, for example to
  sign in. **Stop control** hands it back.
- **New tab**, **Close this tab**, **Zoom in**, **Zoom out**, **Fit** and **Full screen**.
- **Open chat** goes to the chat that uses the browser.

In the desktop app, **Settings → App browser** lists the sites the app's own browser has data for.

## What models can call

Each tool call shows in the chat with its result. Tools that change something ask first, as set by
[Approvals](approvals.md).

**In a project**

| Tool                                | Does                                                     |
| ----------------------------------- | -------------------------------------------------------- |
| `list_files`, `read_file`           | Lists folders, reads files (and sees PNG and JPEG files) |
| `search_files`                      | Searches the project with a regular expression           |
| `edit_file`, `write_file`           | Changes a file, or writes a whole one                    |
| `run_command`                       | Runs a command in the sandbox                            |
| `watch_start`, `watch_read`, …      | Starts and reads background commands                     |
| `browser_open`, `browser_click`, …  | Uses a browser on the project's computer                 |

**Everywhere**

| Tool                                     | Does                                                    |
| ---------------------------------------- | ------------------------------------------------------- |
| `web_search`, `web_fetch`                | Searches the web, reads a page as text                  |
| `browser_open`, …                        | Uses the browser on the server, in chats with no project |
| `chat_search`                            | Searches this chat's whole history                      |
| `chats_list`, `chat_read`                | Lists and reads your other chats                        |
| `chat_create`, `chat_send`, `chat_wait`  | Starts chats and talks to them                          |
| `chat_rename`, `chat_archive`            | Renames and archives chats                              |
| `agent`, `agent_status`, `agent_wait`    | Hands tasks to subagents, when you ask for it           |
| `ask_user`                               | Asks you a few multiple-choice questions                |
| `use_skill`, `skill_create`, …           | Uses and writes [skills](skills-and-mcp.md)             |
| `mcp_tools`, `mcp_call`, …               | Uses [MCP servers](skills-and-mcp.md#mcp-servers)       |
| `schedule_create`, …                     | Manages [scheduled tasks](automation.md)                |
| `plan_make`, `plan_review`, …            | Writes and reviews [plans](automation.md#plans)         |
| `walkthrough_show`, …                    | Makes [walkthroughs](automation.md#walkthroughs)        |
| `workflow_save`, …                       | Writes [workflows](automation.md#workflows)             |

Chats never delete other chats: only you can.

## Subagents

When you ask for it ("look into these three things at once"), a model hands tasks to subagents. Each
works in a fresh context in the background, and the chat collects their answers. **Subagents** in
the side panel shows what each is doing.
