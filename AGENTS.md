## Product

Cek Dulu is a Bahasa Indonesia site for a person who is not an IT worker. The home page asks the reader to pick one role and shows that role's checklist. The checklist is the minimum baseline for the role. It is not a guarantee against every attack. Each open item starts with the action. NIST, ISO, and Indonesian law notes stay under that action. Marks stay in the browser. The reader has no account.

Each situation has its own page, a search title, and one WhatsApp sentence. Event pages stay off the checklist. The current baseline topics stay on the checklist.

The simple link rules run in the browser on the static site. The browser computes the file hash, and the server handles the hash lookup. The file stays on the phone. The public list lookup and the hash lookup need the Node server with list keys in the host environment. For a list lookup, the server sends the address without the query string, or the hash, to a public list. The server does not store the raw link, the file, or the account number. A list hit is a warning. A miss still leads to the careful action. The account page gives the transfer steps. A report count stays off until a cited source and a legal review are in place.

A gift is any amount the donor chooses. The gift path appears after a QRIS code or an account number is added in `src/data/support.mjs`. The gift buys no locked page. Page counts stay on the server: page, day, and tool result class. There is no advertising network and no reader profile.

Do not add a reader account, a stored form of personal data, or an advertising network.

## Where to edit

Roles live in `src/data/roles.ts`. Each situation is one Markdown file in `src/content/situations/`. Source ids live in `src/data/sources.ts`. The situation schema is in `src/content.config.ts`. Gift details live in `src/data/support.mjs`. Account reports live in `src/data/account-source.mjs`. The server entry is `server/index.mjs`.

## Check

`npm run check` builds the site and checks the role checklists, the source links, and the store rules.

## Development

When starting the dev server, use background mode:

```
astro dev --background
```

Manage the background server with `astro dev stop`, `astro dev status`, and `astro dev logs`. The dev server exposes the check routes.

The static pages can stay on GitHub Pages. The simple link rules run in the browser there. The public list lookup and the hash lookup need the Node server:

```
npm run build
npm start
```

List keys stay in the host environment: `URLHAUS_AUTH_KEY`, `MALWAREBAZAAR_AUTH_KEY`, and `SAFE_BROWSING_KEY`. The rate limit uses the client socket address. Set `TRUST_PROXY=1` only when a reverse proxy sets `x-forwarded-for`.
