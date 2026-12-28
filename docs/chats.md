# Chats

## Starting a chat

**New chat** opens **What are we working on?** Under the message box:

- **Where:** the chat's place. **Cloud** works on the hub only: talk, skills, and a browser for public
  websites. A project works in that folder on its computer. **Whole computer** works anywhere on a
  computer, as you (see [Computers and projects](computers-and-projects.md)).
- The model button opens **Choose a model**. Search by model, provider or computer. Plans show how
  much of their limit is used, and models that support it show **Effort**.
- **Approvals:** how actions are approved (see [Approvals](approvals.md)).

New chats start with the model and approval mode you used last. The **+** next to a project in the
sidebar starts a chat in that project.

## Writing

- **Enter** sends, **Shift+Enter** starts a new line.
- **Attach files** adds images and text files; pasting and dropping them work too. A model that can't
  see images gets only their names.
- **Speak** types what you say (see [Models](models.md#voice-input)).
- `@name` mentions a skill, so the model uses it for this message.

While a reply runs, the send button becomes **Queue message**: your message waits and goes to the
model at its next step. **Send now** on a waiting message stops the reply and sends it at once;
**Edit** puts it back in the box. **Stop reply** stops the model.

When a reply stopped or failed, an empty box shows **Continue**, which carries on where it stopped.

## Slash commands

Type `/` to see them:

| Command                  | What it does                                                         |
| ------------------------ | -------------------------------------------------------------------- |
| `/compact [model]`       | Summarises earlier messages to free the model's context              |
| `/continue`              | Carries on where the last reply stopped                              |
| `/stats`                 | Opens the chat's statistics                                          |
| `/rename <name>`         | Renames the chat                                                     |
| `/new`                   | Opens a new chat                                                     |
| `/autocompact <tokens>`  | Summarises chats with this model at that size, such as `400K`        |
| `/autocompact off`       | Goes back to the default size                                        |

Any other text that starts with `/` is sent as a normal message.

## Editing and versions

Under your message: **Copy prompt**, **Edit prompt**, **Retry prompt** and **Pin message**. Up in an
empty message box edits your last message.

Under a reply: **Copy response**, **Regenerate response**, **Fork chat from here** (a new chat with
everything up to this point, named "… (fork)") and pin.

Editing or retrying a message keeps the old answer. The chat now has versions from that message on;
**Previous version** and **Next version** switch between them, with a counter such as `2 / 3`.

## Pins

**Pin message** keeps a message in the bar at the top of the chat, **Pinned · 1 of 3**. Clicking the
bar jumps to the pin; **Unpin message** removes it.

When you scroll up, **Latest messages** takes you back to the end. A dot on it means something new
arrived below.

## What a reply shows

- Tool calls, each with its result: files read, diffs of changes, commands and their output.
- Questions the model asks with a few answers to pick; you can always type your own.
- A step list when the model works through a longer task.
- **Worked for 2m 10s · 45 tok/s** at the end: how long it took and how fast the model wrote.

## Context

The ring next to the message box shows how full the model's context is. Hover it to see the numbers,
and click it for **Context and statistics**: what fills the context (instructions, tools, messages,
tool results, files), then the chat's messages, tool calls, files changed, approvals, and tokens and
cost by model.

When the context gets close to full, the chat summarises its earlier part by itself. `/compact` does
it now.

## The chat header

- The title: click it to rename the chat.
- **Export as Markdown** saves the chat as a `.md` file.
- **Chat details** opens the [side panel](side-panel.md).
- Headers also hold the chat's **Skills**, its **Scheduled tasks** and **Run a workflow** (see
  [Automation](automation.md)).

## The chat list

The left rail picks the place: **Cloud**, or a computer's projects. The list shows that place's chats.

- **Pin chat** keeps a chat at the top. Drag pinned chats, or press Alt+Up/Down, to reorder them.
- **Move chat** moves a chat to another project or to the cloud.
- **Archive chat** hides it. **Settings → Archived chats** has **Restore** and **Delete for good**.
- **List options** groups chats by date or model, sorts them, and adds sections of your own.

Dots on a chat show that it is working, waiting for your approval, has a new reply, or failed.

## Search

**Ctrl+K** (⌘K on a Mac) searches chat names and messages in the workspace. Filters narrow it down:

| Filter                         | Finds                                |
| ------------------------------ | ------------------------------------ |
| `in:name`                      | messages in one chat                 |
| `from:me`, `from:model`        | your messages or the model's replies |
| `has:file`, `image`, `link`    | messages with an attachment or link  |
| `has:code`                     | messages with code                   |
| `is:archived`, `is:pinned`     | archived or pinned chats             |
| `after:`, `before:`, `on:` a date | messages from those days          |

## Usage

**Usage** in the account menu shows what you used over 7 days, 30 days, 90 days, a year or all time:
tokens, cost, chats, messages, tool calls, files changed, reply speed and cache, then by model, place,
tool and chat.

## Workspaces

The workspace menu at the top of the sidebar switches between **Personal** and your organisations.
Each workspace has its own chats, projects and models.

## Keyboard

| Keys                  | Does                                     |
| --------------------- | ---------------------------------------- |
| Ctrl+K / ⌘K           | Search chats                             |
| Enter / Shift+Enter   | Send / new line                          |
| Up in an empty box    | Edit your last message                   |
| Escape                | Drop voice input; close a full-screen browser |
| Alt+Up / Alt+Down     | Move a pinned chat                       |
| Ctrl+Enter / ⌘Enter   | Commit, in Source Control                |
