# Meeting join and platforms

How an agent gets into a call, stays there and leaves. IDs `VA-JOIN-*` from the [feature matrix](../feature-matrix.md#join-meeting-join-and-platforms).

Both reference products join as an ordinary participant through the platform's web client, so hosts admit the agent like any guest, with no meeting-bot vendor and no host-side plugin ([Vibeconferencing §2.1][vc-join], [Vexa §2][vx-join]). VoxAgent keeps that model. Which mechanism joins each platform is a spec and architecture question, not decided here.

Terms used below:

- **Agent**: one configured AI participant (a name, a voice, a harness, permissions).
- **Session**: one agent in one meeting, from "join requested" to "left".
- **Operator**: the person who runs VoxAgent and owns the agent.

## MVP

### VA-JOIN-01 Join a Google Meet

- **What:** Given a Meet URL or meeting code, the agent joins as a participant, waits for the host to admit it, and is then in the call.
- **Why:** Meet is the most mature platform in both reference products ([VC §2.5][vc-plat], [VX §2][vx-join]); it is the first platform users will try.
- **User story:** As an operator, I paste a Meet link (or my agent receives one) and the agent appears in the call under its own name.
- **Acceptance sketch:** From a running VoxAgent, a valid Meet link puts the agent in the host's admission queue; after admission the session state is `active` and the agent can hear and speak. An invalid link fails with a typed reason (VA-JOIN-15).
- **Edge cases:** The host never admits the agent (lobby timeout, VA-JOIN-16). Meet shows extra prompts before admission (Vibeconferencing records an "Admit" button hidden behind a "review potential risks" menu, [VC §2.1][vc-join]). Captions switched off by Meet pop-ups ([VC §3][vc-gaps]). The meeting requires a signed-in account (VA-JOIN-18).
- **Privacy:** Joining makes the agent a participant that can hear everything said. The AI disclosure (VA-PRIV-01) runs on admission.

### VA-JOIN-15 Visible join lifecycle with typed failure reasons

- **What:** Every session shows a state such as `requested`, `joining`, `waiting for admission`, `active`, `leaving`, `left` or `failed`, and every failure names its reason (for example: host denied, lobby timed out, link invalid, platform changed its page, account signed out).
- **Why:** Vexa records a lifecycle with typed reasons and an honest-failure policy ([VX §2][vx-join], [VX §12][vx-arch]); Vibeconferencing only shows an avatar "not joined" state. Users must know why an agent is absent.
- **User story:** As an operator, when my agent is not in the call, I can see in the UI (and the agent can see through its tools) what it is waiting for or why it failed.
- **Acceptance sketch:** Each state change is visible in the UI, available to the agent and to the API within a second, and kept in the session history. Each failure has one reason from a documented list; "unknown" is allowed but counted (VA-OBS-06).
- **Edge cases:** Network loss mid-call (rejoin or fail with a reason). The service restarts during a session (session ends with a reason, not silently). Being removed by the host.
- **Privacy:** Reasons and states contain no transcript text.

### VA-JOIN-16 Auto-leave when alone and lobby timeout

- **What:** The agent leaves when it has been the only participant for a configurable time, and gives up waiting in a lobby after a configurable time.
- **Why:** Both products do this (Vibeconferencing 10 s alone; Vexa 900 s lobby, 600 s alone without speech) ([VC §2.1][vc-join], [VX §2][vx-join]). Agents idling in empty calls waste resources and look broken.
- **User story:** As an operator, I do not find my agent sitting alone in a call that ended an hour ago.
- **Acceptance sketch:** Both timers are settings with documented defaults; leaving for either reason ends the session with that reason. The defaults are chosen in the spec.
- **Edge cases:** The agent joins first and is alone from the start (Vexa records that its alone timer does not fire in that case on some platforms, [VX §2][vx-join]). Other agents are the only other participants (counts as alone? decided in the spec).
- **Privacy:** None beyond VA-JOIN-01.

### VA-JOIN-17 Leave on request

- **What:** The agent leaves when someone in the call asks it to (for example "we're done"), when the agent decides to, or when the operator clicks leave.
- **Why:** Basic control; Vibeconferencing supports all three ([VC §2.1][vc-join]).
- **User story:** As a participant, I can tell the agent to leave and it does.
- **Acceptance sketch:** Leave from the UI, the API and the agent's tool each end the session within a few seconds with reason `left by request` and who asked.
- **Edge cases:** A participant who is not the operator asks the agent to leave (allowed by default; the permission model, VA-AGENT-15, may restrict who can). The agent is mid-sentence.
- **Privacy:** None.

### VA-JOIN-18 Per-agent identity

- **What:** Each agent joins under its own display name, either as a guest or signed in to a platform account that belongs to that agent.
- **Why:** Hosts need to recognise each agent; some meetings refuse guests. Vibeconferencing gives each bot its own profile and optional Google account ([VC §2.1][vc-join], [VC §2.9][vc-multi]); Vexa sets a bot name ([VX §2][vx-join]).
- **User story:** As an operator with two agents, each shows up with its own name and, where needed, its own account.
- **Acceptance sketch:** Name and account are per-agent settings; two agents in one call never share an account session.
- **Edge cases:** The account is signed out or challenged by the platform (fails with a reason, VA-JOIN-15). Platform terms on automated accounts ([VC §2.5][vc-plat], VA-DOCS-09).
- **Privacy:** Platform account credentials are secrets: never shown to the agent (VA-AGENT-18) and stored only on the operator's deployment.

## v1

### VA-JOIN-02 Zoom join

- **What:** Join a Zoom meeting by URL, with passcode, through the waiting room.
- **Why:** Parity; Vibeconferencing has it as experimental and Vexa ships it for the web client only, with some accounts refused ([VC §1][vc-sum], [VX §2][vx-join]).
- **User story:** As an operator, I can send my agent into a Zoom call as easily as into a Meet.
- **Acceptance sketch:** Same as VA-JOIN-01, plus passcode handling and the waiting room. Zoom-specific refusals produce a named reason.
- **Edge cases:** Meetings that only allow signed-in or same-organisation users. Captions unavailable (VA-VOICE-02 must cover hearing).
- **Privacy:** As VA-JOIN-01.

### VA-JOIN-03 Microsoft Teams join

- **What:** Join a Teams meeting by URL, with passcode, through the lobby, including government and DoD hosts.
- **Why:** Parity with both; Vexa supports passcodes and gov/DoD hosts ([VX §1][vx-sum]).
- **User story:** As an operator in an organisation that uses Teams, my agent can join our meetings.
- **Acceptance sketch:** Same as VA-JOIN-02 for Teams.
- **Edge cases:** Organisation policies that block anonymous joins. Lobby admission by an organiser only.
- **Privacy:** As VA-JOIN-01.

### VA-JOIN-04 Jitsi Meet join

- **What:** Join a Jitsi Meet room, including on a self-hosted Jitsi server.
- **Why:** Jitsi can be self-hosted, so it is the one platform where a whole call (meeting, agent, STT, TTS) can run with no third party. Vexa has it in beta ([VX §1][vx-sum]).
- **User story:** As a privacy-conscious team that runs its own Jitsi, we can bring an agent into calls without any outside service.
- **Acceptance sketch:** Same as VA-JOIN-01 against a public and a self-hosted Jitsi server.
- **Edge cases:** Room passwords. Self-signed certificates on private servers.
- **Privacy:** With local STT and TTS and analytics off, no data leaves the operator's network (VA-DEPLOY-15).

### VA-JOIN-11 Create a new meeting and join it

- **What:** "Call now": VoxAgent creates a new meeting on a platform, joins it, and gives the operator the link to share.
- **Why:** Parity: Vibeconferencing's "Call [bot] now" button ([VC §2.1][vc-join]). Theirs depends on signing in to their hosted backend; ours uses only the agent's own platform account (VA-DEPLOY-16).
- **User story:** As an operator, I click "call now" and get a link to a call the agent is already in.
- **Acceptance sketch:** Works for at least Meet with a signed-in agent account; no VoxAgent-run service is contacted.
- **Edge cases:** Agent account without permission to create meetings.
- **Privacy:** The meeting belongs to the agent's account.

### VA-JOIN-12 Find the meeting link from the active browser tab

- **What:** When the operator asks the agent to join "this call" without a link, VoxAgent looks for a meeting URL in the operator's open browser tabs.
- **Why:** Parity: `/join-call` with no argument finds the Meet tab in Chrome, Brave or Safari ([VC §2.1][vc-join]).
- **User story:** As an operator already in a call, I type "join my call" in my agent and it joins.
- **Acceptance sketch:** Native desktop only. If exactly one meeting tab is found, join it; if several, ask which; if none, ask for a link.
- **Edge cases:** Unsupported browsers. Operator not on the same machine as the service (remote backend).
- **Privacy:** Reads tab URLs only, only on request, and only meeting URLs are used. Needs the operator's permission on the OS.

### VA-JOIN-13 Scheduled joins and calendar feeds

- **What:** Schedule an agent to join at a time, or subscribe an agent to a calendar feed (ICS) so it joins events automatically; or invite the agent's account to an event.
- **Why:** Parity: Vibeconferencing joins from invites on its cloud box; Vexa polls up to ten ICS feeds ([VC §2.1][vc-join], [VX §1][vx-sum]). ICS needs no OAuth and no hosted service.
- **User story:** As an operator, my agent joins my recurring stand-up without me sending it a link each day.
- **Acceptance sketch:** The UI lists upcoming scheduled joins; each produces a normal session at the configured lead time; feed errors are shown.
- **Edge cases:** Overlapping events. Cancelled or moved events. Events without a meeting link. The service is off at the scheduled time.
- **Privacy:** Secret ICS URLs are secrets. Calendar contents beyond time, title and link are not stored.

### VA-JOIN-19 Concurrency cap and duplicate guard

- **What:** An operator-set limit on concurrent sessions, and a guard against the same agent joining the same meeting twice.
- **Why:** Vexa enforces one bot per meeting and a per-user cap ([VX §1][vx-sum]). VoxAgent allows several different agents in one call (VA-PART-16) but not duplicates of one agent.
- **User story:** As an operator, a calendar feed and a manual join for the same meeting do not produce two copies of my agent.
- **Acceptance sketch:** A second join of the same agent to the same meeting returns the existing session. Exceeding the cap fails with a named reason.
- **Edge cases:** Same meeting reached through different URLs.
- **Privacy:** None.

### VA-JOIN-20 Platform adapters updatable without a full release

- **What:** When a meeting platform changes its web page, the fix for VoxAgent's platform adapter can reach users without waiting for the next full release.
- **Why:** Browser automation of consumer meeting clients is brittle; Vibeconferencing plans "selector packs" for this (#947) ([VC §3][vc-gaps]).
- **User story:** As an operator, when Meet changes its page, my agent starts working again within a day, not a release cycle.
- **Acceptance sketch:** Adapter updates are versioned, signed and visible in the UI; the operator can pin a version or turn automatic updates off; zero-egress deployments update only by manual import.
- **Edge cases:** A bad update (rollback). Air-gapped installs.
- **Privacy:** Fetching updates is network egress; it is listed on the privacy page (VA-DOCS-08) and off when the deployment is set to zero egress.

## Later

| ID         | Feature                                                      | Note                                                                                  |
| :--------- | :----------------------------------------------------------- | :------------------------------------------------------------------------------------ |
| VA-JOIN-05 | Slack huddle join                                            | Workspace-signed bot; Vibeconferencing status unclear ([VC §1][vc-sum]).              |
| VA-JOIN-06 | WhatsApp call-link join                                      | Beta upstream; account-risk question open (#842) ([VC §2.5][vc-plat]).                |
| VA-JOIN-07 | Answer inbound Telegram and WhatsApp calls from an allowlist | 1:1 calls to an agent; allowlist set only by the user (VA-PRIV-07) ([VC §1][vc-sum]). |
| VA-JOIN-08 | Phone number with allowlist and keypad passcode              | Needs a paid telephony provider ([VC §1][vc-sum]).                                    |
| VA-JOIN-09 | Discord voice                                                | Planned by both products, shipped by neither ([VC §1][vc-sum], [VX §1][vx-sum]).      |
| VA-JOIN-10 | FaceTime links                                               | Spike only upstream ([VC §1][vc-sum]).                                                |
| VA-JOIN-14 | Calendar OAuth (Google, Microsoft)                           | Needs per-deployment OAuth apps; ICS (VA-JOIN-13) first ([VX §1][vx-sum]).            |

[vc-sum]: ../../research/vibe-conferencing-feature-inventory.md#1-summary-table
[vc-join]: ../../research/vibe-conferencing-feature-inventory.md#21-how-agents-joinconnect
[vc-plat]: ../../research/vibe-conferencing-feature-inventory.md#25-meeting-platforms
[vc-multi]: ../../research/vibe-conferencing-feature-inventory.md#29-multi-agent--multi-human-rooms
[vc-gaps]: ../../research/vibe-conferencing-feature-inventory.md#3-ux-observations-strengths-gaps
[vx-sum]: ../../research/vexa-feature-inventory.md#1-summary-table
[vx-join]: ../../research/vexa-feature-inventory.md#2-meeting-platforms-and-bot-join-mechanics
[vx-arch]: ../../research/vexa-feature-inventory.md#12-architecture-notes-worth-learning-from
