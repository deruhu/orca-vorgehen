# Independent product verification for [user action]

Delivery [date and delivered version] · Baseline [original version] · Lead [contact]
Verifier [uninvolved session] · Existing workspace [path and verified build, technical exceptions under section 6] · Report [location]

## Basis for verification

[Requirements, architecture, authoritative sources, implementation assignment and reasons to block delivery]
[Permitted test data and tools, write boundaries and excluded services]

## Verify the product

1. Confirm the delivered version. Keep the version under test unchanged.
2. Derive the expected results independently from the sources.
3. Launch the product using [launch instructions]. Perform [user action] and test a counterexample of your own.
4. Compare [related feature] with the baseline version. Check that existing data is preserved.
5. For each finding, give the steps, expected and actual results, impact and evidence.
   Assess it against [reasons to block delivery]. Distinguish untested cases from those that passed.

Leave the product unchanged. The project owner decides whether to accept it.

## Reporting

Send questions to the lead as `question`. Use `reply` to answer.
Send exactly one `worker_done` with the number of blockers, the most important finding and what remains.
