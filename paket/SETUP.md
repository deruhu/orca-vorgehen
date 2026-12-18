# From a conversation to the first implementation draft

The [Orca Engineering Workflow skill](skills/entwicklung-mit-orca/SKILL.md) governs setup.
See the [README](README.md) and [plugin guide](plugin/README.md) for installation and access.
This guide is for the lead session. Fill in the [English interview](vorlagen/en/interview.json)
from the conversation and permitted project material. Handle JSON and Orca IDs yourself.

Start with a useful recommendation. A goal alone can be enough to propose the first
action, the expected result and a counterexample. For the fictional ticket example,
count the first redemption and flag a repeat without increasing the count.
Explain any assumptions and suggest a default for each open decision that matters now.
The first proposal needs neither a completed interview nor a budget configuration.

## Decide whether to use the helper

1. Follow sections 1–3 of the skill. Inspect the permitted originals, startup rules,
   handover and existing work read-only. Check the exact local workspace, package
   origin and version. Keep the package and project in separate directory trees.
2. Check continuity under section 4. If `koordination/projekt.json` exists, consult
   only the private entry matching its `kurzname`. Verify the run, generation,
   objective and lead. On any sign of an earlier run, use `vorgehen stand --lesen`
   and reconcile the evidence first. An empty panel, missing local file or new
   session proves nothing about earlier work. Preserve the existing package binding.
   For a new goal in an existing run, agree on a focused supplement under the skill.
   Skip setup. An interrupted first setup may qualify for [recovery](#recover-an-interrupted-setup).
3. Use `werkzeug/einrichten.py` only for a **verified first run**. Existing project
   documents are welcome. One lead must have reviewed them and be working in the
   exact target directory with its own session explicitly unbound (`result.run`
   is `null`). Check the complete run list yourself. The helper detects identical
   objectives but can miss the same goal phrased differently.
4. Use the individual steps in the skill for custom document conventions, extensive
   constraints, different acceptance rules, unsupported languages, an unsuitable CLI
   or a project that cannot keep a private interview copy. If the target or ownership
   is uncertain, stay read-only.

After approval the helper creates missing files under `koordination/`, records a
private local mapping and creates one Orca run. The first implementation assignment
is a **local draft**. Creating a task in the run, testing roles and starting sessions
are separate steps. Oversight stays manual. The helper activates no schedule, plugin
or knowledge base.

## Prepare the interview in memory

Use the [English example](vorlagen/en/interview.json) or [German example](vorlagen/interview.json).
Replace all fictional values. Send a single UTF-8 JSON object of at most 1 MiB with
unique keys. Keep text values nonempty and on one line except for `aussage`.
Use only confirmed decisions and content permitted at each destination. Mark
unresolved details explicitly where the draft permits it. Never guess a budget,
permission or source.

### Language and intent

- Set the optional `sprache` to `"en"` for English or `"de"` for German project
  documents. The helper carries the field into `koordination/projekt.json`.
  Omitting it preserves German generation for compatibility. Follow the project
  language rule. Otherwise propose the language of existing documents, then the
  conversation language. Include the choice in the preview. For another language
  use manual setup and record the rule in the documents.
- Explain the plan and summarize technical output in the user's preferred language.
  Keep commands, keys, literal values, IDs, checksums and required message subjects
  exact. Changing the Orca language or the conversation never changes an approved
  interview or existing project text.
- Choose a free private directory name for `kurzname`, matching
  `[a-z][a-z0-9-]{0,47}`. Reserve `ansichten`, `con`, `prn`, `aux`, `nul` and
  `com` or `lpt` followed by a single digit.
- Use the statement date in `datum` (YYYY-MM-DD) and give the role and source
  location in `quelle`. Preserve the exact current wording in `aussage`, including
  LF line breaks, even when the project language differs. Label translations
  separately. The visible run objective is `ziel`. Keep it free of confidential
  data, leading or trailing spaces and a leading hyphen.

### First delivery and permissions

Use nested objects for `auftrag` and `grenzen`. A dot in the table identifies
a field inside one of those objects.

| Fields | What to record |
| --- | --- |
| `nutzer`, `handlung` | Who will use the first change and what they can do |
| `soll`, `gegenprobe` | The observable result and a case that should behave differently or preserve prior behavior |
| `start`, `bestand`, `aufbau` | How to start, what already exists and the proposed design |
| `auftrag.ausgang`, `auftrag.arbeitsplatz` | The baseline and intended workspace |
| `auftrag.nachbarfunktion`, `auftrag.sicherung`, `auftrag.bericht` | A related feature to check, where to save the result and where to report |
| `grenzen.schreiben`, `grenzen.geschuetzt` | Lists of permitted write areas and protected areas |
| `grenzen.dienste`, `grenzen.kosten`, `grenzen.abnahme` | Permitted services, cost limits and who accepts delivery |
| `grenzen.trennung`, `grenzen.betreuung` | Boolean requiring separate providers for implementation and verification, and the literal `"manuell"` for manual oversight |

Use project-relative locations and roles in shared documents. Resolve open assignment
details before dispatch. The helper assumes that incorrect behavior, risk of data
loss or corruption, and missing required functionality each block delivery.

Use [the budget mapping](OPERATIONS.md#map-the-project-and-budgets) for `last`.
Use verified mappings and neutral budget names only. These values stay private.
Set the boolean `lagebild` to `true` only if the user explicitly selects the
[local snapshot](OPERATIONS.md#refresh-the-local-snapshot). The lead generates it later.

### Record the rules review

The lead handles this step. If the project root contains `AGENTS.md`, follow skill section 1 and include `regelabgleich` in the interview, even when the file is absent from `vorhanden`. If the file is missing, omit this field. Do not use a link or read an unsafe source. A regular UTF-8 file up to 1 MiB is supported, including an optional BOM and no NUL bytes. An empty file has no rules. The read-only helper reports the current SHA-256 digest when the record is missing. Compare it with the bytes you reviewed before using it.

Example for a fictional library project. Replace the placeholder with the lowercase SHA-256 digest of the original bytes.

```json
{
  "regelabgleich": {
    "sha256": "<digest>",
    "behalten": ["L. 1–2. Preserve independent product verification and the language of titles."],
    "ergaenzen": ["Have a non-author check requirements against intent before implementation."],
    "offen": ["L. 3. Resolve the exception before working on special editions."],
    "klaeren": []
  }
}
```

Write concise single-line findings in the project language, up to 500 characters each. Use references and reasons without confidential text. Include at least one entry in the required lists `behalten` (keep), `ergaenzen` (add) or `klaeren` (resolve before setup). A nonempty `klaeren` prevents approval and application. Use the optional `offen` only for issues that can wait until the affected work. For a file without rules, record the missing workflow provisions to add. The helper validates the structure and digest. The lead is responsible for meaning and completeness.

Approved additions and deferred issues appear in the handover or, when one already exists, in `uebergabe-ergaenzung.md` linked to the original. The helper never edits `AGENTS.md`. Keep proposed reference edits separate from the helper's writes, within the scope of the same approved preview. After a change or an interrupted setup, inspect existing files and receipts before continuing. Never discard work or force a second run.

### Preserve existing sources

In `vorhanden`, map only reviewed originals that fully serve their purpose for
this action. Use `{}` if none apply. The allowed keys are `einstieg`, `absicht`,
`umfang`, `architektur`, `pruefung`, `uebergabe` and `bau`. For example,
`{"einstieg":"README.md","pruefung":"docs/Acceptance.md"}` preserves both originals.
Use nonempty regular UTF-8 `.md` or `.txt` files up to 1 MiB each. Give paths
relative to the project root using forward slashes. Avoid hidden components,
parent traversal and links, including hard links.

The helper leaves originals unchanged and drafts missing documents in the project
language. A new implementation draft goes in `koordination/auftraege/01-bau.md`.
Agree separately on any reference block needed in an existing entry document.
If there is earlier intent, map the original in `vorhanden.absicht`. The current
statement then goes in `koordination/absicht-ergaenzung.md`, which references the
original. Otherwise the helper creates `koordination/absicht.md`.

The project file uses paths **relative to `koordination/projekt.json`**. The
requirements review covers `quellen.absicht`, `quellen.umfang` and all files in
`fachquellen`. The helper includes the earlier intent there automatically. Preview
and add other authoritative supplements to that list with approval, including
later changes. It accepts up to 32 additional files inside the project with the
same file type, size and link restrictions. Preserve existing scope originals
and agree on a separate supplement for new requirements. Resolve unreadable or
incomplete sources before the affected implementation.

## Preview and apply

Follow the [local command requirements](OPERATIONS.md#before-running-a-tool).
From the exact project root, replace `PAKET` with the verified absolute package
path. Pass the object directly to the process on standard input. Keep it out of
project files, command arguments and shell history.

```text
python3 -I -B -X utf8 "PAKET/werkzeug/einrichten.py"
```

This call only reads. Review the drafts. Show the user the recommendation, original
sources, proposed additions, write locations, run objective, task, roles, trials,
data access, costs and selected options. Include the location and contents of the
private recovery copy. It contains the approved interview, including the exact
wording and budget mapping. Original documents stay in place.

If anything changes, regenerate the preview and revisit the affected points.
Record explicit consent to the specific setup with its date and scope. Agreement
on the goal alone grants no permission to write or launch. Recheck the binding
immediately before writing. Supply the identical input again, replacing
`PRÜFWERT` with the exact checksum from the accepted preview.

```text
python3 -I -B -X utf8 "PAKET/werkzeug/einrichten.py" --freigabe PRÜFWERT
```

The checksum binds the input, work location, package path and version, drafts and
original contents. It establishes a match. Keep the actual approval separately.
The helper creates files exclusively. On Unix it requests mode `0600` for files
and `0700` for directories, including in the project. Agree separately on shared access.

The private directory `.orca-vorgehen/KURZNAME/` under the user's home holds the
following records in sequence.

| File | Meaning |
| --- | --- |
| `einrichtung.json` | Interview, location and preview checksum for recovery |
| `laufversuch.json` | Run creation may have been attempted |
| `laufbeleg.json` | Returned run ID |
| `ort.json` | Local mapping after verifying workspace, ID, objective and generation against `run-current` and `run-show` |

## Interpret the result

Read the message even for exit code **0**. A preview has made no changes.
For an already configured project use `vorgehen stand`. After confirmed new setup,
record the decision locally and follow skill sections 5, 5a and 6 within the
approved scope. Test role combinations with fictional data. A dedicated SysEng
session derives requirements. A different, uninvolved role checks both coverage
of the original wording and support for every requirement. Verify the evidence
again [before implementation](OPERATIONS.md#check-the-requirements-before-implementation).
Planning and status checks never start another session.

## Recover an interrupted setup

Exit code **2** calls for reconciliation. Preserve edits and receipts.

- **Before any run attempt**, use only the confirmed short name from the handover
  or project documents. Never search private directories. To preview the matching
  local copy after a session change, run the following without standard input.

  ```text
  python3 -I -B -X utf8 "PAKET/werkzeug/einrichten.py" --fortsetzen KURZNAME
  ```

  Only when the original approval, workspace and contents are verified, repeat
  that command with `--freigabe PRÜFWERT` using the same approval checksum.
  Missing files can be completed only if existing files match exactly. Otherwise
  reconcile the differences and renew agreement where needed. For a missing or
  damaged copy, use the individual recovery steps in skill section 4.
- **Once `laufversuch.json` exists**, the helper will never create another run.
  Check the binding, receipt, full run list, run details, handover, tasks, workers
  and messages under sections 4 and 7. Complete the local mapping only for a
  uniquely verified run. If in doubt, stay read-only. Never delete evidence or
  switch short names to force another attempt.
