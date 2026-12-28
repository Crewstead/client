# The side panel

**Chat details** in the chat header opens the side panel: what the chat is running, what it changed,
and what it costs.

The panel comes in two layouts. Switch to the newer one in **Settings → Appearance → Experimental →
Activity bar in the details panel**.

## The activity bar

![The activity bar with Source Control open](screenshots/chat-summary.png)

A narrow bar of icons picks one view at a time:

| View               | Shows                                                                |
| ------------------ | -------------------------------------------------------------------- |
| **Subagents**      | Other models this chat handed tasks to, and what each is doing       |
| **Watches**        | Background commands: dev servers, builds and other long runs         |
| **Terminals**      | Shells you opened on the chat's computer                             |
| **Browsers**       | The chat's browser tabs                                              |
| **Source Control** | The project's Git changes                                            |
| **Plans**          | The project's plans (see [Automation](automation.md#plans))          |
| **Walkthroughs**   | This chat's walkthroughs (see [Automation](automation.md))           |

**Source Control** and **Plans** appear only in project chats.

### Source Control

It works like the one in VS Code:

- **Repositories** lists the Git repositories in the project; **Changes** lists their files in
  **Staged Changes** and **Changes**.
- **Stage**, **Unstage** and **Discard** act on one file or on a whole group.
- Clicking a file opens its diff, **Side by side** or **Inline view**.
- The **Message** box takes the commit message; **Generate Commit Message** asks the chat's model to
  write one. **Commit** commits, or Ctrl+Enter (⌘Enter on a Mac).
- **Sync Changes** pulls and pushes; a branch with no remote shows **Publish Branch**.
- **View as List** and **View as Tree** change how files are shown; **Refresh** reads Git again.

### Watches

A background command keeps running after the model's step ends: a dev server, a long build, a test
watcher. The model reads its output when it needs it. Each watch has **Open its terminal**, where you
can see and type into it, and **Stop**.

### Terminals

**New terminal** opens a shell on the chat's computer, in the project folder. Terminals have to be
turned on at the computer first (see [Computers and projects](computers-and-projects.md#terminals)).

### Browsers

The chat's browser tabs, as small previews. **Open in full view, to watch or take control** opens the
live browser (see [Built-in tools](tools.md#live-browsers)).

## The classic tabs

The older layout has three tabs:

- **Live**: subagents, background commands, terminals and browsers in one list.
- **Files**: the files this chat changed, the files you attached, and the project's folder, computer
  and path.
- **Chat**: usage (context, tokens and cost), plan limits, **All statistics**, and the chat's plans and
  walkthroughs.
