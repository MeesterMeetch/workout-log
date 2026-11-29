# Workout Log

A small private workout tracker for a two person home gym. Four day dumbbell split with a Week A and Week B rotation, built around progressing the Arnold press, plus a one day full body routine. Every logged set is saved on your device.

Stack: React 18 and Vite, served by a tiny Express app.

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

Every logged set is saved in the browser on the device you log from, so there is no database and no login. Each phone keeps its own log. History does not sync between devices, and clearing the browser's site data erases it, so use Export backup on the History tab now and then. Import backup merges a saved file back in.

## Deploy on Render

1. In Render, choose New, then Blueprint, and select the repo. The `render.yaml` file creates the web service.
2. Deploy. There are no environment variables to set.

A free Render web service sleeps when idle, so the first load after a while can take up to a minute.

## Local development

```
npm install
npm run dev     # vite on port 5173
```

Or `npm run build` then `npm start` to serve the built app on port 3000.
