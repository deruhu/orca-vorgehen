# Start with one sentence

[Deutsch](EINSTIEG.md) · [Engineering principles](GRUNDSAETZE.md)

Unpack the complete release outside the project. Give an authorized local Orca session this file and ask it to set up the software development workflow for your agent, with a preview first. After approval, open a new session and say

> Follow our standard software development process.

> Arbeite nach unserem üblichen Vorgehen für die Softwareentwicklung.

Add a goal if you want to. Either sentence resumes existing work or starts a read-only conversation. It does not authorize project changes or extra sessions.

## Instructions for the session

1. Check the package origin, local environment and permission to use this user's skill location. Use the selected agent. Never search personal profiles. If access is unclear, explain the options and stop before making changes.
2. From the unpacked package directory, preview provisioning with Python 3.8 or newer. Substitute the selected agent for `codex`. List multiple agents only when requested. On Windows, `py -3` also works.

```sh
python3 -I -B -X utf8 werkzeug/einstieg.py --agent codex
```

| Selection | Location under the user's home directory |
|---|---|
| `codex`, `gemini`, `droid`, `qwen-code`, `opencode`, `pi`, `copilot` or no selection | Shared `.agents/skills` |
| `claude`, `cursor`, `grok`, `kiro` | Respectively `.claude/skills`, `.cursor/skills`, `.grok/skills`, `.kiro/skills` |
| `antigravity` | `.gemini/config/skills` |
| `manuell` | Shared package only, for personal instructions |

3. Summarize the German tool output in the user's language. Show the selected locations, the local versioned copy in `~/.orca-vorgehen/.softwareentwicklung/` and the shared `START.md` pointer. Each skill location receives `entwicklung-mit-orca/SKILL.md`. A shared location can affect several agents. Changing the pointer affects all connected agents. Project bindings, personal instructions and plugin permissions stay unchanged.
4. Only after explicit approval of the current preview, repeat the command with `--freigabe HASH` using the exact value shown after `Prüfwert`. Preview again if anything changes. Verify discovery in a new session with an empty folder. Asking to filter outstanding loans should produce a recommendation and leave the folder empty until approval.

## Fallback and upgrades

Skill discovery depends on the agent and its profile. When personal instructions are supported, provision with `manuell` and offer to append this rule with permission.

> When I ask in Orca to “Follow our standard software development process.” or “Arbeite nach unserem üblichen Vorgehen für die Softwareentwicklung.”, read `~/.orca-vorgehen/.softwareentwicklung/START.md` and follow the linked instructions for the open project. Start read-only.

Otherwise, provide the [full skill](skills/entwicklung-mit-orca/SKILL.md) directly. The plugin is optional.

To update, preview the new release with all previously selected agents together. Only unmodified managed skills can be replaced. If a location was omitted, compare its skill with the saved earlier template and obtain permission before moving a verified old copy aside. Keep custom files and links intact. After an interruption inspect the state before clearing any stale `.bereitstellung` lock and repeat the preview. Keep older packages available. A project moves only with separate approval. To disable discovery, remove only the unchanged skill you provisioned or the personal rule you added, accounting for shared locations.
