# Privacy and analytics

- One setting disables all product analytics; default ON for non-enterprise, OFF for enterprise. With it off, or with every provider self-hosted/local, the app sends no data off the machine.
- Users can see their own usage analytics in-app. Prometheus `/metrics` is separate, local, and never pushed anywhere by default.
- Never put transcripts, audio, or secrets in analytics events. Document every event in the spec.
