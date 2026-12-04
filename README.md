# Restaurant QR Ordering System

Four staff portals (Owner, Reception, Kitchen, Waiter) plus a guest menu that opens when a guest scans the QR code on their table.
Default PINs: owner 1111, reception 2222, kitchen 3333, waiter 4444. Change them in Owner > Settings.

## How it works
1. Owner > Menu: add categories (Starters, Drinks, ...) and items with photos.
2. Owner > Tables & QR: enter how many tables you have, print the QR codes and put one on each table.
3. A guest scans the code, orders and follows the order live. They can call a waiter or ask for the bill.
4. Reception confirms the order (the bell rings until they do) and it goes to the Kitchen as "Cooking".
5. The Kitchen rings for each new ticket, then taps "Food is ready". The Waiter portal is alerted and serves it.
6. Reception closes the table when the guests pay. Sales and top sellers show on the Owner dashboard.

## Where the data is kept
- With a database (recommended for hosting): set DATABASE_URL to a PostgreSQL connection address.
  Everything is stored there, photos included. Nothing is kept on the server's own disk.
- Without one: files in the `data` folder (fine on a computer in the restaurant that you back up).

Protection in both cases:
- A change is only confirmed to the staff after it is stored. If the database cannot be reached, the change is refused with a message and nothing is half-saved.
- If two copies of the server use the same database, neither can overwrite the other's changes.
- A restore point is made every day and kept for 30 days, plus one before every restore (Owner > Settings > Data safety).
- Owner > Settings > Download backup saves everything, all past orders included, to one file. Keep a copy somewhere else.
- Orders and sales older than 35 days move to an archive inside the same database, so the system stays fast. They are kept, and included in backups.
- A damaged data file is never replaced: the server stops and says which backup to use.

## Free hosting: Render (app) + Neon (database)
1. Database: make a free account at neon.tech and create a project. Copy its connection string
   (it starts with `postgresql://` and ends with `?sslmode=require`).
2. Code: make a free GitHub account, create a private repository, and upload all files from this folder (not `node_modules` or `data`).
3. App: make a free account at render.com, choose New > Web Service and pick the repository.
   - Build command: `npm install --omit=dev`
   - Start command: `node server.js`
   - Instance type: Free
   - Environment: add `DATABASE_URL` with the Neon connection string. Never put it in the code.
4. Render gives an address like https://restaurant-system-xxxx.onrender.com. Open it, log in as Owner,
   check Settings > Data safety says "Saved in a database", then change the PINs.
5. Put the address in Settings > "Web address for QR codes" and print the QR codes.

Free plan notes: the Render app sleeps after 15 minutes without visitors and takes up to a minute to wake.
The data is safe while it sleeps, because it lives in the database.

## Running it on a computer in the restaurant
Install Node.js 18+, then in this folder:

    npm install
    node server.js

To use the Neon database on this computer, make a file named `.env` in this folder (in Notepad: Save as type "All files", name `.env`) with one line:

    DATABASE_URL=postgresql://...your Neon connection string...

The app reads it every time it starts. Never share or upload this file.

Open it from the computer's network address (for example http://192.168.1.20:3000, not localhost) and print the QR codes from there.
Phones on the restaurant Wi-Fi can then order. To use a database here too, set DATABASE_URL before starting.

Other settings: PORT (default 3000), DATA_DIR (default ./data), DEMO_DATA=1 (sample sales for a new restaurant),
DB_SSL=no-verify (only if your database provider's certificate cannot be checked).
