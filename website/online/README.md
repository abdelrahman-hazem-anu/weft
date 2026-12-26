# The free copy

A shop needs a server for its database, and servers cost money. This folder makes a copy that needs none: a plain folder of files that any host for simple websites, such as GitHub Pages, can show for free.

    npm run build:online     makes it in website/dist-online
    npm run test:online      runs the tests of the server, and a few more, on the copy

## How it works

The pages are the same as those of the real shop. Only the place where they send their questions is different.

    pages  ->  page.js  ->  worker.js  ->  app.js  ->  server/routes and server/lib  ->  database.js  ->  sql.js

- `worker.js` runs in the background of the page, where the server would be. It uses the same code as the real server for prices, stock, roles and reports. `app.js` is the little bit of Express that this code needs.
- `sqljs/` is SQLite itself, translated so that a browser can run it ([sql.js](https://github.com/sql-js/sql.js) 1.17.0, MIT licence in the folder). `database.js` gives it the same few functions as `server/db/index.js`, so all tables, rules, triggers and views are the real ones.
- `drawer.js` keeps the visitor's copy of the database in their own browser (IndexedDB). It is still there after a reload and on the next visit.
- `build.mjs` makes the first database from `server/seed`, builds the pages, and writes one file for every address of the shop.

## What is different for visitors

- **Everyone has a shop of their own.** An order made on one phone is not in the dashboard of another. The real shop, with `npm run setup`, has one database for everybody.
- **The dashboard has no password.** The sign-in page has three buttons: owner, manager and staff. There is nothing to protect, because each visitor only changes their own copy. No password is stored in the files, and the addresses of the made-up customers end in example.com.
- **The sample sales move with the calendar**, so the dashboard always shows the last days.
- "Start again" in the settings of the dashboard brings the first copy back.

Nothing that a visitor types leaves their browser. No money changes hands and nothing is sent, here or in the real shop.
