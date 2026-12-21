# Project Overview

[Deutsch](LIESMICH.md) · [Install Orca Engineering Workflow](../README.md#install-from-the-public-catalog)

Open **Project Overview** in Orca Desktop. The panel follows Orca's locale. German variants such as `de-CH` show **Projektlage** inside the panel. The catalog name and sidebar title stay in English.

## Process Health

Open **Process Health** to see which reports are missing or out of date and who acts next. With an authorized snapshot, a confirmed upgrade requests one check from your current lead if needed. Use **Enable follow-ups** for ongoing requests. They may use AI quota. Turn them off here at any time. The hourly review is optional and separate. [How checks work](../OPERATIONS.md#process-health)

## Architecture

**Architecture** opens with logical components. Each arrow points to a required component. Select a component and then a part for interfaces, change impact and evidence. Switching between Function, Logic and Technology keeps the selection. Use **All parts** to return. Older reports without groups open directly on parts. Use **Continue** to have the lead reconcile the structure with the project.

**Roadmap** starts with goals met and the current and next usable releases. Expand a milestone for its checks or a goal for outstanding results. Questions and controls remain in Overview.

Separate sessions normally share one workspace. Before isolating a role for technical reasons, the lead checks for reuse and preserves pre-existing copies and branches.

Use **Continue** to have the lead refresh the agreed model in the approved local snapshot, then reload. The optional [SysML v2 exchange](../OPERATIONS.md#local-sysml-v2-exchange) covers flat parts and dependencies. No extra software is required for the tab.

## Work independently

Turn on **Work independently** in Project Overview. The current lead receives a request to continue within scope, revisits open questions individually and records reasons for routine decisions. The lead can choose a sort order, for example. You decide anything critical, hard to reverse or reserved for you. Independent work continues. Switching off ends the delegation from the next step. Ongoing work, prior approvals, reviews, acceptance and schedules stay in place.

The switch starts off. It needs project package 0.15.0 or later. Use **Check project version** if needed. The choice is local to this run. It lies dormant on earlier versions and applies again on return.

A temporary sender terminal may appear. Work can consume AI quota. Saving, queuing and delivery are separate from the lead’s reply. If needed, reopen the same conversation and ask the lead to check mail and the setting. You can also ask the lead there to turn independent work on or off. Select **Reload** to see a change made in chat.

## Continue in one click

In a configured project, click **Continue**. Look for the lead's answer in the existing conversation. The lead checks assignments, decisions, hourly review and next steps, and updates the roadmap and quality report in the approved local snapshot. No new agent, run, schedule or migration. To describe a change, select **Your intent or a new session** instead.

The local worker uses Python and Orca on macOS or Linux to verify the workspace, package, run and lead generation. A temporary sender terminal may briefly appear. It sends a fixed request to the run inbox. The lead can use AI quota. Use **Check delivery** to check the inbox without resending. A private receipt in `weiter.json` prevents repeat requests for one minute and while the request is confirmed pending. Reloading the snapshot never resends. A delivery receipt only confirms arrival. If mail is pending after restart, open the same lead conversation and ask the lead to check mail. If delivery is unclear, check there before using the provided text once. Only use a new session to inspect status if you cannot recover the previous one. Leadership needs a confirmed handover.

A verified 0.13.0 package still works at its bound location. For an older or missing version, use **Check project version**. Without local Python or a supported CLI use the supplied text in the same conversation.

## Project files found

Click **Continue** to request the first approved snapshot. The idle panel refreshes automatically. You can also select **Reload**. Reload only reads the local state. You do not need to start setup again.

When no snapshot exists, the worker checks the file type of `koordination/projekt.json` in the selected local workspace without reading its contents. Finding this file does not confirm a run. A valid snapshot takes priority.

## Already working on a project?

After updating the plugin, open **Project Overview → Check project version**. Between assignments, review the preview and choose **Switch now** once. Keep working with the same lead in the same chat. You can restore the previous version from this menu. Local Python and Orca are required. If the previous package is missing, the preview discloses a one-time download from GitHub for rollback.

Open a question under **Open questions** to see the recommendation and known impact. Type a reply and select **Send reply to lead**. The question stays open until the lead resolves it. Going back sends nothing. For older reports or uncertain delivery use the existing conversation. Orca gates retain their own decision path. The independent review belongs to a separate reviewer. The open panel checks the approved local snapshot every 30 seconds while idle. It cannot infer past questions from chat history.

## Hourly review

Open **Project Overview → Hourly review** to check the run and preview the reminder. **Enable hourly review** schedules it for 13 minutes past every hour. Your current lead checks new messages, resources, approvals, quotas and the queue. This can use AI quota. Open the same view to see the last recorded result, **Pause** or **Resume**. Updates leave the feature off or paused. Pause before switching project versions.

## First use

- **Try it** checks startup files against the packaged checksums. Choose **Build the counter**, inspect the assignment and select **Exit**. This demo uses fictional data and launches no agent.
- **Set up project** starts a conversation about the first useful change. Review the proposed work and choose whether to enable the local snapshot.
- **Continue** also works for a project created outside Orca. Enter what to preserve and what to change in **My intent (optional)**. The agent starts read-only with your intent. Leave it blank to request status and refresh approved measurements and views.

Check the workspace, choose an authorized and installed agent, then select **Start session**. The list includes agents that might be unavailable. A selection expires after five minutes. Canceling or switching projects discards your input. Only starting the session sends the text, up to 10,000 characters, to the agent. Its provider may store it. Enter only information you can share.

## Chat or terminal

Select Claude Code or Codex. **Start as** defaults to **Chat**. The plugin checks that Orca recorded the prompt in the selected local project. Look in the chat for the agent’s reply. Other agents start in a terminal.

- **Chat unavailable** · Open a chat for that agent directly in Orca. Check for chat runtime installation or sign-in prompts.
- **Terminal opened** · You can choose Terminal for either agent. Orca may also fall back to a terminal. Check for a pending confirmation. If the prompt is already in the input, review and submit it once.
- **Missing prompt** · Check existing chats and terminals first. Select **Show prompt to copy**. Check the project path and paste the full text once into the agent’s empty input in the same project. Never paste into a shell. Showing the prompt launches and sends nothing. You can also use this before launch for an existing chat. The preview expires after five minutes. Switching projects or reloading discards the input.

The Orca 1.4.312 plugin API opens a terminal. For **Chat**, the worker uses the desktop app’s local CLI on macOS or Linux. It verifies the workspace ID and path before requesting `agent launch --surface chat --focus`. For **Terminal**, the worker uses the same CLI with `--surface terminal` when the entire prompt including instructions exceeds 4,096 UTF-16 units. The prompt may appear as an argument in local process lists. For sensitive material, use manual handover and check provider permissions. Without a supported CLI, including on Windows, use manual handover for long prompts. Shorter prompts can use **Terminal** directly. The plugin never automatically retries. It blocks duplicate launches for five minutes after a confirmed chat and cannot detect sessions opened manually.

## Project rules

The session form checks the root `AGENTS.md` locally before launching a session. The worker reads only that fixed project file for this check, a regular UTF-8 file up to 1 MiB without links. The panel receives categories and up to twelve line references per group plus a count of remaining lines. The worker sends the file digest with the start instructions. It never includes the contents of the file in the launch request. The chosen agent will read the file and may share its contents with its provider.

German and English text patterns cover approval, separate SysEng, requirements alignment, independent product verification, validation, existing design, writing responsibilities and handover. Unknown wording, examples and exceptions need interpretation. Missing matches suggest areas to review. The lead checks all rules in context and shows recommendations in one preview with setup. Narrow the plan before approval if needed. The original stays unchanged by default. Unresolved issues hold up affected work. If the file changes, reopen the preview.

The limit counts Unicode code points. You can edit an overlong draft in place. For a brief over 10,000 characters, reference an authorized project document or continue in the conversation.

## Read the snapshot

Have the lead generate a [local snapshot](../OPERATIONS.md) on the same machine and user account, then select **Reload**. The view shows pending systems engineering work, the independent check against intent, tasks, decisions and available capacity. Missing evidence needs investigation. The lead checks the current sources again before assigning affected work.

Select a ready task and copy the proposal to the lead. Use the reference in brackets to distinguish identical titles. The lead checks eligibility, independence and quotas again. Selection alone never assigns work. A snapshot over 15 minutes old, a future timestamp or missing task or decision data blocks the proposal. Changing projects clears it. Older snapshots can contain German recommendations and warnings. Refresh them using the version bound to that project.

Weekly and short-term usage are percentages. Available and reserved weekly quota use percentage points. Estimated capacity is the number of sessions that could run concurrently until the weekly reset. Missing observations remain unknown.

## Permissions

- `workspace:read` provides metadata about the project, workspace and terminals. The worker uses it to check the selected local project and the sessions it opened.
- `agent:launch` also permits remote starts and session resumption in Orca. This plugin uses it to start your chosen local agent. An agent may transmit project data to its provider and consume quota.
- A `trusted-worker` is a Node process with the current user's privileges. Orca does not restrict its file access to the project. This worker reads specific package files, the root AGENTS.md during preview and launch, and the aggregate JSON snapshot keyed by the SHA-256 digest of the exact workspace ID. The project switch also runs local Python and Orca directly, updates the approved binding and can fetch a missing previous release from GitHub after approval.

## Updates

Orca's **Update plugins automatically** setting applies to catalog installations. For a local folder use a fresh release folder and review the change in Orca. Keep any package used by existing projects available at its verified path. If it is missing, review the recovery download in the switch preview. See [standalone skill updates](../ENTRY.md).

To check the unpacked plugin with a full Orca CLI, run these commands from the package root.

```sh
orca plugin test . --json
orca plugin check . --json
orca plugin validate . --json
orca plugin inspect . --json
```

## Roadmap

Open **Project Overview → Roadmap**. The lead reports current and next MVP, who acts next, verified goals and what is missing. Expand the review history to see earlier builds and corrections. Findings and pending owner acceptance appear separately. A goal with several contributions counts once all of them are complete. Unassigned goals stay in the total.

For an existing run, switch the project version first. The lead can bring existing evidence into the [first report](../OPERATIONS.md#roadmap-reports) at the next status check. Old snapshots without a report show no score. The report time can differ from the snapshot time. The tab shows the last report date and warns when the snapshot is stale. The tab reads the same local snapshot and uses no extra permissions.
