# Reaction Rangers (working title)

A chemistry basics arcade game from [ZornScience](https://zornscience.org), starring Mr. Zorn. English and Mexican Spanish, keyboard and touch, no login. Progress stays in the browser's localStorage and nothing is sent anywhere.

It looks like a 16-bit console game: layered pixel art, a small palette and a pixel font for titles, buttons, counts and symbols. Superscripts and subscripts are still real `<sup>` and `<sub>`, and explanations longer than a line use the device's own font so they stay easy to read.

The built game is an installable app. Served over HTTPS (or from this computer), Chrome offers to install it on a Chromebook, laptop or Android phone, and Safari adds it with Share, Add to Home Screen. After the first visit it opens with no connection.

This is a prototype with two worlds, chosen on the menu: **Atom City** (Atom Builder Arcade) and **Ion Harbor** (Formula Blaster). XP, coats and goggles are shared.

## Play it on your computer

You need Node.js 20.19 or newer (22.12 or newer on the 22 line).

```bash
npm install
npm run play
```

Open http://127.0.0.1:4173/zornscience/reaction-rangers/. Add `?lang=es` for Spanish and `?world=harbor` to open Ion Harbor directly. For a phone on the same Wi-Fi, run `npm run preview:lan` after a build and type in the address it prints.

## Test page

An unlisted copy for trying the game on real devices. Once published, it is at https://zornscience.github.io/reaction-rangers/. Anyone with the address can open it, and its menu says it is a test version.

- Publish: Actions > Publish test page > Run workflow, on `main`. Nothing is published by a merge. It needs Settings > Pages > Source set to "GitHub Actions" first.
- Search engines are told to stay out by the `noindex` tag in `index.html`. There is no `robots.txt`: crawlers read it only at the root of the domain, which this repository does not control, and blocking the page there would hide the tag from them.
- Saves belong to the web address. Progress made on the test page does not move to another address.
- The same build on your computer: `npm run build:testpage`, then `node scripts/serve.mjs --dir dist-testpage --base /reaction-rangers/`.

## Atom City: Atom Builder Arcade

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

## Ion Harbor: Formula Blaster

The Gremlin has locked every crate in the harbor. Each crate shows the name of an ionic compound. Hook its cation and its anion from the two rows of drifting ions, in the lowest ratio that makes the charges cancel, then press Launch.

- Look-alikes float past with the right ions: a wrong charge, a reversed sign, nitrite for nitrate, iron(II) for iron(III). The right ions come no more often than the look-alikes.
- The game never shows the charge total before a launch. The crane stays level while the student loads, and tips to the heavier side after a wrong launch.
- A wrong launch costs a heart and explains the most likely mistake. The ions stay loaded. Taking an ion out is free.
- In stages 1 and 2 the crane's sign writes the formula as ions are loaded. In stages 3 and 4 the student picks the written formula from four labels, and a wrong label also costs a heart.
- The ion chart stops the clock and costs nothing. For main-group ions it gives valence electrons and the rule, not the charge.
- The Gremlin drops sparks from stage 2 on. Each hit knocks one ion out.

| Stage | Targets | Lesson |
| --- | --- | --- |
| 1 Equal charges | NaCl, MgO, AlN | 3.1, 3.4 |
| 2 Find the ratio | MgCl<sub>2</sub>, Al<sub>2</sub>O<sub>3</sub>, with some that must be reduced | 3.4 Binary Compounds |
| 3 Polyatomic ions | Ca(OH)<sub>2</sub>, (NH<sub>4</sub>)<sub>2</sub>SO<sub>4</sub> | 3.5 Ternary Compounds |
| 4 Transition metals | iron(III) oxide, lead(IV) oxide, silver and zinc | 3.6 Transition Metals |

| Action | Keyboard | Touch |
| --- | --- | --- |
| Move | Arrow keys, or A and D | Arrow buttons |
| Shoot the hook | Space, W or Up | Yellow button |
| Launch the ions | Enter | Launch |
| Take out a cation or an anion | 1, 2 | Tap its bay |
| Ion chart | C | Ions |

## Where things are

- `src/config.ts`: the game's name, in one place.
- `src/chem.ts`: elements, stages, targets and the check. No display code.
- `src/sim.ts`: the arena in fixed 1/60 s steps. `src/run.ts`: one attempt at a stage.
- `src/ionic.ts`: ions, compounds, formulas, look-alikes and the launch check. No display code.
- `src/harborSim.ts`: the dock in fixed steps. `src/harbor.ts`: its screen and cards. `src/harborArt.ts`: its pictures. `src/harborStrings.ts`: its words, in both languages.
- `src/progress.ts`: XP, unlocks, cards, best times.
- `src/strings.ts`: every word, in both languages. Spanish follows the ZornScience Style Kit.
- `src/art.ts`, `src/louie.ts`, `src/backdrop.ts`, `src/icons.ts`: characters and particles, Louie, the layered lab, and the small icons.
- `src/audio.ts`: synthesized sound.
- `src/sw.js`, `vite.config.ts`: the offline copy and the app manifest.
- `src/main.ts`: menu, cards, input.

## Check it

| Command | What it does |
| --- | --- |
| `npm test` | Chemistry, strings, saves, and a scripted player that builds every target and opens every crate at each arena size |
| `npm run e2e` | Plays the built game in Chromium with real key presses and emulated touches (about 3 minutes). Needs `npx playwright install chromium` once |

The clock, input and font code, the preview server and Mr. Zorn's body sprites come from [ZornScience: The Video Game](https://github.com/zornscience/zornscience-the-video-game).

The font is Jersey 15 by the Soft Type Project Authors, under the [SIL Open Font License](public/jersey-15-license.txt).

Code: [MIT](LICENSE). Art, text and other content: [CC BY-NC-SA 4.0](LICENSE-CONTENT.md).
