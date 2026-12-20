# Five dice

[Five dice](https://github.com/Marvin-Brouwer/five-dice) is a dice game score sheet built with rooted. It lives in its own repository, not in this monorepo, so it's the one example here that uses rooted the way you would: installed from npm, with nothing from the workspace to lean on.

It started out in another framework and was rebuilt in rooted ([#149](https://github.com/rooted-org/rooted/issues/149)). That rebuild fed back into rooted itself:

- [`createStore.from`](../docs/adr/2026-09-14.store-factory.md) exists because the same "read the first value from storage" helper showed up three times in it.
- [Table records](../docs/learnings/table-records.md) is what its score table ran into: a table row can't be its own component yet without breaking the markup.

Because it lives outside the repo, it isn't built or tested with the rest of the examples, and it can lag behind the latest beta.
