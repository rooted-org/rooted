# Contributing to rooted

Thank you for your interest in contributing! This document covers everything you need to get set up and submit a quality pull request.


## Contents

- [Code of conduct](#code-of-conduct)
- [Getting started](#getting-started)
- [Project structure](#project-structure)
- [Development workflow](#development-workflow)
- [Coding standards](#coding-standards)
  - [Naming](#naming)
- [Testing](#testing)
- [Commit messages](#commit-messages)
- [Picking up an issue](#picking-up-an-issue)
- [Submitting a pull request](#submitting-a-pull-request)
- [Reporting bugs](#reporting-bugs)


## Code of conduct

Be respectful and constructive. Harassment, discrimination, or dismissive communication of any kind will not be tolerated.


## Getting started

### Prerequisites

| Tool | Version |
|------|---------|
| Node | ≥ 22.0.0 |
| pnpm | ≥ 10.0.0 |
| Git  | any recent version |

### Setup

```sh
git clone https://github.com/rooted-org/rooted.git
cd rooted
pnpm install
```

Verify everything works:

```sh
pnpm test        # run the test suite
pnpm build       # build all packages
```


## Project structure

```
rooted/
├── packages/
│   ├── components/   # @rooted/components — component system
│   ├── router/       # @rooted/router     — routing + Vite plugin
│   └── util/         # @rooted/util       — internal utilities
├── example/          # example Vite app (demonstrates all features)
├── docs/             # markdown guides
├── CONTRIBUTING.md   # this file
└── package.json      # monorepo root (scripts, devDependencies)
```

Each package under `packages/` is a standalone npm package with its own `package.json`, `tsup.config.mts`, and `src/` directory.


## Development workflow

### Watch mode

Start all packages in watch mode (rebuilds on change), and start vite in the main example app:

```sh
pnpm dev
```

### Working on a single package

```sh
cd packages/components
pnpm watch
```

### Building

```sh
pnpm build   # build everything
```

Or build a single package:

```sh
cd packages/router
pnpm build
```


## Coding standards

### TypeScript

- Target: `ES2022` with `"moduleResolution": "bundler"`.
- Use `.mts` file extensions for ESM source files.
- All public APIs must have **TSDoc** comments — see existing source files for the style convention.
- Prefer explicit types on exported functions and types.
- Do not use `any` except in internal glue code where the type is structurally constrained elsewhere.

### Linting

The project uses [oxlint](https://oxc.rs/docs/guide/usage/linter), not ESLint. The config lives in `.repo/config/oxlint/`, including a few custom rules. After oxlint, the same script checks every package's `package.json` (publish registry, and that everything `exports` points at is in `files`).

```sh
pnpm lint         # lint and auto-fix
pnpm lint:nofix   # lint without auto-fix (what CI runs)
```

Always run these from the repository root. Calling `oxlint` directly skips the config and the ignore file, so you'll get errors from files that are meant to be skipped.

All linting must pass before a PR is merged.

### Naming

Prefer full, descriptive names over abbreviations in all code — including documentation examples, tests, and library source.

```ts
// ❌ abbreviated
const btn = append('button', { textContent: 'Submit' })
catch (err) { ... }
const el = document.getElementById('app')

// ✅ full names
const button = append('button', { textContent: 'Submit' })
catch (error) { ... }
const rootElement = document.getElementById('app')
```

**Exception:** the `#app` HTML id is a widely-recognised convention and may be used as-is in selectors and HTML markup.

If you find an abbreviation in the codebase that you believe should become an additional exception, open an issue or PR for discussion before using it.

### Style

- Tabs for indentation.
- Single quotes for strings.
- No semicolons (TypeScript ASI-safe code).
- Keep functions small and focused; avoid deep nesting.
- Prefer `const` and immutability; use `Object.freeze` for public API objects.


## Testing

Tests live in `packages/*/tests/` (and `tooling/*/tests/`) and use [vitest](https://vitest.dev/).

```sh
pnpm test          # run once
pnpm test:watch    # re-run on change
```

### Writing tests

- Co-locate test files with the package they test (`packages/<pkg>/tests/`, or `tooling/<name>/tests/` for the repo's own tooling).
- `.test.ts` is a unit test. `.spec.ts` is a functional test, one that describes behaviour rather than checking a unit in isolation. Both run.
- Tests run in [happy-dom](https://github.com/capricorn86/happy-dom), which is more forgiving than a browser in places (it mutes a video from the attribute alone, and takes any `dataset` key). When a behaviour has to hold in a real browser, name the file `*.browser.spec.ts` (or `*.browser.test.ts`) and it runs in headless Chromium instead. The first run needs the browser: `pnpm exec playwright install chromium`.
- Test the public API surface — avoid testing private internals.
- Each meaningful behaviour should have its own `test()` block with a descriptive name.
- If you add a new feature or fix a bug, add or update tests to cover it.
- Tests are type checked by `pnpm typecheck`, same as the source. A type error in a test fails CI, and a `@ts-expect-error` that no longer has an error to expect fails it too, which makes it a fine way to test that something doesn't compile.

### Unit tests

This section is about `.test.ts` files. Structure the body of a unit test as **arrange, act, assert**, and label the three parts with comments:

```ts
test('falls back to the default locale when the entry is missing', async () => {
    // Arrange
    const localization = configure()
    visit('/nl-NL/about/')

    // Act
    const result = await localization.branch(loaders)

    // Assert
    expect(result).toBe('english')
})
```

Arrange sets up whatever the test needs. Act is the single call being tested. Assert checks what came back.
The value of the split is mostly in Act: if a test needs two of them, it's usually two tests,
and if you can't point at one, the test probably isn't testing anything specific.
See Bill Wake's [3A – Arrange, Act, Assert](https://xp123.com/3a-arrange-act-assert/), which named the pattern.

Leave off a label that doesn't apply rather than inventing something to put under it.
Plenty of tests have nothing to arrange, and a test that only checks ambient state has nothing to act on either.

### Coverage expectations

There is no enforced coverage threshold, but PRs that reduce meaningful coverage without justification will be asked to add tests.

### Type checked docs examples

A docs code block fenced as ` ```ts twoslash ` is type checked when the docs build, and `pnpm docs:build` fails if it doesn't compile. CI runs it. It resolves `@rooted/*` imports through their `source` export condition, so a package a block imports needs one, or it gets checked against a stale `dist` (or fails to resolve when nothing is built). On the site, every name in such a block shows its type on hover, like in an editor.

Put `// ^?` under a name to show its type under the line, the way the [routing guide](./docs/guide/routing.md) does for route tokens. Setup a reader doesn't need to see, like a stand-in component, goes above a `// ---cut---` line, which hides everything before it.

A few limits, so you don't lose an afternoon to them:

- Each block compiles on its own, so it needs its own imports, above the cut if they'd only be noise.
- Twoslash doesn't handle `.mts` file names in its virtual files (`// @filename:`). To show an import from a `_routes.mts` the way an app would write it, name the hidden virtual file `_routes.mts.ts`. TypeScript finds it for `import ... from './_routes.mts'`, and the name stays above `// ---cut---` where nobody sees it. See the child route example in `docs/guide/routing.md`.
- A long `// ^?` answer wraps inside its box. Querying a called generic function (like `href.for`) prints its whole instantiated signature, so query the value you pass in instead.


## Commit messages

Follow [Conventional Commits](https://www.conventionalcommits.org/):

```
<type>(<scope>): <short summary>

[optional body]

[optional footer]
```

Common types:

| Type | When to use |
|------|------------|
| `feat` | New feature |
| `fix` | Bug fix |
| `docs` | Documentation only |
| `test` | Adding or updating tests |
| `chore` | Build scripts, dependencies, tooling |
| `ci` | CI/CD configuration |
| `perf` | Performance improvement |
| `revert` | Reverting a previous commit |

> **Note:** `refactor` is not used in this project. If a code change has no observable behaviour change use `chore`; if it does have one, use one of the other appropriate option.

Examples:

```
feat(router): add support for optional path segments
fix(components): prevent duplicate style injection on hot reload
docs: add elements guide for RootedElement
```

Keep the summary under 72 characters. Use the body to explain **why**, not **what** (the diff already shows what changed).

### The PR title

Pull requests are squash merged, and the PR title becomes the header of that one commit. So the title has to cover everything its commits do, or the release and the release notes lose it. CI checks two things:

- If any commit is breaking (`feat!:` or a `BREAKING CHANGE:` footer), the title needs a `!` too. A `BREAKING CHANGE:` footer in the PR description doesn't count, use the `!`.
- The title's type has to rank at least as high as every commit's: `feat`, then `fix` and `perf`, then the rest (`docs`, `chore`, `test`, `ci`, `revert`), which release nothing and rank the same. A `docs` PR with a `feat` commit in it is a `feat` PR, a `chore` PR with a `docs` commit is fine.

A title that ranks higher than its commits is fine. Merge commits and commits that aren't conventional (`fixup!`) are skipped.


## Picking up an issue

Before you start on an issue, check that nobody else already has:

- **Is it assigned?** An assigned issue is taken, whoever it's assigned to. Maintainers assign issues to themselves for work they've planned, so an assignee doesn't mean someone forgot to unassign.
- **Is there an open PR for it?** Look at the issue's "Development" sidebar and the timeline for linked pull requests, and [search the open PRs](https://github.com/rooted-org/rooted/pulls?q=is%3Apr+is%3Aopen) for the issue number. Not every PR links its issue properly, so do both.

If it's free, comment on the issue that you'd like to take it, and wait until it's assigned to you before you start. That's a short wait compared to writing a PR that duplicates someone else's.

If an assigned issue has gone quiet for a while, ask on the issue instead of starting in parallel.

Small fixes like a typo don't need an issue first. Anything bigger does, so there's something to assign.


## Submitting a pull request

1. **Fork** the repository and create a branch from `main`:

   ```sh
   git checkout -b feat/my-feature
   ```

2. **Make your changes** — keep them focused. One logical change per PR.

3. **Run the full check suite** before pushing:

   ```sh
   pnpm lint
   pnpm test
   pnpm build
   ```

4. **Push** and open a pull request against `main`.

5. Fill in the PR template:
   - Describe what changed and why.
   - Link any related issues (`Closes #123`).
   - Note any breaking changes.

6. A maintainer will review the PR. Address feedback promptly; PRs with no activity for 30 days may be closed.

### PR checklist

You can check them if not applicable.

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

> [!NOTE] Other requirements
>
> - Commit messages follow [Conventional Commits](#commit-messages)


## Reporting bugs

Open a [GitHub issue](https://github.com/rooted-org/rooted/issues/new/choose) and include:

- A minimal reproduction (code snippet or link to a StackBlitz/CodeSandbox).
- Expected vs. actual behaviour.
- Browser name and version (for runtime bugs).
- Node version (`node -v`) and pnpm version (`pnpm -v`).

Feature requests are welcome too. Describe the use case clearly so the maintainers can evaluate fit and priority. If the idea isn't settled yet, start in [Discussions, Ideas](https://github.com/rooted-org/rooted/discussions/categories/ideas) instead.

Questions go to [Discussions, Q&A](https://github.com/rooted-org/rooted/discussions/categories/q-a), not issues.
