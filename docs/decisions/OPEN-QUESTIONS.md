# Open questions for the owner

Answer by editing this file (move to "Answered" with your answer) or commenting on the linked issue. Agents re-check this file before every message.

## Open

| ID   | Question                                                                                                                  | Default we proceed with                                                  | Needed by       |
| :--- | :------------------------------------------------------------------------------------------------------------------------ | :----------------------------------------------------------------------- | :-------------- |
| Q-1  | Enable GitHub Pages (Actions source) for nsheaps/VoxAgent so the docs workflow can publish.                               | We build the docs site and workflow; publishing stays off until enabled. | docs site PR    |
| Q-2  | Confirm the vibe conferencing source: which URL/product exactly is "vibe conferencing"?                                   | Researcher picks best match and flags uncertainty in the inventory.      | feature docs    |
| Q-3  | Branch protection / rulesets on `main`: may agents merge their own PRs (squash) when CI is green?                         | Yes, as instructed ("no human review").                                  | first merge     |
| Q-4  | Product name/branding and licence: keep "VoxAgent" and GPL-3.0 (as in the repo LICENSE)?                                  | Keep both.                                                               | docs site       |
| Q-5  | Is the automation GitHub App installed on nsheaps/VoxAgent? Rulesets, release tagging and screenshot auto-commit need it. | Skip those until installed.                                              | stack decisions |
| Q-6  | Does VoxAgent ship its own server (service + web UI)?                                                                     | Yes.                                                                     | stack decisions |
| Q-7  | May agents self-merge PRs in nsheaps/ai-mktpl (e.g. #893)?                                                                | No; leave as drafts.                                                     | stack decisions |
| Q-8  | Is starting at login (not boot) acceptable on macOS? Boot needs a system daemon with no mic access.                       | Yes, login on macOS; boot on Linux.                                      | stack decisions |
| Q-9  | Is a small Rust layer acceptable in the desktop shell (Tauri), or TypeScript-only (Electrobun)?                           | Tauri.                                                                   | stack decisions |
| Q-10 | Is capturing from the laptop's own mic in scope for v1?                                                                   | No; meeting audio only.                                                  | stack decisions |
| Q-11 | Which meeting platforms for v1, and build our own bot or integrate Vexa?                                                  | Google Meet via browser bot, own implementation.                         | stack decisions |
| Q-12 | React or Svelte/Solid for the UI?                                                                                         | React.                                                                   | stack decisions |
| Q-13 | Who operates the analytics endpoint that default-on sends to?                                                             | Analytics export stays off until an endpoint is chosen.                  | stack decisions |
| Q-14 | Must model downloads need explicit opt-in, and which hosts are acceptable?                                                | Explicit opt-in; Hugging Face and project release hosts.                 | stack decisions |
| Q-15 | Is Windows out of scope?                                                                                                  | Yes, for now.                                                            | stack decisions |

## Answered

_None yet._
