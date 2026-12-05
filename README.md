# Restaurant QR Ordering Platform

A super admin registers restaurants. Each restaurant gets its own sign-in, its own four staff portals
(Admin, Reception, Kitchen, Waiter), its own menu, tables, QR codes and data, plus a guest menu that opens
when a guest scans the QR code on a table.

## Signing in
- The site opens on a sign-in page. The super admin and every restaurant sign in there with a username and password.
- First start: the server log prints a one-time **setup code**. Open the site, enter the code and choose the
  super admin's username and password (at least 10 characters). On Render the log is in the service's **Logs** tab.
  Instead, you can set `SUPERADMIN_USERNAME` and `SUPERADMIN_PASSWORD` as environment variables before the first start.
- Super admin portal: a dashboard of all restaurants (sales today, 7 and 30 days, orders, live orders, tables in use,
  best seller, contact details), and buttons to register a restaurant (details, logo, username, password, number of tables),
  edit it, reset its password, pause its access, or remove it (removed restaurants can be restored).
- A restaurant signs in, chooses a portal, and enters that portal's PIN. The PIN is asked every time a portal is opened.
  Starting PINs: Admin 1111, Reception 2222, Kitchen 3333, Waiter 4444. Change them in Admin > Settings.
- Pausing a restaurant or changing its password signs its staff out at once. Guests of a paused restaurant cannot order.
- Upgrading from the single-restaurant version: the existing restaurant, its data and its printed QR codes are kept.
  It appears in the super admin portal as the first restaurant: edit it to give it a username and password.

## Security
- Passwords are stored only as scrambled hashes (scrypt). Sign-ins are signed passes that cannot be forged, and each
  restaurant can only ever reach its own data, backups and restore points.
- Wrong passwords, PINs and codes: 8 tries per device, then a 2-minute wait; and 20 tries per account from anywhere
  together, then a 10-minute wait that doubles each time (up to 2 hours). Devices already signed in keep working.
- Two-step sign-in for the super admin (Account > Turn on): signing in also needs a 6-digit code from an
  authenticator app such as Google Authenticator or Microsoft Authenticator.
- "Keep me signed in on this device" is off by default: the sign-in then ends when the browser closes (or after 12 hours).
  Admin > Settings > "Sign out every device" ends every sign-in of the restaurant at once.
- Admin > Settings > "Staff open each table before guests can order": a photo of a QR code taken earlier cannot be used
  to order from elsewhere. A table also accepts at most 3 orders waiting for confirmation.
- Activity logs: Admin > Activity (sign-ins, wrong PINs and passwords, menu, price, PIN and table changes, payments,
  backups and restores) and Super admin > Activity (sign-ins and every change to restaurants).
- Backup files contain no PINs. Restoring one keeps the PINs in use.
- Super admin > Removed > "Delete forever" permanently deletes a removed restaurant and all its data.
- Lost super admin password or phone: in Render > Environment add `SUPERADMIN_RESET=yes`, `SUPERADMIN_USERNAME` and
  `SUPERADMIN_PASSWORD` (at least 10 characters), and let the service restart. Sign in with them (two-step sign-in is now off),
  then delete those three settings straight away.
- Also: use strong, unique passwords, change the starting PINs, and turn on two-step sign-in for your Render, Neon and GitHub accounts.

## How it works
1. Admin > Menu: add categories (Starters, Drinks, ...) and items with photos.
2. Admin > Tables & QR: enter how many tables you have, print the QR codes and put one on each table.
3. A guest scans the code, orders and follows the order live. They can call a waiter or ask for the bill.
4. Reception confirms the order (the bell rings until they do) and it goes to the Kitchen as "Cooking".
5. The Kitchen rings for each new ticket, then taps "Food is ready". The Waiter portal is alerted and serves it.
   The Waiter portal also rings when a guest calls a waiter or asks for the bill, until someone answers.
6. Reception closes the table when the guests pay. Sales and top sellers show on the Admin dashboard.

