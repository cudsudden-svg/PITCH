# React + Vite

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

## Supabase setup

The home page works without Supabase credentials. To load the squad or use the admin panel, create a `.env.local` file in the project root:

```env
VITE_SUPABASE_URL=your-supabase-project-url
VITE_SUPABASE_PUBLISHABLE_KEY=your-supabase-publishable-key
```

Restart the dev server after changing the file. These `VITE_` values are exposed to the browser, so use only the Supabase publishable key, never a secret or service-role key.

For a Vercel deployment, add the same variables under **Project Settings > Environment Variables**. Enable them for the environment you deploy (Production, Preview, or Development), then redeploy so Vite can include them in the site build. Get the project URL and publishable key from your Supabase project's API settings.

## Pitch positions

Apply `supabase/migrations/20261112000000_add_pitch_positions.sql` to the Supabase project to enable saved pitch repositioning. Until then, the squad still loads and players are arranged by playing position, but move controls stay disabled. Owners and editors can right-click a player tag (or use its **MOVE** button), then click a spot on the pitch. Other visitors can still view player tags and profiles.

## Player identification and FIFA cards

Apply `supabase/migrations/20261120000000_add_fifa_player_cards.sql` to enable the FIFA card gallery. Visitors choose an active player from the home-screen identification overlay; that choice is saved in the current browser and used to show only that player's match appearances and side-specific results. The **FIFA Cards** tab is public to view, while owners and editors can sign in and edit each player's card. The migration grants public read access and restricts card changes to authenticated owners and editors through row-level security.

## Ballon d'Or ballots and annual Wrapped

Apply `supabase/migrations/20261231000000_add_ballon_dor_awards.sql`, then `20261231000001_add_single_ballot_ai_reveal.sql`, then `20270101000000_randomize_ballon_dor_winner.sql`. The award section is available each year from December 25 through January 30 (Nairobi time). Each selected PITCH player can submit one nomination per edition; ballots close at 11:30 p.m. Nairobi time on December 31. At that time the nominee cards are replaced by a 30-minute countdown. At midnight on January 1, the database randomly selects and persists one player who received a ballot; if no ballots were cast, no winner is declared. The winner stays on the pedestal with a personalized quote through January 30. The latest migration also randomizes an already-recorded winner for the active edition when it is applied after midnight. Personalized, stat-based quote lines appear on player cards and the annual Wrapped, which also gives the selected player's goals, assists, appearances, and average rating separate slides.

The Ballon d'Or hub plays the authorized `If We Being Rëal` track from its intro, and Wrapped plays the authorized `Burn This Shit Down` track starting at 2:51. The winner reveal uses the supplied silent announcement video and has no separate soundtrack.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the ESLint configuration

If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for information on how to integrate TypeScript and [`typescript-eslint`](https://typescript-eslint.io) in your project.
