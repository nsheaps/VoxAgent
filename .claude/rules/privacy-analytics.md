# Privacy and analytics

- One setting disables all product analytics; default ON for non-enterprise, OFF for enterprise. Off means no analytics egress.
- Zero egress (analytics off, every provider local): VoxAgent connects only to the meeting platform, plus any providers self-hosted on the operator's own hosts; the harness still reaches its own model provider, outside VoxAgent's control (VA-DEPLOY-15).
- Users can see their own usage analytics in-app. Prometheus `/metrics` is separate, local, and never pushed anywhere by default.
- Never put transcripts, audio, or secrets in analytics events. Document every event in the spec.
