# rubiks_patterns

RubikPattern: a collection of Rubik's cube patterns played on a 3D cube in the
browser. Pick a pattern and press Move to play it a turn at a time. Patterns
come from an APIfy API; the cube engine is a TypeScript port of HTML5 Rubik.
Sinatra on Ruby 4.0. One of the APIfy apps (github.com/apifyapps). The APIfy
API (apify.heroku.com) is offline, so use the mock patterns when running or
testing.

## Commands

```sh
bundle install && npm install
npm run build                            # TypeScript -> public/javascripts, Bootstrap -> public/vendor
PATTERNS_SOURCE=mock bundle exec rackup  # http://localhost:9292 on mock patterns
npm run typecheck
npm test                                 # cube rules and pattern parsing (node:test)
bundle exec rake test                    # Sinatra routes
```

`PATTERNS_SOURCE`: unset or `apify` for the original API, `mock` for `data/rubiks_cube_patterns.json`, any other value is used as the URL.

## Layout

- `app.rb`, `config.rb`, `config.ru`: the Sinatra app
- `src/cube/`: the cube engine (port of HTML5 Rubik without YUI); `src/patterns.ts`, `src/jsonp.ts`, `src/app.ts`: pattern loading and page wiring
- `data/`: mock patterns in APIfy's shape (see `data/README.md`)
- `scripts/copy-vendor.ts`: copies Bootstrap into `public/vendor`
- `views/`: templates; `test/`: Ruby and TypeScript tests

## Conventions

- `public/javascripts/` and `public/vendor/` are build output; never commit them.
- The cube port keeps the original behaviour, quirks included.
- Keep mock data in the same shape as the APIfy API so the app works against either.

<!-- agentic-engineering:skills:start (managed by apify-commons/agentic-engineering-setup.sh) -->
## Agent skills

Skills live in `.agents/skills`, and `.claude/skills` is a symlink to it.
`.agents/skills.yaml` lists them: the pstack skills (start with `poteto-mode`,
which picks the right workflow for a task), the `pdlc-*` product development
skills, and `ponytail-review` for reviewing a change before a PR.

The skills come from git repos pinned as submodules in `.agents/skills-repos`,
which `git clone --recurse-submodules` leaves out. After cloning, and after editing `.agents/skills.yaml`, run
`.agents/install-skills.sh`. Don't edit files under `.agents/skills-repos`:
change a source's `ref` in `.agents/skills.yaml` instead. A skill made for this
repo alone goes in `.agents/skills/<name>/SKILL.md` as a normal folder.
Skills that need per-repo settings (the `pdlc-*` skills) keep them under
`config:` in `.agents/skills.yaml`, which is committed.
<!-- agentic-engineering:skills:end -->
