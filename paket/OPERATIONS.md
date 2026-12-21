# Operating Orca Engineering Workflow

The [English skill](skills/entwicklung-mit-orca/SKILL.md) governs the lead session.
Use [SETUP.md](SETUP.md) for a first run and the [README](README.md) and
[plugin guide](plugin/README.md) for installation and access. Keep commands,
technical keys and required message subjects exact. Summarize results in the
user's preferred language. Keep project documents in the project language.

Manual oversight is the default. Start a handover with **`vorgehen stand --lesen`**.
The lead handles the commands and IDs. Each optional service requires explicit
consent. Leave unspecified options off.

| What the lead needs | Where to start |
| --- | --- |
| Resume without changing anything | [Check the binding and status](#before-running-a-tool) |
| Estimate capacity for an assignment | [Map budgets](#map-the-project-and-budgets) and [check usage](#check-usage-and-select-a-budget) |
| Verify that a change is ready to build | [Check the requirements](#check-the-requirements-before-implementation) |
| Show tasks and decisions | [Refresh the local snapshot](#refresh-the-local-snapshot) |
| Schedule measurements, reminders or hourly checks | [Set up optional oversight](#set-up-optional-oversight) |
| Consult a linked knowledge base | [Check the local link](#use-a-linked-knowledge-base) |
| Review a newer package | [Compare versions](#compare-versions-and-plan-a-change) |

## Before running a tool

Work on the project machine in the **exact local project root**. Use the verified
package outside the project. Replace `PAKET` with its absolute path and other
placeholders with confirmed values. Pass each path or selector as one argument.
Use a trusted CLI search path and a verified Python 3.8 or later. The examples use
`python3 -I -B -X utf8` for isolated imports, no bytecode files and UTF-8 output.
On Windows, `py -3` or `python` may be appropriate. The tools need a directly
executable `orca.exe` there. If only a batch wrapper such as `orca.cmd` is available,
use the manual steps in the skill, including for setup, snapshots and oversight.

Check local command support with `orca --version` and `orca agent-context --json`.
Verify commands, usage and flags before each operation. Consult local help where
needed. Follow skill sections 1, 4 and 7 for the following checks.

```text
orca worktree current --json
orca orchestration run-current --full --json
orca orchestration run-show --id "LAUF" --full --json
orca orchestration task-list --run "LAUF" --json
orca orchestration worker-list --run "LAUF" --json
orca orchestration inbox --terminal "run:LAUF" --json
orca orchestration gate-list --run "LAUF" --json
```

1. Read the rules, handover and permitted sources. For a configured project,
   consult only the private entry matching `kurzname` in `koordination/projekt.json`.
   Check the canonical project path, local host, workspace identity, package path,
   origin and version. Use the verified bound version even if a newer one is installed.
2. Verify `LAUF` from the records. Compare run ID, objective, generation and lead.
   `run-current` describes only this session. An unbound session can inspect a
   documented run. Never infer a run from a directory name, take over leadership
   or create a replacement during a status check. If anything conflicts, report
   verified facts only and reconcile manually.
3. Check tasks and actual dispatches separately. Follow pagination and increase
   inbox limits as needed. Check replies with `orca orchestration inbox --run "LAUF" --full --json`
   and message references. A partial inbox cannot establish whether a question is
   unanswered. Leave incomplete results unknown. Never acknowledge mail or run
   `check` during status inspection.
4. Report the last verified runnable version, location, start and test, the next
   action and obstacle, run and lead, active work and owners, messages, questions,
   decisions, requirements and review status, quotas, reserves and recommendation.
   Say whether you only read data or recorded one local measurement.

Planning writes nothing and skips the usage tool. In read-only status mode use
only `stand --lesen` for usage and skip snapshot generation. Never measure an
unknown project. For a normal status check with a verified binding, take one
measurement, then refresh any approved snapshot and check for updates if selected.

## Map the project and budgets

After approval, keep `.orca-vorgehen/KURZNAME/ort.json` in the user's private
local home directory outside repositories and synchronized project folders.
Use real directories without redirection. [Guided setup](SETUP.md) creates this
file. For manual setup follow skill section 4. The example shows the mapping
fields with fictional values. Replace the placeholders from verified results.
For the interview, put only the fields from `leitung` through `budgets` in `last`.

```json
{
  "kurzname": "karten",
  "pfad": "ABSOLUTE PROJECT DIRECTORY",
  "paketpfad": "ABSOLUTE PACKAGE DIRECTORY",
  "arbeitsbereich": "WORKSPACE IDENTITY",
  "lauf": "RUN",
  "ziel": "Sort cards",
  "generation": 1,
  "leitung": "rot",
  "vertretung": "blau",
  "je_tag": 5,
  "max_vertretung": 10,
  "kurzstopp": 90,
  "reihe": "eins",
  "budgets": {
    "rot": {"anbieter": "a", "quelle": "farbe", "agenten": ["malen"]},
    "blau": {"anbieter": "b", "quelle": "ton", "agenten": ["formen"]}
  }
}
```

- Match `pfad` to the canonical project root. For `arbeitsbereich` use
  `result.worktree.identity.key` from `worktree current`. For a plain folder
  without that key, use `instance:` followed by `result.worktree.instanceId`.
  Without either, leave the mapping unresolved. Map `lauf`, `ziel` and
  `generation` to `result.run.id`, `objective` and `consumer_generation` from
  `run-show --full`. Keep approval details, roles, trial results and dispatch
  receipts locally. Retain only necessary identifiers. Never store credentials
  or raw responses.
- Use one neutral lowercase name per **shared quota**. Group all programs using
  that quota in `agenten`. Assign each agent once. Reuse the same anonymous
  `anbieter` for the same provider even across different budgets. If separation
  is uncertain, treat the budgets as shared.
- Each `quelle` names a distinct key in `result.rateLimits`. The tool reads
  `weekly` and `session`, each with `usedPercent` and `resetsAt` in milliseconds.
  Use a unique placeholder such as `ohne-blau` for missing data. Treat different
  windows as unknown until their meaning is verified. Never map by personal
  account details.
- Set `leitung` and `vertretung` to the lead and backup budgets. They can coincide.
  Use `null` for no backup. The example reserves five weekly percentage points
  per remaining day for the lead, the same up to ten total for the backup, and
  stops at 90% short-term usage. Apply approved project values.
- A verified budget mapping suffices for the first approved role trial. Require
  a successful trial before real work. After a leadership change, recheck
  generation, lead and backup. Start a new `reihe` after subscription, source or
  grouping changes.

## Check usage and select a budget

**Never expose the raw response from `orca account list --json` in chat, terminal
output, logs or files.** Use only the approved usage windows and validity information
from `result.rateLimits`. Choose one call for the current purpose.

```text
python3 -I -B -X utf8 "PAKET/werkzeug/last.py" stand --lesen --geeignet rot blau
python3 -I -B -X utf8 "PAKET/werkzeug/last.py" stand --geeignet rot blau
python3 -I -B -X utf8 "PAKET/werkzeug/last.py" vergabe --geeignet rot blau --weiter rot
python3 -I -B -X utf8 "PAKET/werkzeug/last.py" vergabe --geeignet rot blau --bau rot --pflicht
python3 -I -B -X utf8 "PAKET/werkzeug/last.py" messen
```

- `stand --lesen` leaves the history unchanged. A normal `stand`, each `vergabe`
  attempt and a standalone `messen` record one point in `messung-REIHE.jsonl`
  beside `ort.json` when successful. `messen` creates no schedule. For this
  measurement and snapshot generation, an explicit `no_active_sender_terminal`
  from `run-current` is acceptable only if project, workspace and run match
  independently. Exit code 2 requires reporting the problem and checking manually.
  Never assign automatically or retry blindly.
- Before **every** launch, including a trial, check approval, ownership, eligibility,
  independence, cost, available slots, existing tasks and active dispatches. Run
  `vergabe` once for that launch. For trials use only the separately approved trial
  budget. List only permitted, equally suitable candidates in agreed fallback
  order after `--geeignet`. Without candidates leave the assignment open.
- For verification, `--bau` gives the implementation budget even when it is
  ineligible for verification. Exclude blocked budgets first. Prefer a different
  provider and require one with `--pflicht`. If sharing is permitted and necessary,
  disclose it and verify afterwards in a fresh session. Then use `--weiter` for
  documented continuity. If unavailable, check the wait before switching.
  A recommendation grants no launch permission. Follow skill section 6.

Each measurement stores the time, usage, resets, validity and working session
count per budget. Counts come from `orca agent list --state working --json`
across all projects on this Orca host, without storing session titles or IDs.
Usage elsewhere can inflate the estimated rate. Inspect damaged history and start
a new series if needed.

### How the recommendation works

1. **Check limits.** An explicit provider status other than `ok` blocks a budget
   until resolved. Missing data remains unknown. Block short-window usage at or
   above `kurzstopp`, a full week or less than one free weekly percentage point.
   Recheck before starting. Pause when no eligible budget is available.
2. **Reserve weekly capacity.** For a current weekly window, use the remaining
   hours until reset, with a minimum of 0.1. The lead reserve is
   `je_tag × remaining hours / 24` percentage points. Cap the equivalent backup
   reserve at `max_vertretung`. Add both on a shared budget.
   Free points equal `max(0, 100 − used − reserve)`.
3. **Estimate consumption.** Over the last 72 hours, multiply each interval's
   hours by the previous working session count. Skip missing or invalid readings
   and gaps over 15 minutes for both time and usage. Never bridge gaps. Count
   increases in weekly usage. If usage falls or the reset moves later by more
   than one hour, count the new reading from zero. Require at least one session-hour
   and five points before computing `rate = points consumed / session-hours`.
4. **Compare candidates.** Prefer current weekly and short windows with valid
   counts, then usable weekly data. The highest `free points / rate / remaining hours`
   estimates the most concurrent sessions sustainable until reset. Missing rates
   mean unknown capacity. When the best measured budget supports less than one
   session, compare alternatives, including idle budgets, using
   `free points / remaining hours / (working sessions + 1)`. If an unmeasured
   budget has more room, propose one small approved trial there. Use the same
   fallback when all rates are missing and the agreed order when no figures exist.
5. **Handle uncertainty.** A weekly rate remains useful when the provider omits
   the short window. Recheck that window before launch, including for an alternative
   with more weekly capacity. Without confirmed short-term clearance or a usable
   rate, limit work to one small approved attempt and measure again. If that
   fallback lacks approval, clarify it first. Never override a known block.

**Without Python or a safe CLI invocation**, use the same verified mappings and
a local in-memory filter that captures stdout internally. Return only the four
numeric window values and validity per approved budget. Never capture a transcript.
If safe filtering is unavailable, skip the query and leave all usage unknown.
Apply the same limits, reserves and selection rules. Without history, mark rate
and capacity unknown and report “read-only, no history” in the conversation language.

## Check the requirements before implementation

Follow skill section 5a for new or changed intent or requirements. These checks
are read-only, work without a snapshot and never start tasks.

```text
python3 -I -B -X utf8 "PAKET/werkzeug/abgleich.py"
python3 -I -B -X utf8 "PAKET/werkzeug/abgleich.py" --kennung
python3 -I -B -X utf8 "PAKET/werkzeug/abgleich.py" --bau
```

The tool compares the [mapped sources](SETUP.md#preserve-existing-sources) with
completion reports in the verified run. After its final edit, the dedicated SysEng
session uses the exact `--kennung` line as its report subject. The lead runs the
first command again to obtain the exact `Abgleich` task title. An uninvolved
reviewer checks that every statement is covered faithfully and every requirement
has a source. The positive subject is `Abgleich passt`. Otherwise use `Abgleich offen`.

The reports must come from distinct sessions for the same source material.
The tool excludes identifiable reporters on completed SysEng tasks in the run.
Old plain-text reports provide no automatic evidence. Check actual independence
yourself, including earlier contributors and cancelled assignments. Read the
reasoning, verify the findings in both directions and record ownership and open
points in the handover.

Run `--bau` again immediately before the affected implementation. Only code 0
confirms matching reports for that check. Resolve gaps or contradictions first.
For an unavailable tool or a documented earlier procedure, follow the full manual
evidence check in section 5a. Other independent work can continue. Each delivered
version still needs independent product verification and the lead's own validation
against the original user scenario.

## Refresh the local snapshot

Preview the contents and storage location first. Only with explicit approval set
`"lagebild": true` at the top level of private `ort.json`. In the verified project,
refresh after a normal status check and after dispatch. Skip refresh in read-only
mode. Choose the first command for an overview or the second for a specific
verification task.

```text
python3 -I -B -X utf8 "PAKET/werkzeug/lage.py"
python3 -I -B -X utf8 "PAKET/werkzeug/lage.py" --aufgabe "AUFGABE" --geeignet rot blau --bau rot --pflicht
```

Replace `AUFGABE` with the confirmed ID of the ready task. Use the same eligibility,
continuity and provider rules as for [budget selection](#check-usage-and-select-a-budget).
A recommendation applies only to that task. Recheck for a different selection.
Without a specific selection the view calls for a role check.

The snapshot reads tasks, active dispatches, pending decisions and current budget
windows without appending another measurement. It includes the requirements
review status at collection time and omits the report bodies. Check inbox
questions separately. Give the user the printed HTML path for local offline use.

- Under `.orca-vorgehen/ansichten/` in the user's home, each workspace has an
  HTML file and matching JSON. The filename stem is the SHA-256 hash of the
  workspace identifier used by the plugin. The files include the project name,
  short task and decision texts, roles, usage and recommendation. Keep them
  private, use neutral titles and questions free of personal data or credentials,
  and review before sharing. Never publish automatically.
- The HTML uses the project language. The **Orca Engineering Workflow** plugin
  shows **Projektlage** with German controls for Orca locales `de` and `de-*`.
  Other or unknown locales use **Project Overview** with English controls.
  The catalog name and fixed sidebar title stay in English. Locale changes preserve the project
  text, run and open review.
- For sidebar permissions and access see the [plugin guide](plugin/README.md).
  Use the tool and plugin under the same local user on the same machine. If the
  workspace focus is unclear and the panel stays empty, use the HTML file.
  Reloading the sidebar reads the last saved file. The lead or approved hourly
  check generates a new one. Refresh before using a different run at the same location.
- Both views hide recommendations for timestamps in the future or older than
  15 minutes. The browser requires JavaScript to display a recommendation.
  An error, unclear mapping or missing approval can leave an older file visible.
  Never dispatch based on stale or incomplete data.

The user can select a ready task and pass its suggestion to the lead. Selection
alone grants no approval. Each open task has a short reference to distinguish
identical titles. Resolve `BEZUG` in the same project and run, separately from
refreshing the snapshot.

```text
python3 -I -B -X utf8 "PAKET/werkzeug/lage.py" --aufloesen BEZUG
```

This read-only call returns the ID only for a unique task that is still free.
The tool reads dispatches page by page. A changed assignment or incomplete list
can block selection. Never match by title alone. Recheck content, eligibility,
decisions, approval and cost under skill section 6.

To turn the snapshot off, disable the hourly check and sidebar, set `lagebild`
to `false` and remove the two verified local files only if requested.

## Set up optional oversight

After setup, explain each selected option's working directory, run, timing,
files, costs, data access and rollback. For reminders also cover the provider,
model, short notification session and the possibility of waking the lead.
Automatic startup rules and hooks may expose data to a provider. Stay manual if
access, isolation or cost limits are unclear. Automation must never take over a
binding, acknowledge mail or assign project work.

After consent, add the following object as `betrieb` in private `ort.json`.
Copy the first three values from the verified mapping. Replace the fictional
values. Enable only approved options with `true`. Omit unused paths. For reminders,
`meldebudget` must match the verified notification provider's budget.

```json
{
  "arbeitsbereich": "WORKSPACE IDENTITY",
  "lauf": "RUN",
  "generation": 1,
  "messen": false,
  "wecker": false,
  "meldebudget": "rot",
  "stunde": false,
  "wissen": false,
  "regeldatei": "ABSOLUTE RULES FILE",
  "eingang": "ABSOLUTE INTAKE DIRECTORY"
}
```

Stop on a remote target, mapping mismatch or leadership change. Recheck and
obtain approval for changes. Only prechecks may accept the explicit
`no_active_sender_terminal` response to `run-current` here. Both `melden` and
`einstieg` need their own session context.

### Choose and test the precheck

Replace `karten` with the verified short name. Use one mode per call. The first
three examples use `--lesen` to avoid writing a measurement, snapshot, reservation
or message. For the hourly check this verifies only the mapping and options.
The last command runs the separate offline tests.

```text
python3 -I -B -X utf8 "PAKET/werkzeug/betrieb.py" karten messen --lesen
python3 -I -B -X utf8 "PAKET/werkzeug/betrieb.py" karten wecker --lesen
python3 -I -B -X utf8 "PAKET/werkzeug/betrieb.py" karten stunde --lesen
python3 -I -B -X utf8 "PAKET/optional/test_betrieb.py"
```

For approved live checks omit `--lesen`.

| Mode | Effect |
| --- | --- |
| `messen` | Calls `last.py messen` once. Usage can remain unknown. |
| `wecker` | Includes that measurement. Schedule it in place of `messen`. Checks only decision gates for a reason to notify the lead. |
| `stunde` | Requires separate snapshot consent and top-level `"lagebild": true`. Measures once and calls `lage.py`. Offset this schedule from the reminder. The lead reads `betrieb-stunde.txt`, runs `vorgehen stand --lesen` and performs the indicated check personally. |

For these three prechecks, **1** means normal completion without a model call,
**2** means blocked or uncertain. Only **0 from `wecker`** permits a notification
session. Live checks save the latest short result and UTC time in
`betrieb-MODUS.txt` beside `ort.json`. Check manually after errors, timeouts,
missing or stale reports. A measurement or reservation may already exist.

### Handle a reminder once

Verify the local response format of `orca orchestration gate-list --run LAUF --full --json`.
Require a complete `result.gates` list, unique `id` values, matching `run_id` and
`status` of either `pending` without resolution or `resolved`. Treat other formats as
unresolved. Check questions through the full inbox and reply references separately.

1. The precheck reserves new decisions together under the exclusive `wecker.lock`.
   The journal `wecker.jsonl` holds timestamps, steps and hashes. Explicitly approve
   the short notification attempt even when no long-term rate is available.
   Both lead and notification budgets need a fresh measurement, known activity,
   valid weekly and short windows and no block.
2. Only the fresh, unbound notification session runs this command **once** for
   a valid reservation.

   ```text
   python3 -I -B -X utf8 "PAKET/werkzeug/betrieb.py" karten melden
   ```

   It rechecks the reason and budgets, records the attempt before sending, then
   uses `orca orchestration send --to run:LAUF --type handoff` for a fixed reminder
   without decision contents. Verify receipt in the run.
3. Reservations expire after five minutes. On failure, a lingering lock or uncertain
   delivery, pause the schedule and reconcile mail and history manually. Never
   retry automatically. Remove only verified orphan locks. Preserve the journal
   for the run.

### Create a disabled schedule and verify it

Check local schemas and help for `automations create` and `edit`. Check existing
receipts and similar schedules first. If you cannot verify the scheduled working
directory, arguments or sender, use direct calls only. After approval, create
the schedule disabled. The example uses a five-minute reminder.

```text
orca automations create --name "Card reminder" --workspace "path:PROJEKT" --trigger "*/5 * * * *" --provider "AGENT" --fresh-session --precheck "PRUEFBEFEHL" --precheck-timeout 180 --prompt "MELDEAUFTRAG" --disabled --json
orca automations show "ID" --json
```

- Replace `PROJEKT` and `AGENT` with the approved project path and provider.
  Pass the entire verified precheck **without** `--lesen` as one text argument
  for `PRUEFBEFEHL`. Quote absolute interpreter and package paths for the local
  command syntax.
- For `MELDEAUFTRAG` give the verified full `melden` command with the instruction
  “Run only this command exactly once. No other access, takeover or retry.”
  For measurement or hourly schedules, use a distinct name, the corresponding
  precheck and “Exit immediately without doing anything.” These schedules also
  require a provider. An hourly trigger could be `--trigger "2 * * * *"`.
- Save the receipt locally. Show the stored mapping, timing, commands, provider
  and disabled state. Check with `--lesen` and the offline tests. **Never test
  with Run now or `automations run`.** Both bypass the precheck. Enable only
  after confirmation of the preview.

Use the appropriate command for each action. These are separate operations.

| Action | Command |
| --- | --- |
| Enable | `orca automations edit "ID" --enabled --json` |
| Inspect recent runs | `orca automations runs --id "ID" --limit 5 --json` |
| Pause | `orca automations edit "ID" --disabled --json` |
| Remove after separate approval | `orca automations remove "ID" --json` |

Errors can also appear as `skipped_precheck`. Read the local short results.
To pause, disable, confirm with `show`, reconcile active invocations and turn off
the corresponding local option. Removal deletes the schedule history too.
Delete only your own verified files after approval. Preserve shared measurements,
snapshots and project documents.

## Use a linked knowledge base

Only the authorized local lead uses this option. Respect exclusions on every
return. Without an explicit reference, skip it. With approval, set `wissen` in
`betrieb` and give canonical absolute local paths without redirection for
`regeldatei` and `eingang`. Keep the rules file outside the intake directory and
private paths out of the project. The project startup rule can point to the skill.

```text
python3 -I -B -X utf8 "PAKET/werkzeug/betrieb.py" karten einstieg
```

Run this via the skill at each startup. It checks file and directory metadata
without reading the rules or intake contents. Code 0 returns a fixed notice.
The lead then reads only the approved rules file and follows its exclusions
for submitting decisions, new facts and completed results. Never read intake
entries or forward material automatically to agents. Planning writes nothing.
Code 2, conflicting paths or unreadable rules leave the integration off.

No hook registration is needed. With separate approval, a verified project-local
session-start hook restricted to the lead may use the command as an argument list.
Orca status hooks under `agent hooks` provide no such registration. If workers,
automations and the lead cannot be isolated, use the skill alone. To undo, remove
your startup rule, switch off `wissen` and remove both paths from `betrieb`.
Leave the knowledge base intact.

## Compare versions and plan a change

Only if requested, store an explicitly chosen, locally synchronized directory as
the absolute path `aktualisierungen` in private `ort.json`. Using the bound package,
compare read-only after normal status checks or on request.

```text
python3 -I -B -X utf8 "PAKET/werkzeug/fassungen.py" "LOCAL SYNC DIRECTORY"
```

The tool finds `orca-vorgehen-X.Y.Z.zip` in that directory or one level below,
compares version numbers numerically and checks the newest candidate's internal
checksums. It lists added, changed and removed files and local differences at
known paths. Verify origin separately. Matching internal checksums alone cannot
establish trust. Multiple copies of the newest candidate return code 2.
Resolve unclear sources, invalid archives and local conflicts before proceeding.
Report only a newer version or a specific problem.

## Report project decisions

Only the responsible lead writes, in the bound root with a local snapshot already approved. Send one UTF-8 JSON object on standard input to the following command. The first example opens or updates questions. The second closes only E2.

```text
python3 -I -B -X utf8 "PAKET/werkzeug/lage.py" --fragen
```

```json
{"offen":[{"id":"E1","frage":"How long is the loan?"},{"id":"E2","frage":"Allow extensions?"}],"danach":"Independent alignment review by Codex"}
```

```json
{"erledigt":["E2"]}
```

The first form merges by ID and replaces the follow-up. Omitted questions stay open. An empty follow-up means unknown. Use at most 40 IDs, each starting with an ASCII letter followed by up to 31 ASCII letters, digits, hyphens or underscores. Use at most 500 code points per question or follow-up. Keep user text in the project language. Omit private details. Unknown or repeated IDs in a close request fail the entire request. Check the exit code before reporting success. On failure check the private record and regenerate the approved snapshot. For read-only status, read only the matching private `fachfragen.json` after confirming its project, workspace and run. A missing record means unknown. Reporting is separate from Orca gates. No chat history is scanned.

## Switch a running project

Updating the catalog plugin leaves each project's binding in place. In **Project Overview → Check project version**, review the project, run reference, versions and rollback plan between assignments. Choose **Switch now** once to apply. Use the same menu to restore the previous version. The plugin uses local Python and the desktop CLI on macOS and Linux. If unavailable, the lead can perform the same operation in the conversation.

Without the sidebar, the lead runs the first command from the project root using the **verified target release**. Translate its preview into the conversation language. Show the project, the same run reference as the panel (first ten lowercase hexadecimal digits of SHA-256 of the UTF-8 run ID), source and destination, changes including decision reporting and partial answers, retained data, timing, rollback and any download. Never treat a request for status as approval. After one explicit approval of that exact preview use its token with the second command. Do not hand commands or tokens to the owner.

```text
python3 -I -B -X utf8 "NEW/werkzeug/wechsel.py"
python3 -I -B -X utf8 "NEW/werkzeug/wechsel.py" --freigabe TOKEN
```

The helper checks the workspace, run generation, source and destination, assignments and workers again. It supports known releases starting at 0.8.0 with the required project fields. Wait for writes and workers to finish. A chat may stay open when the worker and dispatch have succeeded, the activity is done and no attention is needed. Writers share an OS lock released even after a crash. If an old `lage.lock` remains, the lead must first rule out an active writer and check the private record and snapshot. Only then move the verified stale lock aside within the private profile and regenerate the approved view. Scheduled oversight needs separate coordination. Unknown bindings, changed files, missing evidence or conflicting work stop the switch. Preview again after clarification.

- `upgrade` saves both verified packages in the private project profile under `pakete/`. Only if the old package is missing and the approved preview says so, the helper downloads the previous public release ZIP from GitHub and checks its pinned SHA-256 digest and manifest. No project data is uploaded. An altered local package requires review.
- The switch changes `paket` in `koordination/projekt.json` and the private `paketpfad` and rollback reference in `ort.json`. It keeps the run, lead, task assignments, documents, questions, measurements and existing approvals. It does not commit, start agents, change the central skill or update instructions already loaded into a chat. The lead checks the new binding before further work. Keep other checkouts and machines on matching versions.
- `rollback` restores the previous verified package for this run. `pin` saves a current installation to a stable private path. `recover` restores the original binding after an interrupted switch. On timeout or failure, wait for the writer to finish and check the version again. Keep `wechsel-offen.json` until recovery completes. If the state is ambiguous, stay read-only and resolve the mismatch with the lead. Never repeat setup.

## Hourly lead review

Use **Project Overview → Hourly review** in a bound local project. Opening the preview reads current data. An explicit approval schedules reminders to the current lead of this run at minute 13 every hour, using local Orca on macOS or Linux. A short-lived terminal sends each reminder and exits. No extra AI agent is needed. The lead can consume AI quota. Keep Orca running. A sleeping host or a missing lead may delay or prevent a review.

The same preview works without the panel. In the bound project directory use the verified package in place of PACKAGE.

```sh
python3 -I -B -X utf8 "PACKAGE/werkzeug/runde.py"
python3 -I -B -X utf8 "PACKAGE/werkzeug/runde.py" --freigabe TOKEN
```

Show the owner the project and run, current status, next time, last message and last result with timestamps. The mode is the proposed action. `enable` means off, `pause` means active and `resume` means paused. Explain the five checks, the recipient, terminal, usage and pause option before using the second command with the token from that exact preview. Check the returned status again if the outcome is uncertain. A change to the binding or plan invalidates approval.

Orca stores the schedule. The local precheck reserves a single attempt and starts a temporary sender in the same workspace. The sender checks the run and confirmed lead again. The precheck exits with 1 on normal completion, suppressing the automation agent. Never use **Run now** or `automations run`, which bypass the precheck. Orca may show a skipped precheck. Check the review dialog for evidence. A queued message only confirms acceptance by Orca.

The lead follows section 8 of the bound skill. Only after checking all five areas, send a sanitized result, gaps and next step in one line of up to 500 characters on standard input to the verified `runde.py --geprueft` command for this reminder. Never include private data. A review is self-reported by the lead. The private project profile stores the pinned package, `runde.json` and history under `runden/`. No chat history is read. Snapshot generation and the older scheduled measurement are separate permissions.

**Pause** disables reminders indefinitely and preserves history. Before switching versions pause the plan in its bound version. Use **Resume** with a fresh preview to reuse the same schedule. If another review or an overlapping hourly plan is detected, inspect Orca Automations with the lead. Manage outside plans where they were created. Do not duplicate or import them. If ownership, handover or state is unclear, stop and reconcile the binding and schedule before changing anything.

## Roadmap reports

The lead maintains the project handover and the **Roadmap** tab. In a verified, approved local view use the following helpers in the project root. With the view off, use the handover alone. On an existing project, finish switching to this release first. Do not copy data between runs.

- Read the last report with `python3 -I -B -X utf8 "$PKG/werkzeug/lage.py" --roadmap-lesen`. This prints JSON with a report time in milliseconds and a `plan`, or `null` if absent.
- Submit the entire updated **plan** as UTF-8 JSON on standard input to `python3 -I -B -X utf8 "$PKG/werkzeug/lage.py" --roadmap`. Set revision to 0 initially, otherwise retain the revision just read. The helper increments it. After conflict or uncertain outcome read back and reconcile before retrying. Normal refresh preserves the report date. Keep the project language and use short, non-sensitive references. Never include chat transcripts, credentials, personal paths or raw agent identifiers.

Example after the first usable increment, with a second goal partly met and another still unassigned.

```json
{
  "revision": 0,
  "now": "Builder · filter the list",
  "next": "Independent reviewer · try a returned book",
  "goals": [
    {"id":"G1","title":"See all books","parts":[{"mvp":1,"result":"Full list"}]},
    {"id":"G2","title":"Find open loans","parts":[{"mvp":1,"result":"Mark loans"},{"mvp":2,"result":"Filter open loans"}]},
    {"id":"G3","title":"Print a list","parts":[]}
  ],
  "mvps": [
    {"n":1,"title":"See the list with loan markers","gate":false,"builds":[
      {"id":"build-A","test":{"build":"build-A","ok":true,"ref":"Test A"},
       "review":{"build":"build-A","ok":true,"ref":"Independent report A"},
       "validation":{"build":"build-A","ok":true,"ref":"Lead walkthrough A"},
       "saved":"mvp-1"}
    ]},
    {"n":2,"title":"Show outstanding loans only","gate":false,"builds":[]}
  ]
}
```

- List **all** agreed goals. Keep IDs and titles stable. Each part describes one MVP's contribution. Group contributions per MVP in increasing order. Add a `gap` string for additional unmet scope. Assign a new part to cover that gap before removing it. Leave unknown work steps as JSON null. Include the role in each known step.
- Use increasing positive MVP numbers. Only the first incomplete MVP can have work in progress. Start with empty builds. Record a unique immutable build ID, then add checks in order. Each check identifies its exact build and a reference to the result. A failed check requires a `blocker` string. Add non-blocking findings in `note`. Append a corrected build with a new ID and a `fix` string. Its review is the independent recheck if already reviewed. Keep all earlier attempts. Add `saved` only after successful validation and verified recovery. Only include `accepted` with a reference to the owner's explicit decision. Set `gate` true only if owner acceptance was required for this milestone.
- The private file `roadmap.json` is bound to the project, workspace and run. The report shares the local snapshot lock, size limit and rollback on write failure. Use at most 300 characters per line of text, 300 items per list and 128 KiB for the entire snapshot. Keep full reports in the approved project records. Build references, checks and saved evidence stay attached to their original scope. If records disagree, stop and reconcile with the lead. The software checks structure and consistency. The lead verifies the underlying tests, tags, approvals and role independence.

## Work independently

The existing lead can also handle the owner's explicit request in the same conversation. From the project root use the verified bound helper in package 0.15.0 or later. Read the setting with `python3 -I -B -X utf8 "<package>/werkzeug/weiter.py" --modus`. Check the run and your leadership. For an explicit change only, replace `--modus` with `--ein TOKEN` or `--aus TOKEN` using the fresh result's token. If the requested state already holds, leave it alone. Check the returned state. For a stale token or ambiguous result read again and clarify the cause. Never retry a write automatically. Keep tokens private.

The private file `selbst.json` sits next to `ort.json`. Absence means off. The lead checks the setting before every delegated action under [section 7](skills/entwicklung-mit-orca/SKILL.md#work-independently). Only act on a switch notice if its revision is current. The panel saves first, then uses a temporary sender terminal to notify the existing run. In a direct conversation continue immediately after enabling. No new schedule, agent or automatic acceptance. A rollback to a package without this feature suspends the setting until a supported package is bound again.

## Workspace lifecycle

Run the following from the verified project root in the lead session. Keep the saved build fixed while another session reviews it. Put test output outside the working copy. A new review or recheck normally needs only a session.

1. Run `python3 -I -B -X utf8 "$PKG/werkzeug/arbeitsplatz.py"` and use the exact returned path for the worker. Check any other previously approved location for suitability before requesting technical isolation.
2. If isolation is necessary and authorized, add `--isolate Filter` with a stable task key. A clean idle checkout on the same baseline returns `reuse`. For `create`, verify the baseline and scope before repeating the command with `--apply TOKEN` using the returned token. Creation starts at the committed revision and skips setup. Save changes first. Keep the same key across sessions.
3. Save evidence elsewhere, integrate the result, confirm completion and close only the task's own sessions within the approved scope. Orca may open a shell on creation. Any open terminal or agent holds cleanup. Run the same helper with `--finish Filter`. Verify the exact copy and authority to remove it before repeating with `--apply TOKEN`. The branch stays. Only hosts with explicit branch retention are supported.
4. On `hold`, keep the copy. Reconcile the private `arbeitskopie.json` receipt with Orca and Git before retrying. An interrupted creation, changed run or unclear ownership requires manual reconciliation. Never discard a reservation to bypass a hold. The helper manages at most one isolated copy at a time per project. It never cleans older workspaces.

## Architecture reports

Open **Architecture** next to Roadmap. Start with the logical component overview. Open a component, select a part and follow its dependencies. If the report has no components, select a part directly. Switching between Function, Logic and Technology keeps your selection. Each selection reads the same record. The overview links a decision to its direct and indirect dependants. A part can have several outstanding decisions. Only the lead can assess permission to proceed. Viewing the graph never grants it.

### Lead workflow

1. Reconcile actual work, open questions and roadmap evidence in the same run. Use the approved snapshot only. Read and write in the verified project root as for [roadmap reports](#roadmap-reports). When no question is open, explicitly report an empty question list once if its status was unknown. Use the existing completion path for replies. Never close a question by omitting it.
2. Read the current report with `python3 -I -B -X utf8 "$PKG/werkzeug/lage.py" --architektur-lesen`. This yields `null` or a report with `reported` in milliseconds and `model`. Write the updated **model** on standard input to the same command with `--architektur` instead. Use revision zero initially and the revision just read for later replacements. The helper increments it. Use the current roadmap revision or zero if none exists. Reconcile on change before resubmitting. Check the returned status and read back.
3. Map each part to its function, logical component, technical implementation, requirement, interface, immediate prerequisites, roadmap goals and current task references. Use the short `bezug` values from the local snapshot, each on one part at most. Do not copy raw task IDs or private paths. Remove finished task references on the next report. Keep evidence on the roadmap. When scope changes, map the changed work to a fresh goal or leave its coverage open. Preserve old proofs with their original goals.
4. Match every current question by ID **and exact text**. Record why it matters, the recommendation, who decides, what follows and the directly affected parts. Refresh after each answer. A closed question no longer blocks anything. Verify any remaining prerequisites and gates before acting. Reassess the model if a question is new or has changed. Check uncertain mappings individually. A task missing from the graph has no proven independence.
5. Keep the report small. Use 1–60 parts, up to 40 questions, unique lists of up to 60 entries and acyclic dependencies. Use short single lines up to 300 code points, up to 500 for the exact question. IDs follow the roadmap format. The existing 128 KiB snapshot limit still applies. Read the previous confirmed report if an update fails. Summarize components instead of truncating work or evidence.

Group actual subsystems under optional `components` with unique IDs distinct from node IDs. Each group contains one or more existing node IDs and each node belongs to at most one group. Ungrouped nodes remain at the top level. Dependencies are derived from `needs` with the consumer pointing to its provider. Keep the group membership in the report when exchanging a flat SysML view. Reconcile older reports against the actual code and interfaces before adding groups.

Example for the roadmap above after its first report, with the two questions below already open. Task lists are empty until real references are available.

```json
{
  "revision": 0, "roadmapRevision": 1,
  "components": [
    {"id":"Catalog","name":"Book catalog","members":["A1"]},
    {"id":"Loans","name":"Loan selection","members":["A2","A3"]},
    {"id":"Alerts","name":"Reminders","members":["A4","A5"]}
  ],
  "nodes": [
    {"id":"A1","function":"List books","logic":"Loans","technology":"Loan table","requirement":"List every loan","interface":"Loan ID","needs":[],"goals":["G1"],"tasks":[]},
    {"id":"A2","function":"Find open loans","logic":"FilterLoans","technology":"Local query","requirement":"Only show unreturned books","interface":"Return date may be empty","needs":["A1"],"goals":["G2"],"tasks":[]},
    {"id":"A3","function":"Sort results","logic":"SortLoans","technology":"List order","requirement":"Show oldest first","interface":"Loan date","needs":["A2"],"goals":[],"tasks":[]},
    {"id":"A4","function":"Calculate due dates","logic":"Deadlines","technology":"Date calculator","requirement":"Apply the agreed term","interface":"Loan date and duration","needs":["A1"],"goals":[],"tasks":[]},
    {"id":"A5","function":"Send reminders","logic":"Reminder","technology":"Outbox","requirement":"Only remind when due","interface":"Due date","needs":["A4"],"goals":[],"tasks":[]}
  ],
  "decisions": [
    {"id":"E1","question":"Loan period?","reason":"Sets the due date","recommendation":"Two weeks","owner":"Owner","next":"Check boundaries","blocks":["A4"]},
    {"id":"E3","question":"Send reminders?","reason":"External communication","recommendation":"Preview only","owner":"Owner","next":"Confirm recipients","blocks":["A5"]}
  ]
}
```

### Local SysML v2 exchange

The optional exchange covers the logical structure. With the verified local helper, `--sysml` prints a Systems Modeling Language v2 package containing parts and directed dependencies. Each part needs a distinct logical name and short ID. Keep names distinct from IDs. The source of a dependency requires its target. The output excludes decisions, assignments and evidence.

For import, pass `{"model": …, "view": {"entries": […]}}` to `--architektur`. Use a single reviewed structure view. A flat part entry has `id`, `kind: "PartUsage"`, `elementId` such as `"<A1>"`, and `label`. A `Dependency` has a unique entry ID and two ends, each with `entry` and `role` (`source` or `target`). The IDs in the ends refer to view entry IDs. Omit the logical labels in the mapping to take them from the view. Supplied labels must match. Compare all expected parts and prerequisite lists with the agreed model. Extra, ambiguous or missing relationships stop the update. Never infer that a missing link means work is allowed. Only mapped fields are kept. This adapter does not load a modeler or parse arbitrary SysML files. No modeling software is needed to work with a lead report.

## Process Health

Open **Project Overview → Process Health** or ask the current lead for `vorgehen stand`. A catalog update installs the UI. **Check project version** shows which release the run uses. A confirmed upgrade with an authorized snapshot includes one request to the current lead if gaps exist. Setup gives that lead the assignment directly. Both can consume AI quota. Neither enables continuing requests.

The local bot checks the project and run, source fingerprints, independent alignment, open questions, roadmap, architecture, build evidence, task links and hourly schedule. It runs on opening or refreshing the project view and during reporting. A change outside these paths appears at the next check. With follow-ups on and the hourly review active, the same reminder can also carry a request. Pausing that review stops timed checks. No extra timer or lead is created.

For a concrete example, a reported roadmap can leave the architecture missing. The lead links each planned goal to its components and records dependencies and decision impacts. A change to the intent, scope or registered sources makes earlier reports stale. Reconcile them against the actual work before reporting again. A receipt, task completion or hourly note cannot close a gap. The bot checks consistency and coverage of local records. The lead and independent reviewer still check content and product behavior.

From the verified project root use the verified bound package. The first command only reads. The second runs a normal check which may deliver an authorized request.

```sh
python3 -I -B -X utf8 "<package>/werkzeug/prozess.py" --lesen
python3 -I -B -X utf8 "<package>/werkzeug/prozess.py"
```

Show the owner the project, short run fingerprint, current lead as recipient, open issues, possible AI cost and how to turn requests off. Only after explicit approval use **Enable follow-ups** or pass `--ein TOKEN` with that preview's token instead of `--lesen`. Use **Disable follow-ups** or `--aus TOKEN` with the latest token to revoke future requests and invalidate the outstanding reference. Recheck the state. Existing mail may still arrive. Disabling follow-ups leaves the hourly schedule unchanged.

A short local terminal may relay a request. Compare `ref`, `cause`, `since`, `receipt`, `issues` and `delivery` on readback. A queued request may need the lead to reopen the same run and check its inbox. After an uncertain handoff or an hour with missing evidence, check with that lead before acting again. The helper suppresses repeats for the same outstanding gaps. It keeps only the current control state in private `prozess.json` and binds reports to their sources through private `roadmap-basis.json` and `architektur-basis.json`. Legacy reports without those fingerprints need reconciliation. With no authorized snapshot use the agreed handover and skip automation.

## Scoped changes

In the approved project file, map a supplemental source listed in `fachquellen` to the parts it directly affects. For example, add `"fachbereiche": {"period.md": ["A3"]}` to `koordination/projekt.json`. Use the same relative path as in the list. The lead confirms the mapping before reporting the architecture. A changed period then holds A3 and all its dependants. A filter depending only on the loan list can proceed after its prerequisites are checked. Intent, scope and unassigned sources remain shared. Missing evidence, unknown question IDs or changes to the mapping prevent selective reuse. Extra newlines at the end of a source have no effect. A previous version that hashed a final newline may need one reconciliation.

Keep the question ID only within the same scope. When its wording changes, check the recommendation again. Give a new scope a new ID and report updated dependencies. Before implementing a confirmed independent task, use `abgleich.py --bau --teil TASK_REF` with its ten-character local reference. Only a previously reviewed baseline for the same project and task mapping can support reuse. A positive review title with a contradictory finding requires clarification. Read the actual findings even if automated checks pass. An updated diagram preserves holds for a changed source, including modified parts, until you report the architecture again after successful alignment. During that review only unaffected tasks with positive prior evidence can use the earlier result. A new task or dependency requires fresh verification.

## Local build records

The lead arranges evidence with the roles in the approved project folder. Use a recoverable copy of the exact integrated artifact, named `koordination/belege/HASH/stand`. HASH is the lowercase hexadecimal SHA-256 digest of the UTF-8 build ID without an added newline. Use regular files without links. Limit the artifact to 512 MiB and each record to 16 KiB. For example, compute the directory for build-A with
`python3 -I -c "import hashlib; print(hashlib.sha256(b'build-A').hexdigest())"`.

Store one JSON result per role beside that file. For example, replace the placeholders in `test.json` with the actual run, actor, reference and digest of the artifact bytes.

```json
{"project":"library","run":"RUN","build":"build-A","role":"test","actor":"BUILDER","ref":"Test A","ok":true,"result":"Opened the list and confirmed both loans.","sha256":"ARTIFACT_DIGEST"}
```

Use distinct accountable actors and references for `test.json`, `review.json`, `validation.json` and, only after an explicit owner decision, `accepted.json`. Use each filename stem as its role. Match project slug, run, build, reference and boolean outcome to the report. Record the observed result in one line up to 300 characters. The lead validates by personally using the integrated build. Recheck corrections under a new ID. Keep earlier records. Restore missing records only from authentic evidence and refresh the snapshot. Do not send derived `proofs` in a report.

A claim alone remains **Reported only**. Local checks cover file identity, role separation by recorded actor, references, outcomes and consistency with the saved artifact. They cannot establish who wrote a file or whether the reported user action actually happened. Inspect originals. Only a complete chain with a saved build counts. Owner acceptance remains separate and blocks progress only for a required gate. Existing claims survive an upgrade. Without an approved snapshot use the same checks in the handover.

## Hourly watch

In an active **Hourly review**, preview and confirm each condition separately. All five start off. In conversation the lead runs the bound `werkzeug/runde.py` without arguments for a read-only preview. Explain the current selection, change, possible lead quota, run and pause option. After explicit consent toggle one condition using the fresh private token, for example `--wecker-mail TOKEN`. Read back the selection. Use the same preview and consent to disable it. Never repeat an uncertain write. Pausing suspends the entire review. After a package change check the selection again.

- `idle` checks ready work and current assignments. Recheck all dependencies before acting.
- `mail` flags unread non-status mail aged at least 15 minutes. `status` flags new silent status messages since activation or the previous check. Only metadata from the local run inbox is evaluated. An incomplete list can leave the result unknown.
- `quota` checks the short stop, reserves, weekly usage (default 85 percent) and pace. From 50 percent used, consumption above 120 percent of the elapsed weekly fraction warrants attention. Optional private settings in the top level of `ort.json` include `"wecker":{"mailMinutes":30,"weekly":{"blue":80}}`. Use actual budget names.
- `updates` reads an optional private `updates.json` beside `ort.json` (owner only). Use `projekt`, `arbeitsbereich` and `lauf` matching the binding, `time` in Unix milliseconds within the last day and `"tools":[{"installed":"1.0.9","available":"1.0.10"}]`. Supply 1–32 three-part numeric version pairs from an approved inventory. The plugin never queries a registry or installs anything.

Missing data stays unknown. The existing hourly reminder bundles findings for the current lead. The watch starts no extra schedules, sessions or requests. The separately authorized Process Health follow-up retains its existing scope. Keep unconfirmed delivery and missing reviews visible. Check pending handoffs before proceeding.

## Compact Hooks

Remove hooks before deleting the private profile. If the helper cannot verify the lead, it stays silent. If there is no new event after compaction, check the run with **vorgehen stand**.

When a provider summarizes a long chat, help the lead pick up in the same run. Open **Project Overview → Process Health → Compact Hooks**, preview **Claude Code** or **Codex**, then confirm for this project. Preview the same provider again to remove its entries. Each starts off. Installation, updates and hourly reviews do not opt you in.

On macOS and Linux, setup pins a verified private package copy and adds commands to `.claude/settings.local.json` or `.codex/hooks.json`. Keep local commands and machine paths out of shared commits. Existing hooks and later edits to other settings are retained. Resolve ambiguous files or modified commands with the lead. Removal clears the checkpoint and owned entries. The private package and a random revision to reject old approvals remain.

The provider must load and allow project hooks. Check its hook manager. After compaction, preview the last local event. A saved checkpoint records the pre-hook. A reported resume means that the helper returned context. Confirm the actual review in the conversation.

- **PreCompact** for automatic or manual compaction records local task, assignment and pending decision IDs, status, and fingerprints for intent, handover and the reported next step. Claude also gets summary instructions. Keep decisions and next actions current in the agreed originals.
- **SessionStart** with source **compact** returns the checkpoint once to the same lead session within ten minutes alongside current data. A new pre-hook replaces the prior state. Missing or oversized lists appear as `null`. Later deliveries, answers or revoked approvals take precedence.
- Neither hook reads transcripts, sends mail, assigns work or grants permission. Recheck after package or lead changes. Remove stale entries and confirm the new setup separately. If unsupported, outside the project root, timed out or uncertain, use **vorgehen stand** in the lead conversation and stay read-only.

Without the panel ask the lead for a preview from the project root using the bound package. Substitute `--claude` for Claude Code. Only after explicit approval of the previewed action, append the token to the same option.

```sh
python3 -I -B -X utf8 "PACKAGE/werkzeug/compact.py" --codex
python3 -I -B -X utf8 "PACKAGE/werkzeug/compact.py" --codex TOKEN
```

## Reply to a project question

With a current 0.21.0 snapshot, open one question in Overview. Sending uses a temporary relay terminal for the existing run. The private local receipt temporarily holds the answer until dispatch. If interrupted it may retain that draft. The run inbox receives the exact wording. Delivery never resolves a question or grants approval by itself. Check uncertain delivery with the lead. Reloading or changing workspaces clears panel drafts. The conversation remains available.
