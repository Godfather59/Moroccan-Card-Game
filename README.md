# Ronda Plus

Premium Moroccan Ronda app built with React, TypeScript, Tailwind CSS, and a pure rules engine.

## Local Development

```bash
npm install
npm run dev
```

## Supabase Online Multiplayer

1. Create a Supabase project.
2. Open the Supabase SQL Editor and run `supabase/ronda_rooms.sql`.
3. Copy `.env.example` to `.env.local`.
4. Add your project URL and publishable key:

```bash
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_your_key_here
```

Legacy projects can use `VITE_SUPABASE_ANON_KEY` instead of `VITE_SUPABASE_PUBLISHABLE_KEY`.

The online mode stores the latest room state in the `ronda_rooms` table so phone players can reconnect, and uses Supabase Realtime Broadcast for fast in-room sync.

## Scripts

```bash
npm run lint
npm test
npm run build
```
