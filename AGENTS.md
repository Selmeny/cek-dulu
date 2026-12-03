## Product

Cek Dulu is a static Bahasa Indonesia site. The home page asks the reader to pick one role and shows that role's checklist. The checklist is the minimum baseline for the role. It is not a guarantee against every attack. Each open item starts with the action. NIST, ISO, and Indonesian law notes stay under that action. Marks stay in the browser. Do not add accounts, stored forms, or third-party analytics.

## Where to edit

Roles live in `src/data/roles.ts`. Each situation is one Markdown file in `src/content/situations/`. Source ids live in `src/data/sources.ts`. The situation schema is in `src/content.config.ts`.

## Check

`npm run check` builds the site and checks the role checklists, the source links, and the store rules.

## Development

When starting the dev server, use background mode:

```
astro dev --background
```

Manage the background server with `astro dev stop`, `astro dev status`, and `astro dev logs`.
