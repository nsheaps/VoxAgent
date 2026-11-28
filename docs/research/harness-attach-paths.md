# Harness attach paths

- Status: research input to the [agent harness spec](../specs/agent-harness-and-tools.md) (not a decision)
- Date: 2026-11-28
- Scope: how each harness named by the owner (Claude Code, OpenCode, Codex, Hermes) is pointed at an MCP server, where a join command can be installed, and what it offers for ACP and approvals. Hermes is Nous Research's Hermes Agent, confirmed by the owner under Q-7.

**How to read this.** Facts come from each harness's official docs, read on 2026-11-28 (links in each row). **(unverified)** marks anything those pages did not state. The ACP column extends [stack research §4](stack-options.md#4-harness-abstraction).

## Summary

| Harness     | MCP config (user scope)                                                                                  | MCP server entry                                                                                            | Join command location                                                                                                                                        | Headless or one-shot run                                                                     | ACP                                                    | Approval controls                                                                                                                  |
| :---------- | :------------------------------------------------------------------------------------------------------- | :---------------------------------------------------------------------------------------------------------- | :----------------------------------------------------------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------- | :----------------------------------------------------- | :--------------------------------------------------------------------------------------------------------------------------------- |
| Claude Code | `~/.claude.json`, written by `claude mcp add --scope user` ([MCP docs][cc-mcp])                          | stdio (`-- <command> [args]`, `--env`) or `--transport http <url>` with `--header` ([MCP docs][cc-mcp])     | `~/.claude/commands/<name>.md`, invoked `/<name>` ([slash commands][cc-cmd])                                                                                 | `claude -p`, with `--mcp-config` and `--output-format stream-json` ([headless][cc-headless]) | Via an adapter ([stack research §4][stack-4])          | Permission modes, `--allowedTools`, `--permission-prompts none` ([headless][cc-headless])                                          |
| OpenCode    | OpenCode config file, `mcp.servers.<name>`; `opencode mcp add --global` ([MCP docs][oc-mcp])             | `type: "local"`, `command` array, `environment`; or `type: "remote"`, `url`, `headers` ([MCP docs][oc-mcp]) | `~/.config/opencode/commands/<name>.md`, invoked `/<name>` ([commands][oc-cmd])                                                                              | `opencode serve` HTTP server ([stack research §4][stack-4])                                  | Native: `opencode acp` ([stack research §4][stack-4])  | Not covered here **(unverified)**                                                                                                  |
| Codex       | `~/.codex/config.toml`, `[mcp_servers.<name>]`; `codex mcp add <name> -- <command>` ([MCP docs][cx-mcp]) | `command`, `args`, `env`; or `url` with `bearer_token_env_var` ([MCP docs][cx-mcp])                         | Skills: `~/.agents/skills/<name>/SKILL.md` or `~/.codex/skills/` (docs disagree); custom prompts are deprecated ([skills][cx-skills], [prompts][cx-prompts]) | `codex app-server` ([stack research §4][stack-4])                                            | Via adapter `codex-acp` ([stack research §4][stack-4]) | Not covered here **(unverified)**                                                                                                  |
| Hermes      | `~/.hermes/config.yaml`, top-level `mcp_servers` ([MCP docs][hm-mcp])                                    | `command`, `args`, `env`, `cwd`; or `url`, `headers`; `enabled`, `tools.include` ([MCP docs][hm-mcp])       | `~/.hermes/skills/<name>/SKILL.md`, invoked `/<name>` ([skills][hm-skills])                                                                                  | `hermes chat -q`, API server, TUI gateway ([security][hm-sec], [programmatic][hm-prog])      | Native: `hermes acp` ([programmatic][hm-prog])         | `approvals.mode` (`smart`, `manual`, `off`), `approvals.timeout`, `command_allowlist`, MCP `trust: untrusted` ([security][hm-sec]) |

## Notes per harness

### Claude Code

