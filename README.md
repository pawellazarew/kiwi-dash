# Kiwi Dash

A small Phaser platformer where a kiwi races through a deterministic daily obstacle course. Everyone gets the same course for the same UTC date. Your best time is stored in the browser.

## Run locally

```sh
cd web
npm ci
npm run dev
```

Open the URL Vite prints. For a production build, run `npm run build` from `web`.

The daily seed and course generator are in `web/src/rng.ts` and `web/src/course.ts`.
