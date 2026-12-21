# Orca Engineering Workflow

[Deutsch](paket/LIESMICH.md) · [Download 0.21.0](https://github.com/deruhu/orca-vorgehen/releases/tag/v0.21.0) · [Engineering principles](paket/GRUNDSAETZE.md)

Turn a software idea into a first testable change, or pick up a project someone else started. Tell the lead what you want to keep and what should change. For example,

> Keep the full list of library loans. Let me filter it to show only books that are still out.

The lead checks the existing project and recommends a first step with a way to test it. You see the proposed files, roles, costs and services before approving setup. A separate systems engineering session derives requirements. Another reviewer checks them against your words. Project Overview shows what is still open and who should act next.

Use [Compact Hooks](paket/OPERATIONS.md#compact-hooks) to resume after a long chat is summarized. Preview and enable them separately for Claude Code and Codex under **Process Health**.

## Keep independent work moving

A change to the loan period can hold the due-date calculation while work on an unrelated filter continues. [Map affected parts](paket/OPERATIONS.md#scoped-changes), inspect [local build evidence](paket/OPERATIONS.md#local-build-records) in Roadmap and choose [watch conditions](paket/OPERATIONS.md#hourly-watch) in an active hourly review. Each condition starts off.

## Signal and GitLab

Open **Contact** to review access for direct messages and private issue comments. Each channel is optional and requires a separately running local helper. [Configure or revoke access](paket/CONTACT.md)

## Process Health

Open **Process Health** to see which reports are missing or out of date and who acts next. With an authorized snapshot, a confirmed upgrade requests one check from your current lead if needed. Use **Enable follow-ups** for ongoing requests. They may use AI quota. Turn them off here at any time. The hourly review is optional and separate. [How checks work](paket/OPERATIONS.md#process-health)

## Architecture

**Architecture** opens with logical components. Each arrow points to a required component. Select a component and then a part for interfaces, change impact and evidence. Switching between Function, Logic and Technology keeps the selection. Use **All parts** to return. Older reports without groups open directly on parts. Use **Continue** to have the lead reconcile the structure with the project.

**Roadmap** starts with goals met and the current and next usable releases. Expand a milestone for its checks or a goal for outstanding results. Questions and controls remain in Overview.

Separate sessions normally share one workspace. Before isolating a role for technical reasons, the lead checks for reuse and preserves pre-existing copies and branches.

## Install from the public catalog

Use Orca Desktop 1.4.312 or later with Git. The catalog is public. You can try the demo without an AI account.

1. Open **Plugins → Plugin settings → Catalog sources…** and add the Git URL `https://github.com/deruhu/orca-vorgehen.git` with ref `main`.
2. In **All**, find **Orca Engineering Workflow** by **deruhu**. Review the [permissions](paket/plugin/README.md#permissions) and install it. The trusted worker runs with your local user privileges.
3. Open **Project Overview → Try it → Build the counter**. You should see a proposed assignment without starting an agent or changing your project.

**Already set up?** Click **Project Overview → Continue**. The current lead checks your project, tasks, decisions, roadmap and quality in the same run. Look for the reply in the existing conversation. Use **Your intent or a new session** for a new goal. [Delivery and recovery](paket/plugin/README.md#continue-in-one-click)

Turn on [Work independently](paket/plugin/README.md#work-independently) to let your lead handle routine decisions and keep going. You decide critical or hard-to-reverse matters.

For a project without an Orca run, choose **Set up project** or **Continue**, and optionally enter your intent. Choose an authorized agent and select **Start session**. Claude Code and Codex default to **Chat**. Select **Terminal** if preferred. To continue in an existing session, use [Show prompt to copy](paket/plugin/README.md#chat-or-terminal) without launching another agent.

For a local installation, unpack `orca-vorgehen-0.21.0.zip` from the release. In **Install plugin → Local folder** choose the entire folder containing `orca-plugin.json`. Keep it in place. The [panel guide](paket/plugin/README.md) explains access, task selection and updates.

## Already working on a project?

After updating the plugin, open **Project Overview → Check project version**. Between assignments, review the preview and choose **Switch now** once. Keep working with the same lead in the same chat. You can restore the previous version from this menu. Local Python and Orca are required. If the previous package is missing, the preview discloses a one-time download from GitHub for rollback.

Open a question under **Open questions** to see the recommendation and known impact. Type a reply and select **Send reply to lead**. The question stays open until the lead resolves it. Going back sends nothing. For older reports or uncertain delivery use the existing conversation. Orca gates retain their own decision path. The independent review belongs to a separate reviewer. The open panel checks the approved local snapshot every 30 seconds while idle. It cannot infer past questions from chat history.

## Hourly review

Open **Project Overview → Hourly review** to check the run and preview the reminder. **Enable hourly review** schedules it for 13 minutes past every hour. Your current lead checks new messages, resources, approvals, quotas and the queue. This can use AI quota. Open the same view to see the last recorded result, **Pause** or **Resume**. Updates leave the feature off or paused. Pause before switching project versions.

## Bring your existing project rules

Open the session form to see a local, read-only check of the root `AGENTS.md`. It groups line references by possible conflict, unresolved wording and compatible conventions, then suggests workflow steps to add. Start your chosen agent for the full review. The lead explains exceptions and proposes changes in the setup preview. The original file stays in place. [How the review works](paket/plugin/README.md#project-rules)

## Start with one sentence

The plugin is optional. Give a trusted session the [one-time setup guide](paket/ENTRY.md) from the unpacked ZIP. In a new session, say either

> Follow our standard software development process.

> Arbeite nach unserem üblichen Vorgehen für die Softwareentwicklung.

You can also give a session the [full skill](paket/skills/entwicklung-mit-orca/SKILL.md) directly. Ask for `vorgehen init --plan` to preview setup or `vorgehen stand --lesen` to resume read-only.

## Languages and upgrades

The panel uses German for German Orca locales and English otherwise. The fixed plugin and panel titles stay in English. The lead follows your preferred conversation language. Project documents follow the project's language. English and German templates preserve quoted intent in its original language. Technical commands and file paths stay the same.

A catalog update replaces the plugin. The separately provisioned skill and existing project bindings have their own upgrade steps. Keep the previous package available for bound projects. An existing run stays on its verified version until you approve a project move.

## Tools and checks

Use a configured agent and the local Orca CLI for project work. The helpers use Python 3.8 or later with the standard library. See [guided setup](paket/SETUP.md) and [snapshots, quotas and optional services](paket/OPERATIONS.md). To check a fresh unpacked package with fictional data, run this from its root.

```sh
python3 -I -B -X utf8 optional/selbstprobe.py
```

On Windows you can use `py -3`. The offline check verifies the package files and exercises the helpers. Verify the source separately. The check cannot confirm your provider connection or the behavior of your desktop installation.

## From one MVP to the next

Open **Project Overview → Roadmap** to see agreed goals, coverage, the current and next runnable milestone and the checks for each build. The lead maintains the report and continues within the authorized scope. Without the plugin ask for `vorgehen stand`. [Panel guide](paket/plugin/README.md#roadmap)
