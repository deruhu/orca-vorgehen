# Independent requirements review (Abgleich) for [user action]

Work in a separate session as the requirements reviewer. You must have had no part
in writing these requirements. If you contributed, stop and inform the lead.
Read [original wording and source location], [prior decisions],
[current derivation and assumptions] and [authoritative sources]. Work in read-only mode.

1. Trace each statement to the requirements. Is anything missing? Has the goal
   been narrowed, broadened or otherwise changed? Identify the related feature
   that must remain unchanged.
2. Trace each requirement back to a statement or binding source. Which requirements
   lack support? Are assumptions explicit and appropriate to make?
3. Check one expected case and one counterexample. For each open issue, report
   its location, impact and your recommendation. Do not decide product acceptance.

Before reporting, recheck the source identifier supplied by the lead using
`abgleich.py --kennung`. If it differs or evidence is missing, the review stays open.
Send exactly one `worker_done`. Use the exact subject `Abgleich passt` only if evidence
supports both directions and no discrepancy remains. Otherwise use `Abgleich offen`.
In the body, give the results in both directions with source locations, the counterexample
and any open issues. A successful review assignment can uncover a contradiction.
