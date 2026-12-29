# Computers and projects

A chat can work on any of your computers that runs the Crewstead app, or its headless mode. The
computer connects out to the hub, so it needs no open port, and the hub never reaches into it beyond
what you allowed.

**Settings → Projects** lists your computers, whether each is online, and their projects.

## Connecting a computer

- **With the app:** sign in and answer **Allow** to **Let chats use this computer?** If you chose
  **Not now**, use **Let chats use this computer…** in the tray.
- **Without a screen:** see [Headless mode](#headless-mode).

A computer stays connected while the app runs. When it is off, its projects show as offline, and they
come back as they were when the app starts again.

## Projects

A project is a folder chats may work in. Add one:

- in the app: **Settings → Projects → Add project**, then pick the folder;
- in a terminal on that computer: `crewstead add <folder> [name]`.

Removing a project never touches its files.

Each project has its own rules, in its row's menu:

| Rule         | When on                                                                       |
| ------------ | ----------------------------------------------------------------------------- |
| **Commands** | Chats may run commands, in the sandbox, each one approved or reviewed         |
| **Git**      | Commands may commit and branch; Git hooks and Git config stay read-only       |
| **Browser**  | Chats may use a browser on this computer, where `localhost` is this computer  |
| **Network**  | Commands and the browser may reach other computers; without it only localhost |

Commands, Browser and Network are on for a new project.

### Instruction files

Before each message in a project, the model is given the instruction files in the project's folder,
as coding agents read them:

| File                                                | Read by          |
| --------------------------------------------------- | ---------------- |
| `AGENTS.md`                                         | Every model      |
| `CLAUDE.md`, `.claude/CLAUDE.md`, `CLAUDE.local.md` | Claude models    |
| `GEMINI.md`                                         | Gemini models    |

An edit applies from the next message. Only the first 32 KB of a file are read. A folder inside the
project may hold an `AGENTS.md` of its own; the model reads it before changing files there.

## Whole computer

A whole-computer chat works anywhere on the computer, as you. It is off until you turn it on at the
computer itself, so no one can turn it on from the hub:

- in the tray: **Chats may use the whole computer**;
- in a terminal: `crewstead computer on`.

Then **Whole computer** appears among the computer's places. Commands that only read run at once, in
the sandbox. Everything else asks you first and runs with your own access. Reading private places
(SSH keys, sign-in folders and the like) asks every time, and only you can allow it.

Its menu in **Settings → Projects** has **Commands** and **Browser** switches, and **Turn off whole
computer**, which works from anywhere.

## Terminals

Terminals let you open shells on the computer from any device, and type into the chats' background
commands. Turn them on at the computer with `crewstead terminal on`, or from the **Terminals** row in
**Settings → Projects** in the app on that computer. **Turn off terminals** works from anywhere.

## The sandbox

Commands in projects run in a sandbox: only the project folder is writable, and there is no network
unless the command asks for it.

- **Linux:** [bubblewrap](https://github.com/containers/bubblewrap). The app brings its own; a system
  `bwrap` is used first when installed. Some systems block it: when AppArmor or turned-off user
  namespaces stop it, `crewstead status` and **Settings → Projects** say what to run.
- **Windows:** commands can't write outside the project. **Isolate commands in a sandbox…** in the
  tray (or `crewstead sandbox setup`) goes further: commands run as a separate hidden user that can't
  read your files and gets the network only when asked. It needs an administrator once.
- **macOS:** no sandbox yet.

Without a sandbox, commands run as you, and each one needs your own approval: **Auto-review** and
**Approve all** don't apply to them. Projects on such a computer show "no sandbox" in **Where:**.

A command can ask to run outside the sandbox, for what the sandbox stops, such as `git push` over SSH
with your keys. Only you can allow that, every time.

## Headless mode

On a server or any computer without a screen, the app runs without a window:

```bash
./Crewstead.AppImage --headless connect https://hub.example   # once, with a token from the hub
./Crewstead.AppImage --headless                               # later
```

The token comes from **Settings → Projects → Connect a computer** in the hub: copy the command and
the token it shows. The token is shown only once. To start it with the computer, run it from a
systemd user unit or Task Scheduler.

## The crewstead command

The headless app (`--headless <command>`) and a development checkout's `crewstead` command take these
commands:

| Command                           | Does                                                           |
| --------------------------------- | -------------------------------------------------------------- |
| `status`                          | Shows the hub, the service, projects and allowed folders       |
| `connect <hub>`                   | Connects to a hub, with a token from its Settings              |
| `add <folder> [name]`             | Adds a project, to Personal                                    |
| `remove <name>`                   | Removes a project; its files stay                              |
| `allow <folder>`                  | Lets the hub add projects inside this folder                   |
| `disallow <folder>`               | Stops that; projects already added stay                        |
| `computer on\|off`                | Lets chats work on the whole computer                          |
| `computer commands\|browser on\|off` | Narrows what whole-computer chats may use                   |
| `terminal on\|off`                | Lets you open shells here from Crewstead                       |
| `sandbox setup\|remove`           | On Windows: the separate sandbox user                          |
| `install-browser`                 | Downloads the browser chats use again                          |
| `run`                             | Runs in this terminal                                          |
