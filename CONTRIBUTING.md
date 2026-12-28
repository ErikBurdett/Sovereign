# Contributing to Sovereign

Fork [Sovereign](https://github.com/ErikBurdett/Sovereign) and clone your fork. Make a branch from `main` and keep each change focused on one player problem. For a larger rule change, an issue with a concrete example is a useful starting point.

Use Node.js 24 or newer and npm. From the repository root run

```sh
npm ci --ignore-scripts
npm run site
npm test
npm exec -- playwright install chromium
npm run check
```

Open `dist/index.html` to play offline. Preview the hosted layout with `python3 -m http.server 4197 --bind 127.0.0.1 --directory site`. Stop the preview with Ctrl+C.

- For modern countries, resources, forces and research, look for redistributable public evidence first. Pin the source, credit it, retain the date and units, document transformations and missing coverage, and mark invented gameplay effects. Keep national estimates separate from fictional provincial geography. Include a repeatable importer and tests for new datasets. Preserve offline play.
- Keep the engine deterministic. Include a test that exercises the same rule for the player and an AI nation. Test restore and checkpoint behavior when changing saves.
- For a UI change, check desktop and phone sizes, keyboard controls and the 2D map. Include comparison captures of the relevant controls.
- For a playable change, add a dated journal entry with labeled images, checks and known limits. Keep previous evidence intact. Regenerate `atelier/space.json` with the build.
- Respect [the credits](CREDITS.md). Use only assets that can be redistributed and document their origin and terms. For dependency changes, review the upstream licenses, run `npm run notices` and include the updated [package notices](THIRD_PARTY_NOTICES.txt) in your pull request. Run `npm run check:licenses` before submitting.
- Leave private saves, command logs, credentials, machine paths and generated builds out of the pull request. Report security issues [privately](SECURITY.md).

Push your branch to your fork and open a pull request against `ErikBurdett/Sovereign:main`. Describe how to reproduce the problem, what changed for players and which checks you ran. Contributions to the original code use the [MIT license](LICENSE).
