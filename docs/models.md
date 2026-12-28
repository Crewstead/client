# Models

Chats use the models you turn on in **Settings → Models**. The page lists your **Personal models**,
and, when you belong to organisations, the models they offer.

![The models settings](screenshots/models.png)

## Connect a provider

**Connect provider** opens a list in three groups:

- **Subscriptions**: plans you already pay for, used without an API key: ChatGPT, Claude Code and
  Gemini (Antigravity).
- **API keys**: OpenAI, Anthropic, DeepSeek, OpenRouter, Groq, Mistral, Together AI, DeepInfra,
  Outrun, Google (image models) and Soniox (voice input).
- **By address**: **Custom API**, any OpenAI-compatible API, by its address and key.

For an API key provider you fill in:

- **API key**, with a link to get one;
- **Name**, to tell two connections of one provider apart;
- **Daily spending limit ($)**, 5 at first. The limit resets at 00:00 UTC, and chats stop using the
  connection once it is reached.

**ChatGPT** connects by signing in with your ChatGPT account; **OpenRouter** can do either.

The last step, **Choose … models**, lists the provider's models with their prices per million tokens.
Tick the ones you want and press **Turn on N models**, or **Skip for now**.

## Manage a connection

**Manage** opens a connection's page:

- The model list, filtered **All**, **On** or **Off**, with a switch for each model.
- **Set price** for a model whose price the provider doesn't publish. Prices are per million tokens
  (**Input**, **Cached input**, **Output**) and count toward the daily limit.
- **Today**: what was spent today, and **Daily spending limit ($)**.
- **Requests at once**: how many requests may run at the same time.
- **Connection**: **Sign in again**, **Replace API key**, **Refresh models** (when the provider adds
  models) and **Disconnect**.

## Claude Code and Antigravity

Claude Code and Antigravity are programs on your own computer, signed in with your own Claude or
Google plan. Crewstead runs them as models; you pay nothing extra.

1. Install the program on a computer that runs the Crewstead app, and sign in to it once (for Claude
   Code, run `claude`).
2. In **Settings → Models → Connect provider**, pick **Claude Code** or **Gemini (Antigravity)**.
3. Choose **On a computer**, pick the computer and sign in. For Claude Code the sign-in page opens on
   that computer; for Antigravity you paste the code Google shows.

Crewstead keeps its own sign-in folder for these programs and never touches the sign-in you use in a
terminal. Under **… on <computer>**, **Add account** adds another plan on the same computer, such as
a work account.

Crewstead turns off the program's own file and command tools, its MCP servers, hooks and history.
The program then works only through Crewstead's tools, which follow your approvals. Claude Code
always uses your plan, never API billing.

Limits:

- These models are only yours. Other people on the hub never see them, not even in an organisation.
- They work only while the computer is on and connected.
- Antigravity only answers in the chat. It never names chats, summarises them or reviews actions.

## Local models

Any server that speaks the OpenAI API works: Ollama, LM Studio, llama.cpp, vLLM and others.

- **On the same machine as the hub**: the hub's owner adds the server to `HUB_COMPATIBLE_ENDPOINTS`
  (see [Running a hub](running-a-hub.md#settings)). It then appears in **Connect provider** like any
  other provider.
- **Anywhere on the internet**: use **Custom API** with the server's HTTPS address.

## Voice input

Connect **Soniox** with an API key. A microphone button (**Speak**) then appears in the message box,
with a model picker beside it. Press it, talk, and the words appear in the box as you speak; press it
again to stop, or Escape to drop what you said. Soniox bills per second of listening.

## Effort

Some models can think longer before answering. The model picker shows **Effort** for them: **Auto**
(the provider's default), then the model's own levels from **Off** or **Low** up to **Max**. Each chat
keeps its own effort, and new chats start with the one you picked last.

## Organisation models

An organisation's admins connect providers for it, billed to it. Two switches on the organisation's
page decide how they mix with personal models (see [People and organisations](organisations.md)):

- **Allow personal models**: members may use their own models for the organisation's work.
- **Share models with Personal**: members may use the organisation's models in their Personal chats.
  The organisation pays within its limits and sees only the spending, never those chats.
