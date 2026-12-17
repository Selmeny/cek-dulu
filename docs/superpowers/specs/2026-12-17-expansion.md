# Situation pages, checks, and gifts

Date: 2026-12-17

## Problem

The home page is one checklist. A person who receives a scam in chat needs a page they can open and forward. The same person sometimes needs a check of a link, a file, or a payment number. The site also needs a way to receive a gift of any amount.

## Decisions

- The home checklist stays the minimum baseline. The eight topics that were on it stay on it. Marks stay in the browser under `cek-dulu-checklist-v1`. The reader has no account.
- A new topic joins that checklist only when it is a habit to do before trouble (`group: sekali` and `checklist: true`). The five new topics are events (`group: sedang` and `checklist: false`). They appear under "Kalau ini terjadi" and on their own pages.
- Each situation page is rendered from the same Markdown file. The page title uses `searchTitle`. The page shows one forward sentence and a WhatsApp link. The mark stays on the home checklist.
- The link check and the file hash run on the server. The file stays on the phone. The browser sends a SHA-256 hash. The server sends an address with the query string removed, and only when a list key is present. The server does not store the raw link, the file, or the account number.
- A listed result is a warning. An unlisted result still tells the person to open the official app. When the list cannot be read, the page says so and keeps the careful action.
- The account page gives the transfer steps. It does not show a report count. A count waits until `src/data/account-source.mjs` has `enabled: true`, a `sourceId` that exists in `src/data/sources.ts`, and a legal review of the wording.
- A gift has no set price. The Dukung page shows a QRIS code or an account number only after those values are filled in `src/data/support.mjs`. Until then the page says the path is waiting. The December 2026 note records that there is no host bill and no gift record yet.
- Page counts store a path, a day, and a result class. They store no name and no address. The next situation is the event page with the most views. Empty counts choose nothing.
- Two session scripts are on `/sesi/`. A school group and a seller group can run them. The site does not record who attended.

## Sentences the pages keep

Link listed: "Daftar publik menandai tautan ini. Jangan buka."

Link unlisted: "Daftar publik tidak menandai tautan ini. Tetap buka aplikasi resmi sendiri."

Link unread: "Daftar publik tidak terbaca sekarang. Tetap buka aplikasi resmi sendiri."

File listed: "Hash berkas ini ada di daftar publik. Jangan pasang."

File unlisted: "Hash ini tidak ada di daftar publik. Itu bukan bukti berkas ini aman."

Account: "Berhenti. Cek nama penerima di aplikasi bank atau dompet resmi sebelum kamu tekan bayar."

Gift waiting: "Jalur hadiah muncul di halaman ini setelah QRIS atau nomor rekening dipasang."

## Host

`astro build` still writes the static site for GitHub Pages. `npm start` serves that site and the check routes. List keys stay in the host environment: `URLHAUS_AUTH_KEY`, `MALWAREBAZAAR_AUTH_KEY`, and `SAFE_BROWSING_KEY`. The dev server exposes the same routes.
