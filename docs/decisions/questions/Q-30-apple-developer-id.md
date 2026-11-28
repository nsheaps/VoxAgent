# Q-30: Apple Developer ID for macOS signing

- **Status:** open
- **Needed by:** first macOS release

## Question

Is there an Apple Developer ID for signing and notarising the macOS app (`VA-DEPLOY-04.AC1`)? Unsigned apps cannot register a login service cleanly or keep OS permissions across updates.

## Default we proceed with

CI builds unsigned development builds; signed releases wait for the ID.

## Context and links

- Requirement VA-DEPLOY-04.AC1 in [deployment and service](../../specs/deployment-and-service.md).

Index: [OPEN-QUESTIONS.md](../OPEN-QUESTIONS.md)
