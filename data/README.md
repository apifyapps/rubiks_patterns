# Mock data

`rubiks_cube_patterns.json` stands in for the APIfy API the app was built on
(`http://apify.heroku.com/api/rubiks_cube_patterns.json`), which is offline
now that apify.heroku.com no longer answers. It has the same shape: a list of
`{"pattern": ...}` objects alternating pattern name and moves. The app serves
it as JSONP at `/mock/rubiks_cube_patterns.json`, wrapped in a JSON string
exactly as APIfy did.

Run the app against it with `PATTERNS_SOURCE=mock bundle exec rackup`.

The move sequences are public pattern recipes taken from:

- [List of pretty patterns](https://www.speedsolving.com/wiki/index.php/List_of_pretty_patterns),
  Speedsolving.com wiki (CC BY-SA 4.0): Checkerboard, Superflip,
  Speedsolving.com Logo.
- [Pretty Rubik's Cube Patterns With Algorithms](https://ruwix.com/the-rubiks-cube/rubiks-cube-patterns-algorithms),
  Ruwix (patterns sent in by readers): Perpendicular Lines, The Cyclone,
  Cata's Serpent, Diagonal Minority Cross, Four Spots.

The Superflip moves are split over two lines, as scraped data often was, and
the last pattern uses slice moves the cube can't play (playback stops at its
first move, as the app always did), so the app's handling of both is
exercised.
