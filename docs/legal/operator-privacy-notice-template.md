# Operator privacy notice template

> **DRAFT: not legal advice, not reviewed by a lawyer, not in effect.**
> This is a template for people who run their own VoxAgent deployment. It is not the VoxAgent project's policy and not a legal document. Replace every bracketed placeholder, delete what does not apply, and have your own lawyer review the result. The VoxAgent project does not decide, and takes no responsibility for, what your notice must say in your jurisdiction.

Version: 0.1, last updated: 2026-11-29

How to use it: copy this file, fill in each section from your actual configuration (the in-app privacy page and data-flow view show most of it), and publish it where the people affected can read it. The [VoxAgent Privacy Policy](privacy-policy.md) covers only the project's own services; it does not cover your deployment. The [Terms of Use](terms-of-use.md) say what the project expects of operators.

## 1. Who we are

[OPERATOR NAME] runs a VoxAgent deployment at [DEPLOYMENT NAME OR URL]. Contact: [OPERATOR CONTACT EMAIL], [OPERATOR POSTAL ADDRESS].

## 2. What the deployment handles

List what you have enabled. VoxAgent can handle, depending on configuration: meeting audio, transcripts, chat, boards and captures, recordings (v1), agent memory and notes, and logs.

| Kind                     | Enabled? | Why we handle it | Where it is stored | How long we keep it |
| :----------------------- | :------- | :--------------- | :----------------- | :------------------ |
| Audio (live, not stored) | [yes/no] | [PURPOSE]        | [LOCATION]         | [RETENTION]         |
| Transcripts and chat     | [yes/no] | [PURPOSE]        | [LOCATION]         | [RETENTION]         |
| Recordings and captures  | [yes/no] | [PURPOSE]        | [LOCATION]         | [RETENTION]         |
| Boards, memory, notes    | [yes/no] | [PURPOSE]        | [LOCATION]         | [RETENTION]         |
| Logs                     | [yes/no] | [PURPOSE]        | [LOCATION]         | [RETENTION]         |

VoxAgent's retention settings (v1) and defaults are in the [spec](../specs/analytics-metrics-privacy.md) (`VA-PRIV-05`); state the values you configured, not the defaults.

## 3. The AI agent and what we tell participants

- Our agent is named [AGENT NAME] and is powered by [HARNESS AND MODEL PROVIDER].
- AI disclosure on joining is [ON / OFF] at deployment level; exceptions: [AGENT OR SESSION OVERRIDES].
- Recording announcements: [DESCRIBE]. Recordings are made only after the agent announces it by voice and in chat (v1).
- If you turned the disclosure off, say here why, and record who is responsible for the legal and platform-terms risk: [RESPONSIBLE PERSON].

## 4. Who receives data

From the in-app data-flow view, list every party that receives data and what they receive.

| Party                                           | Receives                             | Their policy |
| :---------------------------------------------- | :----------------------------------- | :----------- |
| Meeting platform(s): [NAMES]                    | The agent's participation            | [LINK]       |
| Speech-to-text provider: [NAME OR "local"]      | Meeting audio                        | [LINK]       |
| Text-to-speech provider: [NAME OR "local"]      | Agent text                           | [LINK]       |
| Agent harness's model provider: [NAME]          | Transcript text and tool data        | [LINK]       |
| Analytics intake: [VoxAgent's / our own / none] | Usage analytics (no meeting content) | [LINK]       |

The harness's model provider is outside VoxAgent's control; you must find out and state what it does with the data.

## 5. Analytics

State whether software usage analytics is on, where it goes and how someone can ask for deletion. The VoxAgent project's description of what the software sends is in its [Privacy Policy](privacy-policy.md). Analytics never contains transcripts, audio or secrets, but it is your deployment's configuration: [DESCRIBE YOUR SETTING, `analytics.intakeUrl` AND `DO_NOT_TRACK`/ZERO-EGRESS USE].

## 6. Legal basis and obligations

[Set out the legal basis or bases you rely on for each kind of data, and the consent, recording-notice and AI-disclosure rules that apply in the jurisdictions of your meetings. The VoxAgent project cannot tell you these. Cite the primary sources you relied on.]

## 7. People's rights and how to exercise them

[Explain how a participant or user asks you for access, correction or deletion. VoxAgent can delete a meeting's transcripts, recordings and boards on request (`VA-PRIV-04`); data already sent to remote providers and data in existing backups are outside that deletion.]

## 8. Changes

[Version, date and changelog for this notice.]
