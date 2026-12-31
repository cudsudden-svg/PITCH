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

Apply `supabase/migrations/20261231000000_add_ballon_dor_awards.sql` followed by `supabase/migrations/20261231000001_add_single_ballot_ai_reveal.sql`. Each selected PITCH player can submit one Ballon d'Or nomination per edition and change it until midnight in `Africa/Nairobi`; selecting a different nominee asks for confirmation. The nominees screen shows a countdown, and only players who receive at least one ballot are eligible to win. At midnight the selection view fades into the winner reveal; if no ballots were cast, no winner is declared. The AI reveal is finalized by a database function using ballot totals and that edition's recorded match ratings, goals, assists, appearances, and saves. No client or admin supplies the winner ID. Personalized, stat-based quote lines appear on player cards and the annual Wrapped, which also gives the selected player's goals, assists, appearances, and average rating separate slides.

The Ballon d'Or hub plays the authorized `If We Being Rëal` track from its intro; Wrapped plays the authorized `Burn This Shit Down` track starting at 2:51; the winner reveal plays the authorized `Legends Never Die` track. Music starts automatically where browser policy allows, or on the first interaction with the award page when autoplay is blocked. In the last 30 seconds before Nairobi midnight, the nominees page switches to a full-screen countdown; visitors can still return to edit their ballot, and the winner is revealed automatically at midnight.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the ESLint configuration

If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for information on how to integrate TypeScript and [`typescript-eslint`](https://typescript-eslint.io) in your project.
