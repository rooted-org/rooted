<!--
	Short summary: what changed and why. Three sentences is plenty.
	What the diff already shows doesn't belong here.

	+-------------------------------------------------------------+
	|  NOTE: only work on an issue that's assigned to you.        |
	|  Not assigned yet? Ask on the issue first and wait.         |
	|  Assigned issues, and issues with an open PR, are taken.    |
	+-------------------------------------------------------------+

	Read these before opening a PR:
	- Contribution guide: ../CONTRIBUTING.md (see "Picking up an issue")
	- PR guide: ../docs/contributing/pull-requests.md
-->

<!-- Pull request for ... -->

## Definition Of Done

<!-- Tick items that apply. Items that don't apply also get ticked.
     The list is for the reviewer's benefit, not for compliance.
     See: docs/contributing/pull-requests.md -->

- [ ] Meets acceptance criteria of story / Fixed bug
- [ ] Added new tests
- [ ] All tests pass (`pnpm test`)
- [ ] Checked regression
  - Build passes
  - Tests still pass
  - Linting still passes
  - Chunking still works as expected, \
    _all async components in `**/_routes.mts` should only load when the corresponding route is visited._
  - The example app still functions
- [ ] Updated documentation
  - TSDoc added/updated for any changed public APIs
  - Docs updated if behavior changed (files under `docs/`)
