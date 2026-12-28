# Skills and MCP servers

## Skills

A skill is a set of instructions for one kind of work: reviewing code, debugging, writing tests. A
model sees only each skill's short description and loads the full instructions when a task needs
them.

**Settings → Skills** lists them in two groups:

- **For everyone on this hub**: the hub owner's skills, in every account. The hub starts with
  `browser`, `code-review`, `debug`, `write-tests`, `plan-changes`, `security-review` and
  `explain-code`; the owner can change or delete them.
- **Personal**: only yours, in all your chats.

**New skill** opens the editor:

- **Name**: lowercase letters, digits and dashes.
- **When to use it**: the description models read to decide when to load the skill. Say when, not
  how.
- **Instructions**: what the model does once it loaded the skill.
- **On**, and **In every chat**, which loads the skill in every chat from the start.

**Import SKILL.md** reads a skill written for another tool, and **Export** saves one.

In a chat:

- `@name` in a message makes the model use that skill for it.
- **Skills** in the chat header keeps skills on for that chat, or off.
- Asking the model to write a skill works too; it asks you before saving it.

## MCP servers

MCP servers give models tools from other services: issues in Linear, pages in Notion, files in
Dropbox, payments in Stripe and many more. The hub connects to them, not your device, so they work
from any chat.

**Settings → MCP servers → Add server** opens a catalogue. Pick a service and press **Connect**:

- Most services sign in through their own page.
- Some (Slack, HubSpot, Asana, Google Workspace and others) need an app of your own at the service:
  the form asks for its **Client ID** and **Client secret**, and shows the return address to enter
  there.
- A few take a token or key, such as GitHub's personal access token.
- Some need nothing: Context7, DeepWiki, Microsoft Learn, Hugging Face and Exa.

**Other → Custom server** adds any MCP server by its address: a Streamable HTTP server on the
internet. Optional **Headers** carry its key; they stay on the hub, are never shown again and never
reach models.

Each server's row lists its tools. For each tool you choose:

| Rule             | Means                                 |
| ---------------- | ------------------------------------- |
| **Ask first**    | Each call waits for your approval     |
| **Always allow** | Calls run without asking              |
| **Off**          | Models never see the tool             |

Tools marked **Reads only** only read. The row also has **Sign in again**, **Sign out**, **Edit** and
**Remove**.

Models can add servers for you too ("connect the Linear MCP server"); removing one asks first.
