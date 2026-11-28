# Open questions for the owner

Answer by editing this file (move to "Answered" with your answer) or commenting on the linked issue. Agents re-check this file before every message.

## Open

| ID   | Question                                                                                                                                                                                          | Default we proceed with                                                                                        | Needed by      |
| :--- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | :------------------------------------------------------------------------------------------------------------- | :------------- |
| Q-1  | Enable GitHub Pages (Actions source) for nsheaps/VoxAgent so the docs workflow can publish.                                                                                                       | We build the docs site and workflow; publishing stays off until enabled.                                       | docs site PR   |
| Q-2  | Confirm the vibe conferencing source: which URL/product exactly is "vibe conferencing"?                                                                                                           | Researcher picks best match and flags uncertainty in the inventory.                                            | feature docs   |
| Q-3  | Branch protection / rulesets on `main`: may agents merge their own PRs (squash) when CI is green?                                                                                                 | Yes, as instructed ("no human review").                                                                        | first merge    |
| Q-4  | Product name/branding and licence: keep "VoxAgent" and GPL-3.0 (as in the repo LICENSE)?                                                                                                          | Keep both.                                                                                                     | docs site      |
| Q-5  | MVP deployment scope: must the MVP include the native boot service and tray on both macOS and Linux (VA-DEPLOY-04 to 07), or may it ship container and Compose first?                             | MVP includes native service, tray and thin UI on macOS and Linux plus container and Compose; Kubernetes in v1. | specs          |
| Q-6  | Which agent harnesses are in the MVP?                                                                                                                                                             | Claude Code and OpenCode (VA-AGENT-01, 02); Codex and Hermes in v1.                                            | specs          |
| Q-7  | Which "Hermes" harness is meant (product name and link)? Neither research inventory covers it.                                                                                                    | Keep Hermes as a v1 target and research it once identified.                                                    | harness spec   |
| Q-8  | Platform order after Google Meet: Zoom, Teams and Jitsi in v1; Slack, WhatsApp, Telegram, phone and Discord later?                                                                                | As stated.                                                                                                     | specs          |
| Q-9  | AI disclosure on join (VA-PRIV-01): always on, or may the user turn it off?                                                                                                                       | On by default; a user can turn it off per agent with a warning.                                                | privacy spec   |
| Q-10 | Where does default-on analytics go for non-enterprise users: a project-run collector, or nowhere until the user configures one? A project-run collector means data leaves the machine by default. | Events are recorded locally (shown to the user) and sent nowhere until a destination is configured.            | analytics spec |
| Q-11 | What makes a deployment "enterprise" for the analytics default (install-time setting, edition, licence)?                                                                                          | An install-time setting.                                                                                       | analytics spec |

## Answered

_None yet._
