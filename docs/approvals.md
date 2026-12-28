# Approvals

Models in Crewstead act: they change files, run commands, open pages and start other chats. Each chat
decides how much of that needs you.

## Approval modes

**Approvals:** under the message box picks the chat's mode:

| Mode            | What happens                                                                |
| --------------- | --------------------------------------------------------------------------- |
| **Ask first**   | Every action that changes something waits for you                           |
| **Auto-review** | A reviewer model checks each action against the chat; it asks you if unsure |
| **Approve all** | Everything runs, with no checks                                             |

Reading never asks: listing, reading and searching files run at once. On a whole computer, commands
that only read run at once too.

Each chat keeps its own mode. Changing it in a chat also sets what new chats start with; **Settings →
General → Tool approvals** sets it directly.

With **Auto-review**, the **Reviewer** menu picks the reviewer model: **Same as chat**, or any other
model. Each reviewed action shows its outcome, risk and reason, such as "Auto-review approved · low
risk: …". When the reviewer can't decide, the action waits for you.

## An approval card

An action that waits shows a card with what it will do: the command, the diff, or the page. Its
buttons:

- the approval, named after the action: **Run**, **Approve change**, **Allow** or **Approve**;
- **Decline**, which tells the model you said no;
- **Approve all from now on**, which switches the chat to **Approve all** and lets through everything
  it is waiting on.

A line under the card says where the action runs, such as "Runs in the project sandbox · no network"
or "Runs as you, with your full access".

## Actions only you can allow

Some actions never run without you, whatever the mode:

- commands outside the sandbox (for example `git push` over SSH, which needs your keys);
- on a whole computer, reading private places such as SSH keys and sign-in folders;
- commands on a computer that has no sandbox.

These cards say **only you can allow it** and have no **Approve all from now on**. Auto-review never
approves them.

## sudo

When an approved command on a whole computer runs `sudo`, a password field appears on the command,
with **Send** and **Decline**. The password goes to the computer sealed: the hub and the model never
see it, and it is asked again every time.

## What runs where

| Place          | Commands run                                                            |
| -------------- | ----------------------------------------------------------------------- |
| Cloud          | In a throwaway sandbox on the hub, when the hub's owner turned it on    |
| Project        | In the computer's sandbox: only the project is writable, no network     |
| Whole computer | Reading commands in the sandbox; anything else as you, after approval   |

A command in a project gets the network only when it asks for it, which you see on its card. See
[Computers and projects](computers-and-projects.md#the-sandbox) for the sandbox on each system.