## Changing or cancelling an order
- Until the restaurant confirms it, the guest can change the quantities of their order or cancel it from
  "Your orders" on their phone. Anything new is simply a new order. Reception sees the change at once.
- Once the order is confirmed, the guest's phone says to call a waiter. Reception or the Admin then taps the order
  (Front desk > In progress, the table, or Admin > Orders) and taps Change: change quantities, take items off, add
  items from the menu, or cancel the order. This works until the table pays, so a dish sent back after it was served
  can also be taken off the bill.
- The Kitchen screen rings and shows what changed on the ticket (or that the order was cancelled), the Waiter screen
  shows it on orders ready to serve, and the guest sees the change on their phone.
- Every change and cancellation by staff is kept in Admin > Activity, with who made it and the reason if one was given.
  Cancelled orders are never charged and are counted with rejected ones in the reports.

## Reports
- Admin > Reports (each restaurant) and Reports in the super admin portal show any period over the whole history,
  archived orders included: this month, last month, this year, last year, all time, or any dates.
- A restaurant sees its sales, bills, average bill, orders, items sold, sales by day, month or year, top selling items,
  how guests paid, sales by day of the week and the busiest hours. It can download sales by day and all items as
  CSV files (they open in Excel or Google Sheets).
- The super admin sees every restaurant side by side (sales, bills, average bill, orders) with the total of all of them,
  and can download that table, or each restaurant by month, as CSV files.
- Download PDF (both): an A4 report of the period on screen, ready to print or send. It is made on the device itself
  in about a second, so it also works for long periods and in any language the device can show.
- The database adds the totals up itself, so a report stays quick with years of orders.

## Where the data is kept
- With a database (recommended for hosting): set DATABASE_URL to a PostgreSQL connection address.
  Everything is stored there, photos included. Nothing is kept on the server's own disk.
- Without one: files in the `data` folder (fine on a computer in the restaurant that you back up).

Protection in both cases:
- A change is only confirmed to the staff after it is stored. If the database cannot be reached, the change is refused with a message and nothing is half-saved.
- If two copies of the server use the same database, neither can overwrite the other's changes.
- A restore point is made every day: all of the last 7 days are kept, then one per week up to 30 days, plus one before every restore (Admin > Settings > Data safety).
- Admin > Settings > Download backup saves everything, all past orders included, to one file. Keep a copy somewhere else.
- Orders and sales older than 35 days move to an archive inside the same database, so the system stays fast. They are kept, and included in backups.
- A damaged data file is never replaced: the server stops and says which backup to use.

Speed with a busy restaurant:
- In the database, every order and every sale is a row of its own, so a change (a new order, "Food is ready", a paid bill)
  writes only that order instead of the restaurant's whole history. With 10,000 orders a change takes about 5 ms.
- Data from an earlier version is converted the first time it changes; nothing needs to be done. This cannot be undone by
  going back to an earlier version of the app: take a backup file first if you might want to.
- Pages, scripts and data are sent compressed. A staff screen loads its data once, then receives only what changes
  (about half a KB per change). The Admin screen of a restaurant with 10,000 orders loads about 250 KB instead of 5.6 MB.

## Free hosting: Render (app) + Neon (database)
1. Database: make a free account at neon.tech and create a project. Copy its connection string
   (it starts with `postgresql://` and ends with `?sslmode=require`).
2. Code: make a free GitHub account, create a private repository, and upload all files from this folder (not `node_modules` or `data`).
3. App: make a free account at render.com, choose New > Web Service and pick the repository.
   - Build command: `npm install --omit=dev`
   - Start command: `node server.js`
   - Instance type: Free
   - Environment: add `DATABASE_URL` with the Neon connection string. Never put it in the code.
4. Render gives an address like https://restaurant-system-xxxx.onrender.com. Open it: the first time it asks for
   the setup code from Render's Logs tab and creates the super admin.
5. In the super admin portal, register each restaurant. The restaurant signs in, opens Admin, checks
   Settings > Data safety says "Saved in a database", changes the PINs, and prints the QR codes from Tables & QR.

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
