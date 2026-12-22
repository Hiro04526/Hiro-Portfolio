# Hiro Ishikawa — Portfolio (v2)

Next.js 15 · Tailwind CSS · Framer Motion · TypeScript

## Run
```bash
npm install
npm run dev      # http://localhost:3000
npm run build
```

## Edit content
Everything lives in `lib/data.ts` — name, headline, projects, skills, education, links.
To add a project, append an object to `projects` (image goes in `public/assets/`).

Optional env vars (see `.env.example`): contact email shown on the page, and EmailJS overrides.

## Structure
- `app/` — layout, global styles/tokens, page
- `components/` — navbar, hero, projects, about, skills, contact, footer
- `lib/data.ts` — all content
