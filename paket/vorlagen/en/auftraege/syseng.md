# SysEng requirements analysis for [user action]

As of [date and version] · SysEng [assignee] · Lead [contact]
Workspace [read boundaries] · Deliverable [location] · Limits [permissions and exclusions]

## Context and sources

[Exact wording, source location and pending decision]
[Authoritative sources with version and section]

## What the decision requires

1. Use the existing work to show what [person] can already do. Identify the gap.
2. Distinguish binding instructions, assumptions and recommendations.
3. Describe the general approach and how it affects related cases.
4. Derive a testable requirement and define the first useful delivery.
5. Specify an expected case and a counterexample with inputs and expected results for each.

Do not implement anything. Flag missing evidence and pending decisions.

## Reporting

Send questions to the lead as `question`. Use `reply` to answer.
Send exactly one `worker_done`. Include your recommendation, evidence and open question.

## Handover to another role

Work in a dedicated SysEng session separate from the lead, implementer and product verifier.
Read the latest derivation. Update the affected requirements in the agreed scope document
or designated supplement. Preserve earlier decisions and original source material.
After your final change, check the source identifier with `abgleich.py --kennung` in the
exact project directory. Use the entire output line `SysEng …` as the subject of your
single completion message. Include the derivation, source locations, assumptions and
open issues in the body. Leave the independent requirements review (Abgleich) open.
You cannot independently confirm a requirement you wrote.
