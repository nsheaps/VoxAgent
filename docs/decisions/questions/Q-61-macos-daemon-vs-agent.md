# Q-61: Default macOS service mode, LaunchAgent or LaunchDaemon

- **Status:** open
- **Needed by:** first macOS release (`VA-DEPLOY-04`); daemon mode build (`VA-DEPLOY-19`, v1)

## Question

You prefer a LaunchDaemon ([Q-15](Q-15-login-vs-boot-macos.md)). Should the daemon (start at boot, runs without anyone logged in) become the **default** macOS mode once it works, or stay an opt-in next to the default LaunchAgent (start at login)? And is it right that daemon mode waits for v1 and for spike S6, rather than being in the MVP?

## Default we proceed with

The LaunchAgent at login stays the default and is the only macOS mode in the MVP (app registration or `brew services start voxagent`). Daemon mode is an opt-in v1 mode (`sudo voxagentd service install --mode daemon`, or a settings switch), built after spike S6 shows bot workers run in the system context.

## Context and links

Both modes are specified in [deployment spec §3.4](../../specs/deployment-and-service.md#34-macos-service-modes). The trade-off, with sources in that section:

- **What the daemon gives.** It starts before anyone logs in and keeps sessions running across logout and fast user switching; macOS allows it local network access without asking. It needs no microphone: meeting audio comes from the bot's browser and host mic capture is out of scope ([Q-17](Q-17-laptop-mic-capture.md)).
- **What the daemon cannot do.** Apple's rules say a daemon shows no UI and gets no privacy (TCC) prompts, and it has no access to the data protection keychain. The tray, windows and notifications stay in a per-user app either way, so that part is solved by design.
- **What it costs today.**
  - The default voice on a fresh Mac is the macOS system voice. Apple does not list the speech frameworks as safe for daemons, so until spike S6 proves otherwise a daemon install has no voice until a local model is downloaded or a remote provider is configured.
  - In the MVP, harnesses attach from the operator's own session ([decision 0009](../0009-harness-attachment-modes.md)). With nobody logged in there is no agent to put in a call unless the harness is also started headless.
  - With FileVault on, the Mac waits for a password at startup, so "at boot" starts before login only without FileVault or after an authenticated restart (unverified on a Mac).
  - Installing it needs an administrator, a hidden role account (`_voxagent`) and a group for operators.
  - With nobody logged in, no tray shows that an agent is in a call.
- **Homebrew.** `brew services start voxagent` gives the login mode. `sudo brew services` would run the service as root, which the spec forbids. Homebrew's own docs warn it "trusts the Homebrew prefix owner to run arbitrary code as root". So daemon mode uses VoxAgent's own installer, not `sudo brew services`.

Answering "daemon by default" would move `VA-DEPLOY-19` into the MVP. The fresh-install voice default (`VA-VOICE-08`) and the onboarding flow would then change to match.

Index: [OPEN-QUESTIONS.md](../OPEN-QUESTIONS.md)
