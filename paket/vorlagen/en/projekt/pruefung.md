# Verification and validation of [version]

## Criteria

[Requirement and source] · [Verbatim intent or reference]
Block delivery for incorrect behavior, risk of data loss or corruption, or missing required functionality.
[Additional agreements and who is responsible for acceptance]

## When intent or requirements are new or have changed

Assign the independent requirements review (Abgleich) to a different role that took no part in writing the requirements.
Check that the requirements cover every statement fully and faithfully.
Trace each requirement to its source and confirm that it applies. Label assumptions.
Record the evidence for the result and any open issues in the handover.
If the underlying material is unchanged, the previous review remains valid.

## Product checks for each version

- **Verification by [uninvolved session].** Compare the result of [action] with [expected result].
  Check the product against the requirements and architecture. Test a counterexample,
  compare a related feature’s behavior with [baseline version] and check that existing data is preserved.
  Prefer a provider other than the one used for implementation. If the project requires separate providers, follow that rule.
- **Validation by [lead].** Work through [user scenario] yourself. Assess [expected benefit].
  If the result falls short, return the requirement to SysEng. A simulation proves only
  what it covers. The project owner has the final say.

## Results

[Version, steps, expected and actual results, evidence and untested cases]
[Finding, impact, severity and responsible role]
[After fixes, perform one focused recheck. Record open issues and the decision.]
