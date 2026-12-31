# Reaction Rangers (working title)

![Reaction Rangers title card: Mr. Zorn gives a thumbs up beside Louie in a night-time lab, with a glowing atom and the Entropy Gremlin behind them](docs/title-card.webp)

A chemistry basics arcade game from [ZornScience](https://zornscience.org), starring Mr. Zorn. English and Mexican Spanish, keyboard and touch, no login. Progress stays in the browser's localStorage and nothing is sent anywhere.

The visual direction is a 16-bit console game: layered pixel art, a small palette and a pixel font for titles, buttons, counts and symbols. Superscripts and subscripts are still real `<sup>` and `<sub>`, and explanations longer than a line use the device's own font so they stay easy to read.

The original illustrated character atlases (`zorn-arcade.png`, `louie-arcade.png`, `gremlin-arcade.png`) and nine local WebP world panoramas are generated artwork adapted to the native pixel grid. Mr. Zorn and Louie are based on the supplied photo references. Gameplay objects and progress cues remain drawn separately for clarity; procedural art remains available if an image cannot load.

The built game is an installable app. Served over HTTPS (or from this computer), Chrome offers to install it on a Chromebook, laptop or Android phone, and Safari adds it with Share, Add to Home Screen. After the first visit it opens with no connection. Music plays offline once it has been heard.

This is a prototype with nine worlds, chosen on the menu: **Atom City** (Atom Builder Arcade), **Electron Heights** (Electron Stacker), **Ion Harbor** (Formula Blaster), **Reaction Ridge** (Balance Bridge), **Bond Forest** (Molecule Forge), **Spark Station** and **Energy Volcano** (Reaction Sorter), **Mole Mines** (Mole Miner) and **Solution Bay** (both of the last two modes). Each has four stages and a machine to repair. XP and lab coats are shared.

![Mr. Zorn and Louie catching electrons under a giant atom while the Entropy Gremlin watches](docs/atom-city.webp)

## Play it on your computer

You need Node.js 20.19 or newer (22.12 or newer on the 22 line).

```bash
npm install
npm run play
```

Open http://127.0.0.1:4173/zornscience/reaction-rangers/. Add `?lang=es` for Spanish and `?world=` with `heights`, `harbor`, `ridge`, `forest`, `spark`, `mines`, `solutions` or `volcano` to open a world directly. For a phone on the same Wi-Fi, run `npm run preview:lan` after a build and type in the address it prints.

## One set of rules in every world

- **The goal stays on screen.** A gold line at the top says what to do in one sentence, and a small strip shows the keys until the first right step. The stage card says what costs a heart. The sentences are in `src/goals.ts`, one for each stage in both languages.
- **A right build moves on by itself.** It has to stand for 0.6 seconds, so somebody who only keeps pressing goes one too far. The result card leaves after a few seconds, and a tap on it holds it.
- **Counting stages** (Ion Harbor, Reaction Ridge, Mole Mines 1, Lewis structures): one piece too many, or a wrong ion, starts a countdown. Reach the glowing pad in time and only that part goes back to where it started, with no message and nothing to dismiss. Too late costs a heart. The rule is in `src/judge.ts`. Atom City has its own copy in `src/sim.ts`.
- **Sorting and conversion stages:** a wrong card or factor comes straight back with the reason. The first one on a tray or cart is a free warning, and each one after it costs a heart.
- **Stages with a Check button:** molecular shapes, polarity, covalent names and periodic trends. There the answer is a setting or an order, and turning a dial until the game moved on would be a way around the question.
- **Help is one button in every stage.** Help (H) opens the steps, what a student would look up in class, and one worked example: a mini periodic table with the elements in play lit up, ion lists, shapes, prefixes, oxidation numbers, the pH scale and more. It also opens over a question, after a mistake, in the boss fights and in the warm-up. It stops the clock and costs nothing. It gives rules and data, never the answer: the example is always something its stage does not ask for, and a test checks that. When a question asks for something from memory (acid or base, strong or weak, which sublevel fills next, the bond angle), the help leaves out only the part that states it and says so. `RECALL` in `src/guide.ts` lists those questions by their id. The help is in `src/guide.ts`.
- **Call it before you build.** In the counting stages, from the second target on, a card asks for one number first: the neutrons, the ratio of the ions, a coefficient, the atoms of one element, or the valence electrons. A right call earns 5 XP. A wrong one shows the rule without the number and costs the clean build, never a heart, so adding pieces until the game moves on no longer earns three stars or gold. The stage results say how many calls were right. The questions are in `src/calls.ts`.
- **Stages without a call:** Ion Harbor 1, where every ratio is 1 to 1, and Reaction Ridge 1 and 2, where the table counts for the student and trying planks is how balancing is learned.

## Play without choosing a stage

The menu opens with four ways in. None of them needs a login, a server or the network.

- **Start playing.** On a first visit the button opens the first atom at once, with no card before it. A strip explains each step as it comes up. The opening scene waits until that atom is done, and every other world's scene comes after its first build.
- **Quick Play:** eight short rounds, three builds and five questions, from the stages already played or from the topics picked. Only quick stages are built (`BUILDS` in `src/rounds.ts`); the rest are asked as questions. Hearts apply inside one build, but losing them only ends that round. A wrong question comes back two turns later as practice, outside the score. The score is the longest run of rounds right the first time. A run can be stopped from the pause card, and what was finished counts. A stage never played before starts with a short card of its own.
- **Daily Reaction:** five rounds from five worlds, the same for everybody on one date. A wrong question gets one second try. The result is a line of squares to copy, with no answers in it. The first result of a day stands, a half-finished day is kept until midnight, and a missed day costs nothing.
- **Class battle:** two halves of a room take turns at one screen and repair one machine together. There are no hearts, and it saves nothing on the teacher's device.
- **Challenge a friend:** after a full Quick Play, a link (`?c=`) holds the rounds and the score, and nothing about who played. Without a link, the same code can be typed under Topics.
- **Practice link for a class:** at the bottom of the menu, or at `?teach`, a teacher picks any of the 36 skills and copies a link (`?set=`). It opens eight rounds on those skills, also for somebody who never played them. Eight skills or fewer all come up in every full run, and "One more" goes on through a longer list. Each student gets different questions. The link holds the skills and two check characters, nothing about the teacher or the student, and no result goes back to the teacher. The same code can be typed under Topics. The code is in `src/assigned.ts`, the words in `src/teacherStrings.ts`.
- **Fix my misses** is a short run on what was just missed. It is offered after Quick Play, warm-ups and lost boss fights.
- **Skill map:** each of the 36 stages is New, Shaky or Solid, with a Practice button. Solid means four right answers or two stars, at most one recent mistake, and practice in the last three weeks. The map is for the student and not a grade.

The menu, the cards, the locker and the skill map are separate screens (`src/pages.ts`).

## Rewards

- Right steps in a row build a combo with rising notes. It changes nothing but the show.
- A card turns gold when it is built with no mistake, and the call before it was right. The long save code holds gold cards. The 28-letter one has no room for them.
- Lab coats open at levels up to 13. There are eight, the most the save code can hold.
- **Louie's closet:** bandanas, goggles and trails are earned by right answers, gold cards, Quick Plays, Daily Reactions and machines. Each one says what it takes. Nothing is random or for sale.
- **The lab partner** is a student the player puts together. Every partner wears the same white lab coat, with shirts in muted colors. The partner stands at the consoles in every question and beside the next goal on end cards, and can take the day off.
- **Strange but true:** a card that turns gold tells one true fact about its substance, in both languages (`src/facts.ts`). They stay on the cards screen. Redox and energy cards have none.
- End cards name the next small goal: the closest closet item, level or world.
- The closet, partner, skill map, topics and daily result stay on the device. No save code holds them.
- The first warm-up of a day earns 50 extra XP. A missed day costs nothing.
- The large button on the menu opens the next stage without a star.

## Stars, bosses and the story

- **Stars** are for accuracy only: three for five targets with no miss, two for four, one for three. Time never matters for them.
- **Bosses.** Each world ends with one of the Gremlin's broken machines, open from the start. Ten right answers repair it. Half of the questions are spread over the world's four stages, and half lean toward the stages with the most recent mistakes. A wrong answer costs a heart, shows the rule, and brings back a question of the same kind two turns later. Three right in a row give a heart back.
- **A world is restored** with a star on all four stages and its machine repaired. The main story moves on at two, four, six and nine worlds. With all nine, the final battle opens: two questions from every world, then the ending.
- **Warm-Up Mission:** five mixed questions from stages already played, with no hearts, no scenes and no clock pressure. A miss comes back once, two turns later. The score counts first tries.
- **Tune-ups:** a stage not practiced for three weeks shows a wrench. Playing it, or a right answer in a warm-up, takes care of it. Warm-ups ask about those stages first.
- **Save codes:** 28 letters and numbers hold the stars, repaired machines, XP, outfit and longest streak. A longer code, meant for copy and paste, also holds the cards and which of them are gold. Neither holds a name or a date. Loading a code keeps the better result of each kind. Best times stay on the device. Codes can be shared, so stars and XP should not count as a grade.

| Action | Keyboard | Touch |
| --- | --- | --- |
| Pick an answer | 1 to 4 | Tap it |
| Walk, and fire at a console | Arrow keys, then Space | Arrow buttons, then the yellow button |

The questions come from `src/quick.ts`, one kind or more for each of the 36 stages, built from the same data and explanations as the stage. The rules are in `src/battle.ts`, the machines in `src/battleArt.ts`, the scenes in `src/story.ts` and the codes in `src/saveCode.ts`. The order of stages, machines and cards is part of the code format, and the order of stages is part of every practice link: a test fails if it changes, and then the format needs a new version number.

## Music

Thirteen tracks: the menu, each world, the machines, the final battle and the ending. Music has its own switch, separate from the sound effects, on the menu and the pause card. Both start off. A track loads only when it is first played with music on (about 0.6 MB each), and it then stays available offline. The music pauses while the page is out of sight.

The tracks were generated with Google Gemini from written prompts, then cut into loops. They are not under the content license; see [LICENSE-CONTENT.md](LICENSE-CONTENT.md).

## Sound effects

Most effects are synthesized in `src/audio.ts`. Six are short recordings from Kenney's CC0 packs, in `src/assets/sfx`: stage cleared, machine beaten, machine got away, the overload countdown's tick, new card (two half steps higher for gold) and heart lost. They add about 40 kB to the script, so they need no download of their own and work offline. Effects start off, with their own switch.

| File | Original |
| --- | --- |
| `clear.mp3` | Music Jingles, jingles_NES03 |
| `won.mp3` | Music Jingles, jingles_HIT11 |
| `lost.mp3` | Music Jingles, jingles_NES11 |
| `tick.mp3` | Interface Sounds, drop_003 |
| `card.mp3` | Interface Sounds, confirmation_002 |
| `heart.mp3` | Interface Sounds, minimize_006 |

## Test page

An unlisted copy for trying the game on real devices. Once published, it is at https://zornscience.github.io/reaction-rangers/. Anyone with the address can open it, and its menu says it is a test version.

- Publish: every merge to `main` updates the page, once the full check passes. If the check fails, the page stays as it was. To publish by hand: Actions > Publish test page > Run workflow. It needs Settings > Pages > Source set to "GitHub Actions" first.
- Search engines are told to stay out by the `noindex` tag in `index.html`. There is no `robots.txt`: crawlers read it only at the root of the domain, which this repository does not control, and blocking the page there would hide the tag from them.
- Saves belong to the web address. Progress made on the test page does not move to another address.
- The same build on your computer: `npm run build:testpage`, then `node scripts/serve.mjs --dir dist-testpage --base /reaction-rangers/`.

## Atom City: Atom Builder Arcade

The Entropy Gremlin has scrambled the periodic table. Catch falling protons, neutrons and electrons to build each target.

- The game never shows the counts a target needs. The student works them out before moving.
- One particle too many overloads Mr. Zorn. Nothing falls, a pad lights up on the far side and a large countdown shows the time left. The first overload of a stage leaves 2.5 spare seconds on top of the run, later ones 1.4. Reaching it puts the counters back where the target started, and play goes on at once with no message. Running out of time costs one of three hearts, and the card shows the rule with this target's numbers; a second miss on the same target works it out. Either way the target no longer counts as built with no mistakes, so stars still measure accuracy.
- When the atom is right, its card shows for three seconds (five with a new level) and the next one starts without a press. There is no Check button in this world.
- Right after a spark hits, a drop that would be too many passes by, so a spark never starts an overload.
- In the ion stage, extra electrons at the start are not a mistake. Only catching one more than the ion needs is.
- Louie, Mr. Zorn's dog, follows along, brings the hint after a mistake and barks at a streak. Louie never touches a particle or a spark.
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
| Remove an electron (ion stage) | 3 | Tap its counter |
| Pause, all sound off or back on | P, M | Pause button, menu |
| Help | H | Help |

## Electron Heights: Electron Stacker

Each tower is an atom. Floors are energy levels and rooms are orbitals. The Gremlin has thrown the electrons out, and the student sends them home. In stages 1 to 3 a finished atom moves on by itself, and one electron too many costs a heart at once: more than the atom has in that sublevel or side, or a pair while another orbital or side is still empty. The card names the mistake and the electron goes back to the street. Stage 4 keeps the Check button, because swapping atoms until the game moved on would be a way around the question.

- Stage 1 is a climb. Each orbital above the noble gas core is a box to stand on, and height is energy, with 3d just above 4s. Mr. Zorn jumps to a box and places an arrow, up or down. The boxes above are open from the start, so the student has to know the order. Every jump goes the full height, and boxes hold from above only, so a tap is enough.
- In the climb an arrow drops back out if a lower sublevel has room (Aufbau), if it pairs while another orbital is empty (Hund), or if both arrows in a box point the same way (Pauli). The first two cost a heart. The third only shows the reason, because it is easy to press the wrong one of two buttons. A first arrow that points down, a full box and a press on the street are only nudges.
- Stage 2: tubes stand for sublevels and take more electrons than they should, so 2p<sup>7</sup> and 3d before 4s are mistakes the student can make and have explained. Holding the button sends about three a second and stops when the sublevel is full.
- Stage 3: one switch for each side of a Lewis symbol. The clue is the configuration or the group number.
- Stage 4: put three or four atoms from one group or one period in order of atomic radius, ionization energy or reactivity.
- Chromium and copper are never asked for, and neither are ionization energy sets that meet an exception (Be and B, N and O, Mg and Al, P and S). A test checks this.
- The first miss on an atom names the mistake, a second one gives the answer. Everything else stays in place.
- From stage 2 on the Gremlin drops sparks. A hit brings one electron back, or swaps two atoms in stage 4.
- Help shows a periodic table and stops the clock.

| Stage | Example | Lesson |
| --- | --- | --- |
| 1 Orbital diagrams | Li to Zn | Orbital Filling Diagrams |
| 2 Shorthand notation | 1s<sup>2</sup> 2s<sup>2</sup> 2p<sup>4</sup> | Shorthand Notation |
| 3 Valence electrons | Br has 7 | Lewis Structures |
| 4 Periodic trends | Li < Na < K | Periodic Trends (Periods), (Groups) |

| Action | Keyboard | Touch |
| --- | --- | --- |
| Move | Arrow keys, or A and D | Arrow buttons |
| Jump (stage 1) | Space, W or Up | Yellow button |
| Place an arrow up or down (stage 1) | 1 or 2 | Purple buttons |
| Drop through a box (stage 1) | Down or S | Walk off the end |
| Send an electron, or pick up and set down an atom | Space, W or Up | Yellow button |
| Check (stage 4) | Enter | Check |
| Periodic table | H, T or C | Help |

## Ion Harbor: Formula Blaster

The Gremlin has locked every crate in the harbor. Each crate shows the name of an ionic compound. Hook its cation and its anion from the two rows of drifting ions, in the lowest ratio that makes the charges cancel. The crate then opens by itself.

- Look-alikes float past with the right ions: a wrong charge, a reversed sign, nitrite for nitrate, iron(II) for iron(III). The right ions come no more often than the look-alikes.
- The game never shows the charge total while the student loads. The crane stays level, and tips during a countdown.
- A wrong ion, or more of a right one than the lowest ratio takes, starts the countdown. The gold outline marks the ion the hook will catch.
- In stages 1 and 2 the crane's sign writes the formula as ions are loaded. In stages 3 and 4, once the charges cancel, the student picks the written formula from four labels, and a wrong label also costs a heart.
- Help lists the polyatomic ions with their charges. For main-group ions it gives valence electrons and the rule, not the charge.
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
| Ion lists | H or C | Help |

## Reaction Ridge: Balance Bridge

The Gremlin has broken every bridge on the mountain railway. Each bridge is an equation with one pier for each formula. Lay planks on a pier to raise its coefficient. The bridge is accepted when every atom matches in the lowest whole numbers.

- Every pier starts with one plank, because a formula alone means 1 of it, and holds up to six. Some bridges are balanced as they stand.
- Subscripts are locked. Pressing a formula's sign says why.
- The atom table counts for the student in stages 1 and 2. In stages 3 and 4 it shows only what to count, and fills in after a mistake on that bridge.
- A polyatomic ion that is the same on both sides is counted as one unit. If it changes, its atoms are counted.
- One plank more than the lowest whole numbers need starts the countdown, and the bridge sags. The first miss names the mistake and counts one element. A second miss gives the answer and counts it out. The other piers stay as they are.
- After each bridge the student names the reaction type for 10 bonus XP. A wrong answer costs nothing and is explained.
- The cart sets off with the first plank and takes 60 to 100 seconds. Finishing first earns 10 bonus XP. If the cart arrives early it waits, and only the bonus is lost.
- From stage 2 on the Gremlin drops rocks. Each hit knocks one plank off the nearest pier.

| Stage | Equations | Lesson |
| --- | --- | --- |
| 1 Synthesis and decomposition | 2H<sub>2</sub> + O<sub>2</sub> → 2H<sub>2</sub>O | 3.8 Balancing and Classifying |
| 2 Replacement | single and double, with metals in water | 3.8, single and double replacement |
| 3 Combustion | hydrocarbons, mixed with other reactions of O<sub>2</sub> | 3.8 |
| 4 Polyatomic ions | Al<sub>2</sub>(SO<sub>4</sub>)<sub>3</sub> + 3BaCl<sub>2</sub> → 2AlCl<sub>3</sub> + 3BaSO<sub>4</sub> | 3.8 |

| Action | Keyboard | Touch |
| --- | --- | --- |
| Move | Arrow keys, or A and D | Arrow buttons |
| Lay a plank | Space, W or Up | Yellow button |

## Bond Forest: Molecule Forge

The trees of the forest grow as molecules, and the Gremlin has bent their branches. Mr. Zorn stands at a stump to choose what to change and places pieces there. A finished Lewis structure is accepted by itself, and the other three stages have a Check button.

- The game never shows the number a target needs. The display gives only what a student could look up: valence electrons, electronegativities and their differences.
- Every stump can be undone a step at a time, at no cost.
- In Lewis structures, more electrons than the atoms bring starts the countdown. When all of them are placed but in the wrong spots, a free hint says so.
- A wrong check costs a heart and names the mistake, such as leaving out the lone pairs when choosing a shape. A second miss on the same molecule works out the answer. The work stays.
- After each molecule there is a bonus question for 10 XP: the kind of bond, the bond angle, the reason it is polar or not, or the spelling of the name. A wrong answer costs nothing and is explained.
- The sun starts to set with the first piece and takes 45 to 70 seconds. Finishing before sundown earns 10 bonus XP. After that only the bonus is lost.
- From stage 2 on the Gremlin drops burrs. Each hit undoes one step at the nearest stump.

| Stage | What the student sets | Lesson |
| --- | --- | --- |
| 1 Lewis structures | every shared pair and lone pair | 4.1 Lewis Structures |
| 2 Molecular shapes | bond groups and lone pairs on the central atom, then the shape | 4.2 VSEPR |
| 3 Polarity | which way each bond pulls, then polar or nonpolar | 4.3 Bond Polarity, 4.4 Overall Polarity |
| 4 Covalent names | the prefixes for a formula, or the formula for a name | 4.5 Naming and Formulas |

Stage 3 uses the lesson's rule that a difference under 0.5 is nonpolar. Molecules where that rule and the measured polarity disagree, such as H<sub>2</sub>S and HCN, are left out of it. Stage 2 asks for angles as "less than 109.5°" because lone pairs squeeze some molecules much more than others.

| Action | Keyboard | Touch |
| --- | --- | --- |
| Move | Arrow keys, or A and D | Arrow buttons |
| Place a pair, or turn a dial (hold to keep placing) | Space, W or Up | Yellow button |
| Undo a step at this stump | X, S or Down | Undo |
| Check the molecule (stages 2 to 4) | Enter | Check |

## Spark Station: Reaction Sorter

The Gremlin has switched every label in the power station. Each card shows a change, a formula or a reaction. Walk to a gate and send the card there. The tray is done when every card is at its gate.

- A tray has two to four cards, and each is judged as it lands. It always needs at least two of its gates.
- A wrong card comes back. The first on a tray is a free warning that explains the mistake without giving the answer. Each one after it costs a heart and works the card out. A card at the right gate stays there.
- In stage 2 the four gates are the right numbers plus the numbers that common mistakes lead to, such as the total for all the atoms instead of one.
- In stage 3 a tray is one reaction with a card for each element. Spectators, such as the oxygen in iron ore, are "no change" cards.
- From stage 2 on the Gremlin drops sparks. Each hit brings the last card back.
- Redox stays simple: no half-reaction balancing, and no peroxides or metal hydrides.

| Stage | Cards | Lesson |
| --- | --- | --- |
| 1 Lose or gain | Na → Na<sup>+</sup> + e<sup>−</sup>, later without the electrons | 5.1 Intro to Redox Reactions |
| 2 Oxidation numbers | elements, ions, compounds, polyatomic ions | 5.1 |
| 3 Oxidized or reduced | each element of one reaction | 5.2 Identifying Redox Reactions |
| 4 Redox or not | whole reactions, half of them not redox on average | 5.2 |

| Action | Keyboard | Touch |
| --- | --- | --- |
| Move | Arrow keys, or A and D | Arrow buttons |
| Send the card to the nearest gate | Space, W or Up | Yellow button |
| Choose the card on the board | 1 to 4 | Tap it at the top |

## Mole Mines: Mole Miner

The Gremlin has mixed up every cart in the crystal caves. Each tunnel has a sign. Stand at a tunnel and dig to load what the sign says.

- In stage 1 the tunnels are elements, and each dig loads one atom. In stages 2 to 4 they are conversion factors, and the cart holds the setup.
- One atom too many starts the countdown. A factor that leads nowhere drops back out with the reason: free the first time on a cart, a heart after that.
- Once the setup is right, a card asks for its value, with four choices. A wrong value costs a heart. The second miss on a cart works it out.
- Units cross themselves out in stages 1 and 2. In stages 3 and 4 that starts after a miss on that cart.
- The factors may be dug in any order, since the order of a product does not matter.
- No tunnel goes from grams straight to particles, so every such conversion passes through moles.
- In stages 3 and 4 the Gremlin drops rocks. Each hit knocks the last factor out of the cart.
- Atomic masses are rounded to whole numbers, marked "about", and the finished card also gives the two-decimal value used in class. To use two decimals everywhere, set `WHOLE_MASSES` to `false` in `src/config.ts`. The masses themselves are in one table in `src/moles.ts`.

| Stage | Example | Lesson |
| --- | --- | --- |
| 1 Molar mass | Ca(NO<sub>3</sub>)<sub>2</sub>: 1 × 40 + 2 × 14 + 6 × 16 = 164 g/mol | 6.1 Sig-Figs & Molar Mass |
| 2 Grams and moles | 36 g H<sub>2</sub>O = 2 mol | 6.2 1-Step Conversions |
| 3 Particles | 36 g H<sub>2</sub>O = 1.204 × 10<sup>24</sup> molecules | 6.2, 6.3 2-Step Conversions |
| 4 Mole ratios | N<sub>2</sub> + 3H<sub>2</sub> → 2NH<sub>3</sub>: 6 mol H<sub>2</sub> make 4 mol NH<sub>3</sub> | 6.7 Mole Ratios |

| Action | Keyboard | Touch |
| --- | --- | --- |
| Move | Arrow keys, or A and D | Arrow buttons |
| Dig | Space, W or Up | Yellow button |

### Use Mole Miner in another world

`src/convert.ts`, `src/minerSim.ts`, `src/minerStrings.ts`, `src/minerArt.ts` and `src/miner.ts` know nothing about moles. `src/mines.ts` is the example.

1. Write each question as a `Conversion`: `start`, `want`, the `factors` on offer, and `path`, the right ones. Units are plain words. `mol/L` is read as mol over L, and a plain number has the unit `''`. For the molarity of 2 mol in 4 L, start with `2 mol`, want `mol/L`, and offer `factor(1, '', 4, 'L')`. For the moles in 3 L, start with `3 L` and offer `factor(2, 'mol', 1, 'L')`. Give a false factor a `slip` name.
2. Extend `MinerGame`: `pick` chooses the five tasks, `makeJob` turns one into a `Job`, and `drawArena` calls `drawMiner` with the world's own backdrop. `chainJob` builds most of the `Job`: signs, slots, the state of the cart, value choices and worked answer.
3. Spread `MINER.en` and `MINER.es` into the world's words, and add the ones in `MinerWords` and `WorldWords`.
4. In tests, `minerInput(sim, job.goal)` plays it.

## Solution Bay: Miner and Sorter

The Gremlin has been pouring the tide pools into each other. The first two stages play as Mole Miner and the last two as Reaction Sorter, with the same controls as in those worlds.

- Molarity: the four sea caves are factors. The false ones come from common mistakes, such as dividing by milliliters or using the volume as the molarity. The last cart starts in grams and takes two factors.
- Dilution: M<sub>1</sub>V<sub>1</sub> = M<sub>2</sub>V<sub>2</sub> written as one factor. The false ones divide by the added water, add to a volume that is already the total, or turn the factor over.
- Solubility curves: a tray is one solute, and each card is grams dissolved at a temperature. The Graph button (C) opens the graph and stops the clock. From tray 4 on the graph shows all six curves. After a second miss it also shows the tray's cards. No card is within 10 g of its curve unless it is on it.
- pH: five trays, five questions. Acidic, neutral or basic; acid or base, or strong or weak; more or less acidic than a given pH; the pH of a strong acid; the pH of strong bases and acids together. Every pH to work out is a whole number.
- Solubility values from lesson 7.2 are used as they are. The points between them are from the usual handbook table, rounded to grams.

| Stage | Example | Lesson |
| --- | --- | --- |
| 1 Molarity | 2 mol NaCl in 4 L of solution = 0.5 M | 7.3 Molarity Calculations |
| 2 Dilution | 100 mL of 6 M HCl, diluted to 300 mL = 2 M | 7.4 Dilutions |
| 3 Solubility curves | 100 g of KNO<sub>3</sub> dissolved at 30 °C is supersaturated | 7.2 Solubility Curves |
| 4 Acids, bases and pH | 0.001 M HCl has a pH of 3 | 8.6 Classifying Acids & Bases, 8.7 pH Calculations |

`src/bay.ts` shows how one world can run two modes. Each half gets every stage and hands over the ones that belong to the other, and `BayGame` passes the page's calls to the half that is playing. The world's id is `solutions`, because Ion Harbor's styles already use the class `bay`.
## Energy Volcano: Reaction Sorter

The Gremlin's own workshop, where heat flows the wrong way through the machines. It plays like Spark Station. Students compare and count, and never calculate.

| Stage | Skill | Trays |
| --- | --- | --- |
| Heat in or out | Exothermic or endothermic | Everyday changes, the sign of ΔH, heat written in the equation, bonds broken and formed, reactions run backward |
| Energy hills | Read a potential energy diagram | The curve alone, an arrow for E<sub>a</sub> or ΔH, arrows that show neither, what a catalyst changes |
| Faster or slower | Collision theory | Changes in the lab and at home, single collisions, numbers, particles |
| Shift the balance | Le Châtelier's principle | Add or remove, heat or cool, volume, changes with no shift, Q against K |

- The question on the screen follows the tray, because one stage asks more than one thing.
- The first miss asks a question about the wrong card. A second miss on the same tray gives its answer with the reason.
- Heats of reaction are rounded table values. Bond energies are averages.
- The rules follow lessons 8.1, 8.5 and 9.1 on zornscience.org.

## Reuse Reaction Sorter

The files named `sorter` know nothing about redox. `src/spark.ts` is the example of a world that uses them.

1. Cards extend `SortCard` (`src/sorter.ts`): an `id`, the `gate` it belongs at, and whatever your topic needs. A `Tray` is up to four gate ids, up to four cards, and the ids to collect. Stages extend `SorterStageBase`, which adds the seconds between sparks. `drawCards` picks a tray that needs at least two gates.
2. Words start with `...SORTER.en` and `...SORTER.es` (`src/sorterStrings.ts`). `SorterWords` lists what is left to write.
3. The screen extends `SorterGame` (`src/sorterGame.ts`) and gives `pick` (the five trays), `cardHtml`, `cardTag`, `gateLabel`, `explain`, `because` and `place`. The judging, the hint cards and the scoring are done.
4. `place` is a `Place` (`src/sorterArt.ts`): your background, the color of the cables and the color of the gates.
5. Then follow steps 6 to 8 below. `sorterInput` in `tests/bot.ts` already plays any sorting world.

A gate name has to fit its sign: about 10 letters with three gates on a phone, and a number or a short word with four. Copy the last test in `tests/e2e/spark.spec.ts` to check yours.

## Add a world

Reaction Ridge is the example to follow. A world is five files and three short entries.

1. Rules and data, such as `src/equations.ts`: stages with ids no other world uses, each with five `pools`, plus the check and its mistakes. No drawing and no sentences.
2. The simulation, such as `src/ridgeSim.ts`: fixed steps, `started`, `events`, `resize`.
3. The words, such as `src/ridgeStrings.ts`: both languages, with every key in `WorldWords` (`src/world.ts`).
4. The pictures, such as `src/ridgeArt.ts`: an arena and a menu picture.
5. The screen, such as `src/ridge.ts`: a class that extends `WorldGame`, which already does the opening scene, stage card, single rounds, pause, pop-ups, out of hearts and stage clear.
6. Add the world to `REGISTRY` in `src/registry.ts` and to `guests` in `src/main.ts`. The menu, saves, `?world=` and the offline test pick it up from there. Its display gets the CSS classes `guest` and the world's id.
7. Give every stage a goal of at most 62 characters in `src/goals.ts`, and its help in `src/guide.ts`, both in two languages.
8. Add a scripted player to `tests/bot.ts`, unit tests, and a browser test like `tests/e2e/ridge.spec.ts`. In the check build the page has `rangers.<world id>` and every function in `tests/bot.ts`.

Save what a student collects with `progress.find(worldId, itemId)`. The ids must be listed under `finds` in the registry, or they are dropped when the save is read.

## Where things are

- `src/config.ts`: the game's name, and whether molar masses are rounded, each in one place.
- `src/chem.ts`: elements, stages, targets and the check. No display code.
- `src/sim.ts`: the arena in fixed 1/60 s steps. `src/run.ts`: one attempt at a stage.
- `src/calls.ts`: the number asked for before a build.
- `src/judge.ts`: judges a build while it is being made, with the countdown and the pad. `src/goals.ts`: the goal, the controls line and what costs a heart, for every stage.
- `src/ionic.ts`: ions, compounds, formulas, look-alikes and the cargo check. No display code.
- `src/harborSim.ts`: the dock in fixed steps. `src/harbor.ts`: its screen and cards. `src/harborArt.ts`: its pictures. `src/harborStrings.ts`: its words, in both languages.
- `src/equations.ts`: equations, atom counts, reaction types and the bridge check. No display code.
- `src/ridgeSim.ts`, `src/ridge.ts`, `src/ridgeArt.ts`, `src/ridgeStrings.ts`: the same four parts for Reaction Ridge.
- `src/electrons.ts`: filling order, valence electrons, trends and their checks. No display code. `src/heightsSim.ts`, `src/heights.ts`, `src/heightsArt.ts`, `src/heightsStrings.ts`: the same four parts for Electron Heights. `src/climbSim.ts` and `src/climbArt.ts` are the arena of its first stage.
- `src/forestSim.ts`, `src/forest.ts`, `src/forestArt.ts`, `src/forestStrings.ts`: the same four parts for Bond Forest.
- `src/convert.ts`: conversions by canceling units, for any topic. `src/minerSim.ts`, `src/miner.ts`, `src/minerArt.ts`, `src/minerStrings.ts`: Mole Miner, for any topic.
- `src/moles.ts`: atomic masses, substances, mole questions and stages. `src/mines.ts`, `src/minesArt.ts`, `src/minesStrings.ts`: the Mole Mines screen, caves and words.
- `src/sorter.ts`, `src/sorterSim.ts`, `src/sorterGame.ts`, `src/sorterArt.ts`, `src/sorterStrings.ts`, `src/sorter.css`: Reaction Sorter, for any topic.
- `src/redox.ts`: charges, oxidation numbers, what is oxidized or reduced, and the cards. No display code.
- `src/spark.ts`, `src/sparkArt.ts`, `src/sparkStrings.ts`: Spark Station's screen, pictures and words.
- `src/solutions.ts`: molarity and dilution questions, solubility curves, acids, bases and pH. `src/bay.ts`, `src/bayArt.ts`, `src/bayStrings.ts`, `src/bay.css`: Solution Bay's screen, pictures, words and styles.
- `src/energy.ts`: the reactions, diagrams and equilibria of Energy Volcano, and its stages.
- `src/volcano.ts`, `src/volcanoArt.ts`, `src/volcanoStrings.ts`, `src/volcano.css`: Energy Volcano's screen, pictures and words.
- `src/world.ts`: what every world after Atom City shares. `src/registry.ts`: the list of worlds, their stages and what can be collected.
- `src/rounds.ts`: which rounds come up in Quick Play, the Daily Reaction and the rest, the result to share and the challenge code. No display code. `src/roundsGame.ts`: runs them, and their end cards. `src/casualStrings.ts`: their words, and what the Gremlin and Mr. Zorn say on end cards.
- `src/closet.ts`: how solid a skill is, Louie's closet and the next goal. `src/partner.ts`: draws the lab partner. `src/pages.ts`: the menu's own screens.
- `src/progress.ts`: XP, unlocks, cards, best times.
- `src/strings.ts`: every word, in both languages. Spanish follows the ZornScience Style Kit.
- `src/art.ts`, `src/louie.ts`, `src/backdrop.ts`, `src/icons.ts`: characters and particles, Louie, the layered lab, and the small icons.
- `src/audio.ts`, `src/assets/sfx`: the sound effects.
- `src/music.ts`, `src/assets/music`: the music and its loop points.
- `src/sw.js`, `vite.config.ts`: the offline copy and the app manifest.
- `src/main.ts`: menu, cards, input.

## Check it

| Command | What it does |
| --- | --- |
| `npm test` | Chemistry, strings, saves, and a scripted player that builds every target, opens every crate, finishes every bridge, loads every cart and sorts every tray at each arena size. Also the quick questions, bosses, stars, save codes and story |
| `npm run e2e` | Plays the built game in Chromium with real key presses and emulated touches (about 12 minutes). Needs `npx playwright install chromium` once |
| `npm run build:single` | Writes the whole game as one file, `dist-single/index.html`, for trying it without a server |

The clock, input and font code, the preview server and Mr. Zorn's body pose sheet come from [ZornScience: The Video Game](https://github.com/zornscience/zornscience-the-video-game).

Mr. Zorn's bald head, blue-gray eyes, mustache, goatee and navy shirt, and Louie's pixel-art poses were drawn from Nick's photo references. The same sprites are used on the menu, in the arena and on the feedback cards. Lab coats remain customizable; eyewear is no longer displayed, and old save codes remain compatible.

The font is Jersey 15 by the Soft Type Project Authors, under the [SIL Open Font License](public/jersey-15-license.txt).

Code: [MIT](LICENSE). Art, text and other content: [CC BY-NC-SA 4.0](LICENSE-CONTENT.md).
