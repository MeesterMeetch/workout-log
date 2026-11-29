# Workout Log

A small private workout tracker for a two person home gym. Four day dumbbell split with a Week A and Week B rotation, built around progressing the Arnold press, plus a one day full body routine. Every logged set is saved to a Neon Postgres database, so history syncs across devices.

Stack: Express 5, node-postgres, React 18, Vite. One web service and a free Neon database.

## The routine

Week A

1. Legs and glutes. Goblet squat, Romanian deadlift.
2. Upper push. Arnold press, dumbbell floor press.
3. Legs and glutes. Bulgarian split squat, hip thrust.
4. Upper pull. Dumbbell row, bicep curl.

Week B

1. Legs and glutes. Dumbbell reverse lunge, single leg deadlift.
2. Upper push. Arnold press, dumbbell incline press.
3. Legs and glutes. Dumbbell step up, hip thrust.
4. Upper pull. Renegade row, hammer curl.

Full body (Mitch)

1. Full body. Dumbbell reverse lunge, dumbbell deadlift, pushup, dumbbell row. Pair it with walks of half a mile to a mile, two or three times a day.

Pushups are logged as bodyweight, so only reps are tracked. The reverse lunge and dumbbell row share history with Week A and Week B.

Run Week A for two weeks, then Week B for two weeks, then repeat. The Arnold press appears in both weeks and shares one history, so progress on it is continuous.

To change the lifts, edit `client/src/routine.js`. Keep an exercise id stable and its history follows it.

## Where the data lives

Entries live in a free Neon Postgres database, which does not expire. Anything logged on a phone while the app saved locally is uploaded to the signed in account the first time that phone signs in. Export backup and Import backup are on the History tab.

## Deploy on Render

1. Create a free project at neon.com and copy its connection string.
2. In Render, choose New, then Blueprint, and select the repo. The `render.yaml` file creates the web service.
3. On the web service, set `DATABASE_URL` to the Neon connection string, and set `APP_USERS`. Format is `username:password:DisplayName`, comma separated. Example: `mitch:somepassword:Mitch,chelsea:otherpassword:Chelsea`
4. Deploy. Tables are created on first boot and users are seeded from `APP_USERS`.

Changing a password means editing `APP_USERS` and redeploying, since passwords are hashed from that variable on every boot. A free Render web service sleeps when idle, so the first load after a while can take up to a minute.

## Local development

```
npm install
cp .env.example .env   # then fill in a local DATABASE_URL
npm run dev:server     # api on port 3000
npm run dev:client     # vite on port 5173, proxies /api to 3000
```

Load the app at `http://localhost:5173`.

## Notes

Vite and the React plugin live in `dependencies` rather than `devDependencies` on purpose, so the Render build still works when the install runs in production mode.
