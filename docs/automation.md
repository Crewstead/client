# Automation

## Scheduled tasks

A scheduled task sends a prompt to a chat at set times, as your message, and the model answers it:
"every weekday at 8:00, summarise the news on …", "on the 1st, check the dependencies for updates".

Create one in a chat: the calendar icon in the chat header opens **Scheduled tasks**, and **Schedule
a task** opens the form. Or just ask the model ("remind me every Monday at 9 to …").

- **Name** and **Prompt**.
- **Repeat**: **Once**, **Every day**, **Every weekday**, **Weekly**, **Monthly** or **Every few
  hours**, then the date, days or time.
- Times are in your browser's time zone, shown under the form.

A run posts in its chat only when it has something to say; a run with nothing to report leaves the
chat as it was. If the chat is busy, the run waits up to an hour. If the hub was down at that time, a
missed task runs once when it is back.

**Scheduled** in the sidebar lists all tasks. Each has **Run now**, **Edit**, **Delete**, and **Runs**:
the history, with each run **Posted in the chat**, **Not posted**, **Failed** or **Stopped**.

## Workflows

A workflow is a chain of steps the hub sends into a chat one by one. It checks each step's result
before sending the next, and sends a failed step again.

**Settings → Workflows → New workflow** opens the editor: a canvas of steps joined by arrows.

- **Step** adds a step. Its **Instruction** says what to do; `{{input}}` is the workflow's input and
  `{{Step 1.items}}` a result of an earlier step.
- **Outcomes** name how a step can end, and arrows choose the next step by outcome (**When**). An
  arrow can loop back, at most a set number of times (**At most**).
- **Ask me** adds a step that waits for you, with a **Question** and **Buttons** to answer it.
- Per step: **Fresh context**, a different **Model**, how many **Results**, **Banned words**, **Must
  write a file** and **Retries**.
- **Variables** keep values across steps, as `{{$name}}`.

**Import** and **Export** move workflows between hubs.

To run one, open **Run a workflow** in a chat's header, pick it, fill in **Workflow input** and press
**Start**. A bar over the message box shows the steps done, with **Continue** and **Stop the
workflow**.

## Plans

A plan is a structured record of a piece of work, kept in the project's folder: goals, requirements,
decisions, design, screens, tasks, risks and findings. Ask a project chat to plan something, and the
model writes the plan, then has another model review it.

The **Plans** view in the side panel lists the project's plans. A plan's page shows how many tasks are
done, criteria pass, questions are open and findings came up. Filters (**Decisions**, **Work**,
**UI**, **Risks**, **Findings**) narrow it down.

Every item takes a **Comment**, with pictures. **Revise with N comments** sends your comments to the
model; **Approve** marks the plan ready. **Run in this chat** hands it to a chat to carry out.

## Walkthroughs

A walkthrough explains something step by step: code builds up with notes and diagrams beside it. Ask
a chat to walk you through a change or a part of the code.

It shows in the chat as a **Walkthrough** card with **Open**. **Walkthroughs** in the sidebar lists
all of them. In the viewer, **Next** and **Back** move through the steps, and **Ask about this step**
asks the chat about the one you are on.
