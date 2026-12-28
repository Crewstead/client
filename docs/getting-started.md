# Getting started

You need the address of a Crewstead hub and an account on it. If you run the hub yourself, see
[Running a hub](running-a-hub.md); if someone else runs it, they create your account and give you a
one-time password.

## Install the app

Download the file for your system from the
[Releases](https://github.com/Crewstead/client/releases/latest) page:

| System  | File                                                        |
| ------- | ----------------------------------------------------------- |
| Linux   | `Crewstead-<version>-linux-x86_64.AppImage`                 |
| Windows | `Crewstead-<version>-win-x64.exe` (no administrator needed) |
| macOS   | `Crewstead-<version>-mac-arm64.dmg`, or `…-mac-x64.dmg`     |

The `-portable` files for Linux and Windows install nothing. Everything, sign-ins included, stays in a
`Crewstead Data` folder beside the file; a portable app does not start with the computer and does not
update itself.

The apps are not signed yet. On Windows choose **More info → Run anyway**; on macOS right-click the app
and choose **Open**.

You can also use the hub in any browser without the app. Chats then can't work on the computer you
are using, only in the cloud or on computers that run the app.

## First start

1. The app asks **Which hub do you use?** Type the hub's address in **Hub address** and press
   **Continue**.
2. The hub's sign-in page opens. Sign in. With a one-time password, the hub asks you to choose your
   own.
3. The app asks **Let chats use this computer?** **Allow** connects this computer to your account, so
   chats can work in folders you add here. **Not now** skips it; you can allow it later from the tray.

Closing the window keeps the app running in the tray. The tray menu has:

- **Open Crewstead**
- the computer's state, such as **This computer: connected**
- **Let chats use this computer…**, while it is not connected
- **Chats may use the whole computer**, a switch (see
  [Computers and projects](computers-and-projects.md#whole-computer))
- **Isolate commands in a sandbox…**, on Windows only
- **Start with the computer**, a switch, off at first
- **Use another hub…**
- **Check for updates…**, which becomes **Restart to update to …** once an update is downloaded
- **Quit Crewstead**

## Turn on a model

Chats need at least one model. Open **Settings → Models → Connect provider**, pick a provider, enter
its API key or sign in, and turn on the models you want. [Models](models.md) explains every kind of
connection.

## Add a project

In the app, open **Settings → Projects → Add project** and pick a folder. The project appears under
this computer, and new chats can work in it.

## Your first chat

Press **New chat** in the sidebar. Under the message box:

- **Where:** picks the place: **Cloud**, or a project such as `my-pc / website`.
- The model button picks the model and, for models that have it, the effort.
- **Approvals:** picks how actions are approved: **Ask first**, **Auto-review** or **Approve all**
  (see [Approvals](approvals.md)).

Type what you need and press Enter. In a project, the model reads files, edits them and runs commands.
It asks you before each change unless you chose otherwise. Edits appear as diffs in the chat.

![A chat in a project](screenshots/chat-edit.png)

## Next

- [Chats](chats.md): editing a message, versions, pins, slash commands and search.
- [The side panel](side-panel.md): what a chat is running and what it changed.
