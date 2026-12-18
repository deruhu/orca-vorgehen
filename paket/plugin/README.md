# Project Overview

[Deutsch](LIESMICH.md) · [Install Orca Engineering Workflow](../README.md#install-from-the-public-catalog)

Open **Project Overview** in Orca Desktop. The panel follows Orca's locale. German variants such as `de-CH` show **Projektlage** inside the panel. The catalog name and sidebar title stay in English.

## First use

- **Try it** checks 16 startup files against the packaged checksums. Choose **Build the counter**, inspect the assignment and select **Exit**. This demo uses fictional data and launches no agent.
- **Set up project** starts a conversation about the first useful change. Review the proposed work and choose whether to enable the local snapshot.
- **Continue** also works for a project created outside Orca. Enter what to preserve and what to change in **My intent (optional)**. The agent starts read-only with your intent. Leave it blank to request status and refresh approved measurements and views.

Check the workspace, choose an authorized and installed agent, then select **Start session**. The list includes agents that might be unavailable. A selection expires after five minutes. Canceling or switching projects discards your input. Only starting the session sends the text, up to 1,000 characters, to the agent. Its provider may store it. Enter only information you can share.

Switch to the terminal to continue. Only the lead starts here. Check existing terminals before retrying an unconfirmed start. The worker can identify only sessions it started itself. A terminal opening does not confirm that the agent responded.

## Read the snapshot

Have the lead generate a [local snapshot](../OPERATIONS.md) on the same machine and user account, then select **Reload**. The view shows pending systems engineering work, the independent check against intent, tasks, decisions and available capacity. Missing evidence needs investigation. The lead checks the current sources again before assigning affected work.

Select a ready task and copy the proposal to the lead. Use the reference in brackets to distinguish identical titles. The lead checks eligibility, independence and quotas again. Selection alone never assigns work. A snapshot over 15 minutes old, a future timestamp or missing task or decision data blocks the proposal. Changing projects clears it. Older snapshots can contain German recommendations and warnings. Refresh them using the version bound to that project.

Weekly and short-term usage are percentages. Available and reserved weekly quota use percentage points. Estimated capacity is the number of sessions that could run concurrently until the weekly reset. Missing observations remain unknown.

## Permissions

- `workspace:read` provides metadata about the project, workspace and terminals. The worker uses it to check the selected local project and the sessions it opened.
- `agent:launch` also permits remote starts and session resumption in Orca. This plugin uses it to start your chosen local agent. An agent may transmit project data to its provider and consume quota.
- A `trusted-worker` is a Node process with the current user's privileges. Orca does not restrict its file access to the project. This worker reads specific package files and the aggregate JSON snapshot keyed by the SHA-256 digest of the exact workspace ID. It runs no shell commands, makes no network requests of its own and saves no persistent settings.

## Updates

Orca's **Update plugins automatically** setting applies to catalog installations. For a local folder use a fresh release folder and review the change in Orca. Keep any package used by existing projects available at its verified path. If it is missing, restore the verified version before resuming. See [standalone skill updates](../ENTRY.md).

To check the unpacked plugin with a full Orca CLI, run these commands from the package root.

```sh
orca plugin test . --json
orca plugin check . --json
orca plugin validate . --json
orca plugin inspect . --json
```
