# Q-62: WhatsApp, Telegram and Slack terms for an AI agent

- **Status:** open
- **Needed by:** WhatsApp and Telegram adapters (v1, step 4 of Q-8); Slack adapter (v1, step 3)

## Question

The platform terms read for the [meeting join spec §10](../../specs/meeting-join-and-platforms.md#10-requirements-v1) may not allow an AI agent on WhatsApp or Telegram at all. Should VoxAgent still build these adapters (as v1, per Q-8), and on what conditions?

- **WhatsApp (consumer, call links):** the Terms of Service prohibit "any non-personal use of our Services unless otherwise authorized" and unauthorised automated access; accounts may be disabled.
- **WhatsApp Business Platform (inbound calls):** Meta's terms §4.7 strictly prohibit "AI Providers" (LLMs, generative AI, general-purpose assistants) when that is the primary functionality, as Meta decides.
- **Telegram:** the API terms §1.5 prohibit using data from Telegram to develop or deploy AI or machine learning; §1.4 forbids acting for the user without their knowledge and consent.
- **Slack:** no published Slack policy found says whether an AI agent may operate a user account in the web client (unverified either way).

## Default we proceed with

Specify and build them in v1 in the owner's order, but each WhatsApp and Telegram adapter refuses to start until the operator acknowledges that platform's section of the platform terms page for that agent (`terms_not_acknowledged`). The project ships no WhatsApp, Telegram or Slack credentials; operators bring their own accounts. The terms page states the facts above with links and "not legal advice" ([Q-35](Q-35-legal-review.md)).

## Context and links

- Raised by [meeting join and platforms](../../specs/meeting-join-and-platforms.md) (`VA-JOIN-05`, `VA-JOIN-06`, `VA-JOIN-07`, `VA-JOIN-22`) and [decision 0016](../0016-platform-order-and-attach-modes.md).
- Alternatives: drop WhatsApp and Telegram to `non-goal`; or build only the WhatsApp Business inbound path for business support lines.

Index: [OPEN-QUESTIONS.md](../OPEN-QUESTIONS.md)
