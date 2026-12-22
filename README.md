# Me vs Me

**Race your last workout.** Every set you log in Hevy runs against the same set from the last time you did that lift. You see who won, by how many reps, and what to do next time to win again.

Built for **Hevy Labs 2026**, category **Data visualization**. Independent project, not made or endorsed by Hevy.

![The race, what to beat next, and the progress](docs/screens.png)

## Try it

**[me-vs-me-gym-sigma.vercel.app](https://me-vs-me-gym-sigma.vercel.app)**

- **Without an account:** open the app. A sample lifter is loaded, so everything works straight away.
- **With yours:** press **Connect Hevy** and approve one read-only permission. No Hevy Pro needed. No settings to fill in: the app works out your unit, your rotation and your rivals from your history.

## What it does

| | |
|---|---|
| **Race** | Two weight plates roll through the workout, set by set. The solid one is you, the dashed one is past you, and the space between them is the gap in reps. Drag along the line to see any set. Race last time, or a month ago. |
| **Next time** | Open it before you train. It guesses which workout is next and gives the smallest result that beats past you on each lift, scored with the same rules as the race, with a small animated figure doing the movement. Works without signal. |
| **Progress** | Which lifts are growing, every workout against the one before, your best set at the start against your best set now, and every lift sorted into growing, stuck or slipping, with what to try on the ones that stopped moving. |
| **Share** | One tap makes a story-sized image of the result. |

## How it is scored

- The gap is in **reps**, a unit every lifter already understands. Same weight: the difference in reps. Different weight: the set is converted into reps at last time's weight, using the Epley formula, and a real step up in weight counts 1.5 reps on top (a step back down costs the same). So 92.5 kg × 8 after 90 kg × 10 is a win, as double progression says it should be.
- Sets are paired **like with like**, so a back-off set is never compared with a top set, even if you added one in between.
- An extra set is worth 1 rep, a missed set costs 1. One set can never swing the race by more than 3.
- Each lift races **its own** last outing, so it works with or without routines, when you swap days, and when you split one workout in two.

**Then and now** (in Progress) is measured differently, because over months single sets no longer match up. It compares the best of your first three outings with the best of your last three, with Mayhew's formula, which stays sensible at high reps.

## Where it says "I don't know"

- If a load changes by more than about 20% in a week, that is usually another machine or a new way of logging, not progress. The lift is left out of the race and the app says why.
- Timed and distance work sits out, because it cannot be counted in reps.
- Epley is an estimate and gets rougher above about 12 reps. The app says so under "How it is scored".
- Targets are arithmetic, not coaching. After two losses in a row the target becomes "match it". After heavy singles and triples it never suggests a new max.

## Privacy

- One scope: `read-workout`. The app cannot change anything in Hevy.
- No database, no analytics. Tokens live in an AES-256-GCM encrypted, httpOnly cookie. Workouts are cached only on the person's own device.
- Notes, descriptions and photos are dropped on the server.
- **Disconnect** deletes everything. Full notice in [`public/privacy.html`](public/privacy.html).

## How it is built

Plain JavaScript modules, no framework, no build step, no dependencies. The drawing is canvas. A few small functions on Vercel handle sign-in and pass the workouts through.

```
public/js/engine.js   scoring, pure functions, all tested
public/js/stage.js    the plates, the race line, the story image
public/js/figures.js  over 160 movements with their own equipment, drawn from real joints
public/js/app.js      screens
public/js/demo.js     the sample lifter
lib/hevy.js           OAuth, encrypted session, Hevy calls
api/                  login, callback, confirm, workouts, logout, setup
```

Built with AI assistance (Claude), which the Hevy Labs rules allow. Type: [Archivo](https://github.com/Omnibus-Type/Archivo), SIL Open Font License.

## Run it

Node 20 or later, nothing to install.

```bash
npm test                # 36 tests, including the whole sign-in against a pretend Hevy
MOCK=1 npm run dev      # http://localhost:3000, with that pretend Hevy
```

To deploy your own: import the repository in Vercel, then open `/api/setup` on your address. It shows the redirect URI to register at developers.hevy.com/apps and which variables are missing (`HEVY_CLIENT_ID`, `HEVY_CLIENT_SECRET`).
