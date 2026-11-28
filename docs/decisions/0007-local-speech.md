# 0007 — Local speech engines

- Status: proposed
- Type: decision
- Date: 2026-11-28
- Owner review requested: yes (non-blocking)

## Context

From the stack research (docs/research/stack-options.md §5). Spikes S1–S5 in that report should confirm the riskiest assumptions before this is accepted.

## Decision

sherpa-onnx as the single local engine (Parakeet, Whisper, Kokoro, Silero VAD), small OS-native helpers, remote providers behind one interface. Runner-up: whisper.cpp + Piper + Silero as separate programs. Apple's older SFSpeechRecognizer may use the network, so prefer SpeechAnalyzer (macOS 26+) for zero egress.

## Consequences

Licence checks outstanding: Parakeet v3 (sources disagree), Silero, Moonshine weights. Model downloads need an opt-in decision (Q-20).
