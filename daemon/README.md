# Computer service

The computer service connects a computer to a Crewstead hub. Chats can then work in the projects its
owner added here: read and edit files, run commands and use a browser. It connects outward to the hub,
so the computer needs no open port.

```
pnpm machine connect <hub address>   # once: asks for the token from the hub, then installs the
                                     # crewstead command and a background service
crewstead status                     # hub, service, projects, allowed folders
crewstead allow ~/Projects           # let the hub add projects inside this folder
crewstead add <folder> [name]        # add a project here
crewstead remove <name>
crewstead computer on | off          # whole-computer chats (they act as you; changes ask first)
crewstead logs | restart | uninstall
crewstead run                        # run in a terminal instead of the background
crewstead help                       # every command
```

## Sandbox

In project chats, commands run in a sandbox: bubblewrap on Linux (`src/sandbox-linux.ts`,
`src/tools/command.ts`), and `crewstead-sandbox.exe` on Windows (`../sandbox-windows`), which writes
only inside the project. Where no sandbox can run, the owner approves each command.

Whole-computer chats (`src/tools/computer.ts`) run approved commands as the owner, starting in the
home folder. Private places such as keys and sign-ins are opened only with the owner's approval.
The browser tools drive a headless Chromium with a fresh profile per chat.
