# RubikPattern

RubikPattern is a collection of Rubik's cube patterns built using
http://html5rubik.com/ and http://apify.heroku.com/resources/

Pick a pattern and press **Move** to play it one turn at a time on the 3D cube.
**Reset** plays the turns back, **Rotate** (or the R key) lets the next drag
turn the whole cube on a desktop, and two fingers rotate it on touch screens.
Swiping across a row of stickers turns that slice.

## Running it

Needs Ruby 4.0 (see `.ruby-version`) and Node 22.18 or later.

```sh
bundle install
npm install
npm run build              # TypeScript -> public/javascripts, Bootstrap -> public/vendor
bundle exec rackup         # http://localhost:9292
```

### Where the patterns come from

The browser loads the patterns as JSONP from the URL in `PATTERNS_SOURCE`:

- unset or `apify`: the original APIfy API,
  `http://apify.heroku.com/api/rubiks_cube_patterns.json`. This host no
  longer answers, so the pattern list stays empty.
- `mock`: the bundled mock data in `data/rubiks_cube_patterns.json`
  (see `data/README.md`), served in the same shape APIfy used.
- any other value: used as the URL, for a replacement source that answers
  the same way.

```sh
PATTERNS_SOURCE=mock bundle exec rackup
```

## Tests

```sh
npm run typecheck
npm test                   # cube rules and pattern parsing (node:test)
bundle exec rake test      # Sinatra routes (minitest + rack-test)
```

The cube engine in `src/cube/` is a TypeScript port of HTML5 Rubik by
[@diervo](https://twitter.com/diervo), without its YUI dependency. The port
keeps the app's behaviour as it was, quirks included.