- `claude mcp add [options] <name> -- <command> [args...]` adds a stdio server; `--scope user` stores it in `~/.claude.json`; `--env KEY=value` passes environment variables ([MCP docs][cc-mcp]).
- `claude -p` runs one prompt without the terminal UI; `system/init` in `stream-json` output lists the MCP servers and their status, so a script can fail when a server did not load. User-invoked custom commands work in `-p` when the prompt includes `/<name>` ([headless][cc-headless]).
- MCP tools are exposed to the model with the `mcp__<server>__<tool>` naming **(unverified on the pages read)**.

### OpenCode

- Servers live under `mcp.servers.<name>`; the V2 config does not put server names directly under `mcp`. `disabled: true` turns a server off. Secrets can be referenced as `{env:NAME}` ([MCP docs][oc-mcp]).
- The MCP docs page does not name the global config file's path. `opencode mcp add` writes the project config by default and `--global` makes the server available everywhere ([MCP docs][oc-mcp]).
- Custom commands: Markdown files in `~/.config/opencode/commands/` (global) or `.opencode/commands/` (project); the legacy `command/` directory is still read ([commands][oc-cmd]).
- In ACP mode OpenCode ignores audio blocks ([stack research §4][stack-4]).

### Codex

- Project-scoped `.codex/config.toml` applies only to trusted projects ([MCP docs][cx-mcp]).
- Custom prompts (`~/.codex/prompts/<name>.md`, invoked `/prompts:<name>`) are deprecated in favour of skills ([prompts][cx-prompts]). Skills are invoked with `/skills` or `$<name>`; the user-level skills directory is `$HOME/.agents/skills` on one docs page and `~/.codex/skills` on another ([skills][cx-skills]).
- `codex mcp-server` (Codex as an MCP server) was removed ([stack research §4][stack-4]); this does not affect Codex as an MCP client.

### Hermes (Hermes Agent, Nous Research)

- Repository: [NousResearch/hermes-agent](https://github.com/NousResearch/hermes-agent), MIT. Installed by a script into `~/.hermes` on Linux, macOS and WSL2. CLI entry points include `hermes`, `hermes chat`, `hermes setup`, `hermes doctor`, `hermes gateway` and `hermes mcp` ([README][hm-readme]).
- MCP: stdio and HTTP servers (with an SSE fallback). Tools are registered as `mcp_<server>_<tool>`, so VoxAgent's `join_call` reaches the model as `mcp_voxagent_join_call`. `/reload-mcp` reloads the config inside a session. `hermes mcp test <name>` checks a server's connection ([MCP docs][hm-mcp]).
- Skills follow the agentskills.io format and each installed skill is a slash command `/<skill-name>` ([skills][hm-skills]).
- Approvals: unanswered prompts are denied after `approvals.timeout` (default 300 s). Headless contexts (`hermes chat -q`, cron, API) default to `deny` for dangerous commands. A write-capable tool on an MCP server marked `trust: untrusted` prompts for approval; `--yolo` and `approvals.mode: off` skip that prompt ([security][hm-sec]).
- ACP: `hermes acp` is a stdio JSON-RPC ACP server with sessions, streaming, tool-call events, permission requests, fork and cancel. The page read does not document session load or MCP servers passed in `session/new` **(unverified)** ([programmatic][hm-prog]).

[stack-4]: stack-options.md#4-harness-abstraction
[cc-mcp]: https://code.claude.com/docs/en/mcp
[cc-cmd]: https://code.claude.com/docs/en/slash-commands
[cc-headless]: https://code.claude.com/docs/en/headless
[oc-mcp]: https://opencode.ai/docs/mcp-servers/
[oc-cmd]: https://opencode.ai/docs/commands/
[cx-mcp]: https://learn.chatgpt.com/docs/extend/mcp?surface=cli
[cx-prompts]: https://learn.chatgpt.com/docs/custom-prompts
[cx-skills]: https://developers.openai.com/codex/skills
[hm-readme]: https://github.com/NousResearch/hermes-agent
[hm-mcp]: https://hermes-agent.nousresearch.com/docs/user-guide/features/mcp
[hm-skills]: https://hermes-agent.nousresearch.com/docs/user-guide/features/skills
[hm-sec]: https://hermes-agent.nousresearch.com/docs/user-guide/security
[hm-prog]: https://hermes-agent.nousresearch.com/docs/developer-guide/programmatic-integration
