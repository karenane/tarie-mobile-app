# Welcome to your Lovable project

## Reporting architecture

The Report Anything feature files citizen reports through two channels that share one intake pipeline:

- **In-app**: the `/reports` page collects category, description, and media, auto-fills the registered state and LGA, and files the report through `src/lib/reporting.ts` (classification, severity, reference ID, receipt notification).
- **Voice**: a Voiceflow voice agent posts a structured payload to `POST /api/reports/voice-intake`. The endpoint is provider agnostic (the platform can change without code changes) and runs the exact same logic. See `docs/voice-integration.md` for the contract and Voiceflow setup, and `docs/voice-conversation-design.md` for the call script.

Cross-channel sync matches reports to citizens by normalized phone number: a report filed by phone appears in the app's report history with the same direct receipt notification. Both channels write to a shared store mounted by `server/apiPlugin.ts` on the Vite dev and preview servers: the shared Supabase project when `SUPABASE_URL` and a key are set in `.env` (schema in `supabase/schema.sql`, copy `.env.example` to get started), otherwise a local file at `.tarie-data/db.json`. The Governance Intelligence Dashboard reads the same Supabase tables. `GET /api/zones` exposes the proposed per-LGA zone aggregation (Stable, Elevated, Critical); the final aggregation contract still needs confirming against the dashboard repo.

To demo the voice channel without a phone number, open `/voice-demo?voicePreview=true` after onboarding. Run `npm test` for the reporting and intake test suite.

## Project info

**URL**: https://lovable.dev/projects/REPLACE_WITH_PROJECT_ID

## How can I edit this code?

There are several ways of editing your application.

**Use Lovable**

Simply visit the [Lovable Project](https://lovable.dev/projects/REPLACE_WITH_PROJECT_ID) and start prompting.

Changes made via Lovable will be committed automatically to this repo.

**Use your preferred IDE**

If you want to work locally using your own IDE, you can clone this repo and push changes. Pushed changes will also be reflected in Lovable.

The only requirement is having Node.js & npm installed - [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating)

Follow these steps:

```sh
# Step 1: Clone the repository using the project's Git URL.
git clone <YOUR_GIT_URL>

# Step 2: Navigate to the project directory.
cd <YOUR_PROJECT_NAME>

# Step 3: Install the necessary dependencies.
npm i

# Step 4: Start the development server with auto-reloading and an instant preview.
npm run dev
```

**Edit a file directly in GitHub**

- Navigate to the desired file(s).
- Click the "Edit" button (pencil icon) at the top right of the file view.
- Make your changes and commit the changes.

**Use GitHub Codespaces**

- Navigate to the main page of your repository.
- Click on the "Code" button (green button) near the top right.
- Select the "Codespaces" tab.
- Click on "New codespace" to launch a new Codespace environment.
- Edit files directly within the Codespace and commit and push your changes once you're done.

## What technologies are used for this project?

This project is built with:

- Vite
- TypeScript
- React
- shadcn-ui
- Tailwind CSS

## How can I deploy this project?

Simply open [Lovable](https://lovable.dev/projects/REPLACE_WITH_PROJECT_ID) and click on Share -> Publish.

## Can I connect a custom domain to my Lovable project?

Yes, you can!

To connect a domain, navigate to Project > Settings > Domains and click Connect Domain.

Read more here: [Setting up a custom domain](https://docs.lovable.dev/features/custom-domain#custom-domain)
