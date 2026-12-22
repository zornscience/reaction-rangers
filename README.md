# Reaction Rangers (working title)

A chemistry basics arcade game from [ZornScience](https://zornscience.org), starring Mr. Zorn. English and Mexican Spanish, keyboard and touch, no login. Progress stays in the browser's localStorage and nothing is sent anywhere.

It looks like a 16-bit console game: layered pixel art, a small palette and a pixel font for titles, buttons, counts and symbols. Superscripts and subscripts are still real `<sup>` and `<sub>`, and explanations longer than a line use the device's own font so they stay easy to read.

The built game is an installable app. Served over HTTPS (or from this computer), Chrome offers to install it on a Chromebook, laptop or Android phone, and Safari adds it with Share, Add to Home Screen. After the first visit it opens with no connection.

This is a prototype of the first mode, **Atom Builder Arcade**.

## Play it on your computer

You need Node.js 20.19 or newer (22.12 or newer on the 22 line).

```bash
npm install
npm run play
```

Open http://127.0.0.1:4173/zornscience/reaction-rangers/. Add `?lang=es` for Spanish. For a phone on the same Wi-Fi, run `npm run preview:lan` after a build and type in the address it prints.

## Rules

The Entropy Gremlin has scrambled the periodic table. Catch falling protons, neutrons and electrons to build each target, then press Check.

- The game never shows the counts a target needs. The student works them out and decides when the atom is done.
- A wrong check costs one of three hearts and explains the most likely mistake. The first miss gives the rule with this target's numbers. A second miss works it out.
- Extra catches can be put back at no cost.
- Louie, Mr. Zorn's dog, follows along, brings the hint after a wrong check and barks at a streak. Louie never touches a particle or a spark.
- Sparks knock off one electron. In the ion stage that is how a cation forms.
- Planning time is not counted. The clock starts at the first move, and it only matters for the personal best. Slow speed earns XP but no best time.

| Stage | Targets | Lesson |
| --- | --- | --- |
| 1 Neutral atoms | H to O | Atomic Structure |
| 2 Isotopes | hyphen notation, such as carbon-14 | Average Atomic Mass |
| 3 Ions | starts from a neutral atom with a locked nucleus | Ions |
| 4 Nuclide symbols | atoms and ions built from nothing | Ions, Average Atomic Mass |

| Action | Keyboard | Touch |
| --- | --- | --- |
| Move | Arrow keys, or A and D | Arrow buttons (slide between them) |
| Jump | Space, W or Up | Jump button |
| Check the atom | Enter | Check |
| Remove a proton, neutron or electron | 1, 2, 3 | Tap its counter |
| Pause, sound | P, M | Pause button, menu |

## Where things are

- `src/config.ts`: the game's name, in one place.
- `src/chem.ts`: elements, stages, targets and the check. No display code.
- `src/sim.ts`: the arena in fixed 1/60 s steps. `src/run.ts`: one attempt at a stage.
- `src/progress.ts`: XP, unlocks, cards, best times.
- `src/strings.ts`: every word, in both languages. Spanish follows the ZornScience Style Kit.
- `src/art.ts`, `src/louie.ts`, `src/backdrop.ts`, `src/icons.ts`: characters and particles, Louie, the layered lab, and the small icons.
- `src/audio.ts`: synthesized sound.
- `src/sw.js`, `vite.config.ts`: the offline copy and the app manifest.
- `src/main.ts`: menu, cards, input.

## Check it

| Command | What it does |
| --- | --- |
| `npm test` | Chemistry, strings, saves, and a scripted player that builds every target at both arena sizes |
| `npm run e2e` | Plays the built game in Chromium with real key presses and emulated touches (about 2 minutes). Needs `npx playwright install chromium` once |

The clock, input and font code, the preview server and Mr. Zorn's body pose sheet come from [ZornScience: The Video Game](https://github.com/zornscience/zornscience-the-video-game).

Mr. Zorn's face, navy polo recolor, clear safety lenses and Louie's eight pixel-art poses were drawn from Nick's photo references. The same sprites are used on the menu, in the arena and on the feedback cards, with the lab coat and goggles still customizable.

The font is Jersey 15 by the Soft Type Project Authors, under the [SIL Open Font License](public/jersey-15-license.txt).

Code: [MIT](LICENSE). Art, text and other content: [CC BY-NC-SA 4.0](LICENSE-CONTENT.md).
