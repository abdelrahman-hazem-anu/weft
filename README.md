# WEFT: a clothing shop

**[Open the shop](https://abdelrahman-hazem-anu.github.io/weft/)**. It runs in your browser, for free. You get a copy of your own, so order what you like and change what you like. For the dashboard press "Sign in" and then "Owner"; there is no password.

[![The front page of WEFT](website/client/public/share.jpg)](https://abdelrahman-hazem-anu.github.io/weft/)

An online clothing shop with accounts, orders and its own admin dashboard. It sells 31 pieces for women and men: coats and jackets, tailoring, knitwear, sweats, tees and shirts, trousers and skirts. Prices are in EGP and orders go to cities in Egypt. It is a class project: everything works, but nothing is really sold, sent or charged.

- **Colours.** Light grey and charcoal, with one loud red.
- **Effect.** Cloth. The front page hangs a real, moving red cloth on the shop's own rail: pull it with the mouse or a finger. The photos hang from clips on a line, a red cloth falls over the page when you go to another one, and a red thread with a needle runs down the front page as you scroll.
- Why it looks the way it does is in [`website/DESIGN.md`](website/DESIGN.md).

## Run it

You need **Node.js 22.13 or newer** (the LTS version from https://nodejs.org). No database program has to be installed: the shop keeps everything in one SQLite file, and SQLite is part of Node.js.

```
git clone https://github.com/abdelrahman-hazem-anu/weft.git
cd weft/website
npm install
npm start
```

The shop is then at http://localhost:3072 and its dashboard at http://localhost:3072/admin.

**Logins.** There are no passwords in this repository. The first start invents them and writes them to `website/logins.json` on your computer: one for each role (owner, manager, staff) and one for all sample customers.

For changing the code, `npm run dev` shows every change at once at http://localhost:5272.

## What customers can do

- The photos are in full colour and hang still. Press one to look closer at the spot you pressed.
- The look book flips tops and bottoms separately, so you can put an outfit together and add both at once.
- The size finder is a measuring tape round a person: pull it to your own number and it answers with your size.
- Each piece has its washing label, read from the database.
- Buy as a guest or with an account, with extras for each item and a promo code, and pay at the door or by card. Card numbers are checked but never stored: only the brand and the last four digits are kept.
- Follow an order with its number and a phone number. With an account they can also cancel it until it is packed, save favourites, and change their details and password.
- Use the shop on a phone, with the keyboard only, or with less movement (the "reduced motion" setting of the device).

## What the team can do

The admin has its own look: tabs along the top ("Cutting room"). Each person gets one of three roles, and the server checks the role on every request:

| Page | Staff | Manager | Owner |
|---|---|---|---|
| Overview: sales by day, which sizes sell, what to cut next, when people order, best sellers, kinds, cities and extras | yes | yes | yes |
| Orders: filter, search, move on, cancel or take back, print a packing slip | yes | yes | yes |
| Stock: what is low, count and restock, every movement | yes | yes | yes |
| Products: words, prices, photos, colours and sizes | look only | yes | yes |
| Orders as a CSV file for Excel | | yes | yes |
| Customers, promo codes, and the log of who did what | | yes | yes |
| Team: add people, change roles, block, new passwords | | | yes |
| Settings: delivery price, free delivery from, the line at the top | | | yes |

The overview covers 7 days, 30 days, 90 days or a year, always compared with the time before. Every chart can also be read as a table.

## The database

`website/data/store.db` is one SQLite file with 15 tables, 3 views and 11 triggers. It is made from [`website/server/db/schema.sql`](website/server/db/schema.sql) the first time the shop starts. To look inside, open the file with [DB Browser for SQLite](https://sqlitebrowser.org).

| Tables | What they hold |
|---|---|
| `account`, `session` | Customers and the team in one table with a role, and who is signed in. Passwords are stored as salted scrypt hashes. |
| `category`, `product`, `product_image`, `variant`, `extra` | What is sold. A variant is one colour in one size, with its own code (WF001-01) and stock. |
| `orders`, `order_item`, `order_event` | What was bought at which price, and every step of the way to the door. |
| `stock_move` | Every change of the stock, with its reason. |
| `promo`, `saved`, `setting`, `admin_log` | Promo codes, favourites, settings, and what the team did. |

The important rules are kept by the database itself, so no part of the website can forget them:

- Nobody can buy more than there is: a trigger takes the stock with each order line, and an order that asks for too much is refused as a whole.
- Cancelling or taking back an order puts the stock back, once, and writes it down.
- The amounts of an order have to add up, and cannot be changed afterwards. Orders cannot be deleted.
- A finished order cannot be moved again, and there is always at least one active owner.

**Sample data:** 6 categories, 31 products, 192 colour and size combinations in stock, 6 extras (initials in red thread, hemming, care), 5 promo codes, 70 customers and 320 orders over the 120 days before the shop was first opened, and one login for each role.

## Folders

| Path | What is in it |
|---|---|
| `website/client/src/shop/` | The pages and the effect of this shop |
| `website/client/src/skin/` | The look of its admin |
| `website/client/src/admin/`, `common/`, `core/` | The admin pages, the bag, checkout and account, and the small tools they share |
| `website/client/public/` | Photos, 3D files and fonts |
| `website/server/` | The API (Express). What it promises is written in [`server/CONTRACT.md`](website/server/CONTRACT.md) |
| `website/server/seed/catalog.js` | The products, the promo codes and the sample team |
| `website/online/` | The free copy for GitHub Pages ([how it works](website/online/README.md)) |
| `website/shared/` | Rules for names, emails, phones and cards, used by the pages and by the server |
| `website/shop.config.js` | Name, order prefix and ports |
| `website/data/` | The database and uploaded photos (made on the first start) |
| `website/logins.json` | The sample logins (made on the first start). It is private and never goes to GitHub |

## Commands

Run these inside `website/`:

| Command | What it does |
|---|---|
| `npm start` | Builds the pages and starts the shop |
| `npm run dev` | Starts the shop for changing the code |
| `npm test` | 19 tests of the server: checkout, stock, roles, sign-in, reports |
| `npm run build:online` | Makes the free copy in `website/dist-online` |
| `npm run test:online` | The same tests on the free copy, and 3 more (needs Node.js 22.15) |
| `npm run reset-data` | Fresh sample data (asks first) |

`PORT` changes the port and `DATA_DIR` the place of the database. If you ever put the shop online, set `NODE_ENV=production`: the logins of the sample team are refused there until their passwords are changed.

## Credits

- **The photos** come from [Unsplash](https://unsplash.com/license) and are free to use. They were cropped, and a few printed words were taken off the clothes. The double-breasted jacket, the rib crew and the heavy hoodie were black and white photos; they were coloured for this shop. Thank you to Ahmed Sharif, Alex Larrondo, Ali Choubin, Alireza Dolati, Ato Aikins, Brian Lawson, Devin Santiago, engin akyurt, Erik Mclean, Ernest Flowers, Gabriel Martin, Idowu Emmanuel, Jacob Kahler, Jeremy McGilvrey, ola szkolda, Olha Ivanova, otabek xatipov, Pesce Huang, Praise Judah, Prateek Saxena, Rashmi Kalburgie, Redicul Pict, Temuujin Purevjav and Zaven Baghdasaryan. Who took which photo is on the shop's About page.
- The people in the photos and the photographers have nothing to do with this shop. Names, cloths, prices, sizes and stock are made up.
- **Typefaces:** Archivo by Omnibus-Type and Sofia Sans Condensed by Lettersoup, both SIL Open Font Licence 1.1 (the licences are in `website/client/public/fonts/`).
- **Tools:** Node.js with SQLite, Express, React, Vite and plain WebGL.
