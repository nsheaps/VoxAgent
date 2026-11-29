# VoxAgent Terms of Use

> **DRAFT: not legal advice, not reviewed by a lawyer, not in effect.**
> This document is a working draft written by the project from its own specifications. Nobody should rely on it as a legal document, and nobody is bound by it. Items in square brackets are placeholders for facts the project owner has not yet supplied ([Q-63](../decisions/questions/Q-63-legal-entity-and-policy-review.md)).

Version: 0.1, last updated: 2026-11-29

These terms are between you and [LEGAL ENTITY] ("the project", "we") and cover the services the project operates. They do not change the licence of the software, and they do not make the project responsible for how others run it. The requirements for this document are in the [legal documents spec](../specs/legal-documents.md) (`VA-PRIV-09` to `VA-PRIV-12`). How the project handles data is in the [Privacy Policy](privacy-policy.md).

## 1. What these terms cover, and what they do not

| Covered by these terms                                                                                                                                                                                                   | Not covered by these terms                                                                                             |
| :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :--------------------------------------------------------------------------------------------------------------------- |
| Services the project operates: the documentation site; the VoxAgent analytics intake, once one exists ([Q-60](../decisions/questions/Q-60-analytics-intake-service.md)); any hosted endpoint it adds later (none exists) | The VoxAgent software and its source code (section 2)                                                                  |
| Your use of those services, and what the project expects of operators who use them                                                                                                                                       | A VoxAgent deployment run by anyone else. The operator, not the project, runs it and answers for it (section 4)        |
|                                                                                                                                                                                                                          | Meeting platforms, speech providers, agent harnesses and their model providers, which have their own terms (section 6) |

Where a section below says it applies only once a service exists, nothing in it applies today.

## 2. The software is licensed under GPL-3.0

VoxAgent's source code is free software under the GNU General Public License, version 3 ([LICENSE](../../LICENSE); [Q-04](../decisions/questions/Q-04-product-name-and-licence.md)). That licence, not these terms, governs your right to use, study, change and share the code. Nothing here adds a restriction to those rights or takes one away. If these terms and the GPL conflict about the software, the GPL wins.

Section 8 states the licence's own warranty disclaimer and liability limit by reference; it does not replace them.

## 3. Services the project operates

### 3.1 Documentation site

The documentation site is provided for information. It may be wrong or out of date, particularly while specifications are drafts. Nothing on it is legal, security or compliance advice.

### 3.2 Analytics intake (applies once it exists)

If a build is compiled with the project's intake URL, and analytics is on, the software sends the events described in the Privacy Policy to the intake. You may turn that off (Privacy Policy section 4). The intake accepts only the documented batch format; you must not send it data that is not produced by VoxAgent, fake or replayed events, or personal data. The project may reject, throttle or delete traffic that breaks this, and may change or stop the intake at any time.

### 3.3 Hosted endpoints (applies if the project adds any)

If the project later offers a hosted endpoint, it will publish additional terms for it before it is available, and this section will point to them. [HOSTED SERVICE SCOPE: pending [Q-63](../decisions/questions/Q-63-legal-entity-and-policy-review.md)]

## 4. Operators are responsible for their deployments

If you run a VoxAgent deployment, you are the operator. The software lets an agent join meetings, listen, speak, and (v1) record. You, not the project, decide when and where it does, and you are responsible for:

- **Consent and recording laws.** Whether participants must be told of, or must agree to, listening, transcription or recording in the jurisdictions of your meetings. The agent's recording announcement and indicator (v1) are tools to help; they are not a promise that they satisfy any law.
- **AI-disclosure rules and platform rules.** By default the agent says it is an AI and carries " (AI)" in its name. You can turn that off. **If you do, you accept the legal and platform-terms risk of doing so**, you are responsible for any duty to tell participants that an AI is present, and the software logs the change and each session without disclosure for you ([decision 0017](../decisions/0017-configurable-ai-disclosure.md)). Turning it off is not permission to deny being an AI when asked, and VoxAgent will not hide or work around labels a meeting platform applies itself.
- **Your users and participants.** Your own privacy notice (a [template](operator-privacy-notice-template.md) is provided), lawful grounds for processing, retention, access and deletion requests.
- **Security of your deployment**, including keys, API tokens, the data directory and backups.
- **The providers and harness you choose**, including the harness's own model provider, which VoxAgent cannot see or control.
- **Accounts you give the agent** on a meeting platform, and what that platform does with them.

