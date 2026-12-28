# Cek Dulu

Site in Bahasa Indonesia. A person who is not an IT worker picks one role and marks the minimum baseline for that role.

The list is not a guarantee against every attack. Marks stay in the browser. Each situation also has a page that can be forwarded. The link check, the file hash, and the account guide use those same steps. The simple link rules run in the browser on the static site. The browser computes the file hash. The server handles the hash lookup and the public list lookup. The public list lookup needs the Node server with list keys.

## Commands

```sh
npm install
npm run dev
npm run check
npm run build
npm start
```

`npm run check` builds the site and checks the role checklists, the situation pages, the tool limits, and the store rules.

`npm start` serves the built site and the check routes. The public list lookup needs the Node server with list keys in the host environment: `URLHAUS_AUTH_KEY`, `MALWAREBAZAAR_AUTH_KEY`, and `SAFE_BROWSING_KEY`. Set `TRUST_PROXY=1` only when a reverse proxy in front of the server sets `x-forwarded-for`.

## Publish

GitHub Pages serves the site from `main` at `https://selmeny.github.io/cek-dulu/`.

The reader has no account. A gift has no set price. The gift path is filled in `src/data/support.mjs` when a QRIS code or an account number is ready. Page counts stay on the server. The site does not use an advertising network.
