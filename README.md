# CitizenTheory

You run the businesses. The citizens decide where to spend their money. And each day, the community has a say in what happens next.

CitizenTheory is a small economic strategy game built for Reddit. You have two minutes to build a town, set prices, and see how 30 citizens respond. A busy shop can bring in money, but long waits and high prices can send customers elsewhere.

## How to play

Open a CitizenTheory post on Reddit and select **Play today's town**. Each run starts with $700 and nine empty plots.

1. Tap an empty plot and choose a café, restaurant, or arcade. Each business costs money to build and serves a different mix of citizen needs.
2. Tap a business to see its customers, revenue, and waiting count. Choose a cheap, standard, or expensive price and watch how people respond.
3. Tap a citizen to see their wallet, needs, current activity, and the factors behind their latest decision.
4. Keep an eye on your cash and the clock. A lunch rush halfway through the run increases hunger, so you may need to adjust your strategy.
5. When time runs out, review your score, replay the challenge, or copy an emoji map of your town and result to share.

The three businesses have different strengths. Cafés help with energy, restaurants do the most for hunger, and arcades satisfy entertainment needs. Each serves one customer at a time and can have up to three people waiting. A sale brings money into your treasury, while serving a customer costs money.

Your score considers both economic gain and citizen welfare over the run. The result screen also shows the number of customers served and your most profitable business. Scores are calculated on the client and are self-reported.

## What changes each day

The town runs on a UTC daily cycle. Student Town, Tourist Boom, and Recession change conditions such as citizens' purchasing power or needs. Everyone playing the same day's challenge in the same subreddit installation receives the same starting configuration. You can replay it as often as you like.

After a run, the **Community Council** lets signed-in Reddit users vote on tomorrow's modifier. The options are higher wages, more entertainment demand, or lower construction costs. You can change your vote during the day. The next day's town uses the winning choice, with a deterministic choice used when votes are tied or absent.

## How it was developed

CitizenTheory started from the official Devvit Phaser starter and runs inside a Reddit post. The feed view is a lightweight splash screen. Opening it launches the game in an expanded view.

- **Phaser 4** draws the town and citizens and handles taps.
- **TypeScript** holds the game logic and shared data types. The simulation runs separately from the Phaser scene, using a seeded random number generator and four fixed updates per second.
- **Vite** builds the client and server bundles for Devvit.
- **Hono and Devvit Web** provide the server routes and Reddit user context. The current client communicates with those routes using HTTP requests.
- **Redis** stores Council votes and the resolved daily challenge for the subreddit installation.

The game is a prototype. Its gameplay balance, Council rollover under concurrent requests, and experience in the Reddit app still need further playtesting. The tRPC packages are present, but the current routes use Hono directly.

## Run the project

You'll need Node.js 24 or newer, npm, a Reddit developer account, and a subreddit where you can install and playtest the app. The configured playtest subreddit is `r/citizentheory_dev4`. Change the `dev.subreddit` value in `devvit.json` if you're using your own.

```sh
npm install
npm run login
npm run dev
```

Follow the Devvit CLI's playtest link to open the app on Reddit. The game depends on Devvit's server context and Redis, so use the Reddit playtest to exercise the daily challenge and Council.

Other useful commands:

```sh
npm run test:unit   # Run the simulation tests
npm run test:types  # Check TypeScript
npm run lint        # Run ESLint
npm run build       # Build client and server bundles
npm run deploy      # Check types and lint, then upload to Devvit
```

`npm run launch` also publishes the app for review. Use it only when you're ready to publish.

## Project layout

- `src/client` contains the splash screen, Phaser town, and game controls.
- `src/shared/simulation.ts` contains the simulation, business settings, and scoring.
- `src/server` contains the Hono server, Devvit routes, and Community Council storage logic.
- `devvit.json` configures the Reddit post entrypoints, server, and playtest subreddit.

Built with the Devvit Phaser starter, the [Phaser Vite template](https://github.com/phaserjs/template-vite-ts), and the Reddit developer platform.