The project does not monitor deployments and does not receive meeting content.

## 5. Acceptable use

You must not use VoxAgent, or the services in section 3, to:

- **Impersonate** a person or misrepresent what the agent is: for example, present an agent as a human, use another person's name, voice or account without their permission, or instruct it to say it is not an AI when asked.
- **Record or transcribe covertly:** record, transcribe or capture a meeting when the law or the meeting's rules require notice or consent and you have not given or obtained it, or work around the recording announcement or a platform's own indicators.
- **Break the law or others' rights**, including harassing, defrauding or surveilling people, or capturing material you have no right to.
- **Break a platform's rules** in a way that harms others (for example, circumvent a platform's sign-in or admission controls or its rate limits).
- **Attack the project's services**, probe them for weaknesses without permission, or overload them.

The project may suspend or block access to its own services for breach. It cannot stop you running your own copy of GPL software, and these terms do not try to.

## 6. Platform terms and account risk

Meeting platforms and messaging services have their own terms, and some restrict or prohibit automated or AI participants. The project has read some of them for [Q-62](../decisions/questions/Q-62-messaging-platform-terms.md) and found that terms for WhatsApp and Telegram may not allow an AI agent at all, and found no published Slack policy either way (unverified either way). Those readings are facts the project noted, not legal advice, and may be out of date. You, the operator, are responsible for reading and following the terms of every platform you use, for the accounts you use, and for any consequence, including a platform restricting or closing an account. The project ships no credentials for any platform. The default the project proceeds with (not yet confirmed by the owner, Q-62) is that adapters for platforms with such restrictions refuse to start until the operator acknowledges the platform's section of the platform terms guide (planned: `VA-DOCS-09`, [docs and onboarding spec](../specs/docs-and-onboarding.md)).

## 7. Third-party services

VoxAgent can connect to services you choose (meeting platforms, speech providers, an agent harness and its model provider). They are not the project's services, and the project is not responsible for them, for what they do with your data, or for their availability. The agent harness's own model provider is outside VoxAgent's control; see the Privacy Policy section 9.

## 8. No warranty; limit of liability

- **Software.** The GPL says: there is no warranty for the program, to the extent permitted by applicable law, and the program is provided "as is" without warranty of any kind; and no copyright holder is liable for damages arising from its use, unless required by law or agreed in writing (GPL-3.0 sections 15 and 16, see [LICENSE](../../LICENSE)). The project relies on those sections for the software.
- **Services.** The project's services (section 3) are provided "as is" and "as available", without a warranty of any kind, to the extent permitted by [JURISDICTION] law. The project does not promise they will be available, accurate or uninterrupted.
- **Liability.** To the extent permitted by [JURISDICTION] law, [LEGAL ENTITY] is not liable for indirect, incidental or consequential loss, or for loss of data, profit or goodwill, arising from your use of its services. [LIABILITY CAP: to be set after legal review] Nothing in these terms limits liability that cannot lawfully be limited.
- Nothing in these terms is legal advice, and nobody at the project is giving you any.

## 9. Changes and ending

The project may change these terms and the services. Each version has a number and a date; the changelog below lists changes, and each change is its own pull request in the [public repository](https://github.com/nsheaps/VoxAgent). A change that makes the terms stricter for the services you use is announced in the release notes before it applies. You can stop using the services at any time; sections 2, 4, 5, 8 and 10 continue to matter after that.

## 10. Governing law and disputes

These terms are governed by the law of [JURISDICTION]. Courts of [JURISDICTION] have [EXCLUSIVE / NON-EXCLUSIVE] jurisdiction over disputes about them. [DISPUTE RESOLUTION: to be set with the legal entity] This does not take away rights you have under mandatory law where you live.

## 11. Contact

[LEGAL ENTITY], [POSTAL ADDRESS], [CONTACT EMAIL].

## Changelog

| Version | Date       | Change                                                                         |
| :------ | :--------- | :----------------------------------------------------------------------------- |
| 0.1     | 2026-11-29 | First draft. Not in effect; placeholders for entity, contact and jurisdiction. |
