# No Board Games

Party games that run on everyone's phone. One person creates a room, the others join with a four-letter code or an invite link, and the app deals, scores and keeps the secrets. The host plays too.

## Games

| Game | Players | In one line |
|---|---|---|
| Mafia | 4–20 | Secret roles: the Mafia strike at night, the town votes by day |
| Imposter | 3–20 | Everyone knows the secret word except the imposter |
| Dead Center | 2–20 | Write a clue that points to a hidden spot on a dial |
| Count Em' Up | 2–20 | Play secret number cards in ascending order, in silence |
| Match Point | 3–20 | Match exactly one other player's answer |

## How to play

1. Open the site, enter your name and tap **Create a new room**.
2. Share the code, tap **Copy link**, or let people scan **Show QR**.
3. The host picks a game, adjusts the rules and taps **Start game**.

Each tutorial plays once per phone, and **How to play** in the lobby replays it. The host can return everyone to the lobby mid-game. Leaving takes two taps.

Screens stay on during a game where the browser allows it. Words, prompts and dial pairs do not repeat within a room until the list runs out.

Players can only join while the room is in the lobby. A host who leaves, or is disconnected for three minutes, is replaced by another player. Rooms expire 6 hours after the last change.

## Rules as built

**Mafia**
- Eliminated players spectate: they see every role and choice.
- Roles are Mafia (1–5, fewer than half the players), optional Detective and Doctor, and villagers.
- Every living player picks someone at night, so tapping gives nobody away. Villagers' picks do nothing.
- Split Mafia picks are broken at random. A tied day vote removes nobody.
- The Mafia win when they equal or outnumber everyone else.

**Imposter**
- Categories: food, animals, places, objects and activities.
- Voting is out loud by default, or in the app if **Online voting** is on.
- With online voting, removing a non-imposter wins the game for the imposters. A tie triggers a revote between the tied players.

**Dead Center**
- Everyone writes three clues in 5 minutes, with 30 extra seconds when the tutorial is on.
- Guesses score 4, 3, 2 or 0 points by distance from the target.
- **Shared dial** (default): one team dial and one team score.
- **Solo dials**: everyone guesses alone. The writer gets 1 point per guesser in the colors, or 2 per guesser in the center.

**Count Em' Up**
- Level 1 deals one card each, and each level adds one. The default is 3 levels, up to 12, limited by the 100-card deck.
- Playing a card while someone holds a lower one costs a life and discards the lower cards.
- Automatic lives are one per player, up to 4.

**Match Point**
- Fill a blank or answer a question. A point goes to each player in a group of exactly two matching answers.
- Defaults are 8 rounds (3–20) and 45 seconds (20, 30, 45, 60 or 90). The first round gets extra time when the tutorial is on.
- Capitals, punctuation, spaces, articles and most trailing "s" differences are ignored. Answers need at least one Latin letter or digit.

## Deploy

1. Fork or clone this repository to your GitHub account.
2. In Vercel, choose **Add New > Project**, import it with the framework preset **Other**, and deploy.
3. In the project's **Storage** tab, connect a Redis database that provides `REDIS_URL`.
4. Redeploy so the new environment variable is picked up.

## Run locally

```sh
npm install
npx vercel link
npx vercel env pull
npx vercel dev
```

`vercel env pull` writes secrets to a local env file. Do not commit it.

## Test

```sh
npm test
```

## Configuration

| Setting | Where | Default | Effect |
|---|---|---|---|
| `REDIS_URL` | Environment variable | none | Room storage (required) |
| `REMEMBER_SESSION` | `public/index.html` | `false` | `false` is for testing: a refresh loses your seat. Set it to `true` for real games. |

## How it works

- `public/index.html` holds the home screen, lobby and shared client code.
- `public/games/*-ui.js` draws each game.
- `public/vendor/qrcode.js` is [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) 1.5.2 (MIT).
- `api/game.js` is the single serverless endpoint.
- `games/*.js` holds each game's rules. The server decides what each player is allowed to see.

Each room is one JSON value in Redis. Writes use compare-and-set, so simultaneous moves do not overwrite each other. Phones poll for updates, and timers advance when a request arrives.

## Add a game

1. Create `games/<id>.js` exporting `defaults`, `clean`, `start`, `actions` and `view`.
2. Add it to `GAMES` in `api/game.js`, and add any new host-only action names to `hostOnly`.
3. Create `public/games/<id>-ui.js` that registers `window.Games.<id>` with `name`, `min`, `blurb`, `art`, `rules`, `howto` (the tutorial scenes), `play` and `onTurn` (plus `busy` if redraws must pause).
4. Add its script tag (and stylesheet, if any) to `public/index.html`.

Each game also exports `depart(g, player)`, so a round never waits on someone who left. Use `over` for the finished phase.

## Known limitations

- A player who disconnects without leaving may still be waited on; the host can force the round forward.
- Phones stop checking in while the screen is locked or the tab is hidden, so a host away for over three minutes loses the host role.
- Rate limits are basic and per network address: 20 new rooms and 30 wrong codes per 10 minutes.
