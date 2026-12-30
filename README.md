# OfficeCrush

A dating web app for people with a work email. Next.js 16, React 19, TypeScript, MySQL, Socket.IO and WebRTC in one Node process.

## Run it

You need Node 22+ and MySQL 8 or MariaDB 10.4+ (XAMPP's MySQL works). One command runs both halves on one address.

## Folders

```
frontend/            what people see (Next.js, React)
  src/app/           pages
  src/components/    screens and controls
  public/            pictures, GIFs, logo
backend/             everything that touches data
  server.ts          starts the site: answers /api itself, hands other addresses to the frontend
  src/api/           API routes: src/api/v1/auth/login/route.ts answers /api/v1/auth/login
  src/lib/           sessions, encryption, database, chat, calls, payments, email
  src/shared/        rules and types the pages also use (imported there as @shared/...)
  database/          migrations
  scripts/  tests/  storage/  .env
```

The frontend may import only from `backend/src/shared`, never from `backend/src/lib`. Run commands from the top folder. `npm run dev` restarts by itself when a backend file changes.

```
npm install
npm run setup          # creates .env with new keys, the database, and 12 example members
npm run dev            # http://localhost:3100
npm run admin:create -- you@company.com
```

`setup` connects as MySQL user `root` with no password, XAMPP's default. If yours differs, copy `backend/.env.example` to `backend/.env`, edit `DATABASE_URL`, fill in the two key settings with `node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"` (prefix the first with `k1:`), and run `npm run setup`.

Example logins: `ava@northwind.example` and `leo@bluepeak.example`, password `office-demo-2026`. Open them in two different browsers to try matching, chat and calls. Until an email server is set at `/admin/email`, email codes are printed in the terminal running the server. To sign up yourself, use any address on a company domain.

For production: `npm run build && npm start`.

## Mobile app

`mobile/` is the Android and iPhone app, made with React Native (Expo). It uses the same backend, accounts, chats and calls as the website, and has its own packages, so install them once with `npm --prefix mobile install`.

**Try it on your phone**

1. Install **Expo Go** from the Play Store or App Store. Put the phone on the same Wi-Fi as this computer.
2. Start the website (`npm run dev`), then in a second terminal run `npm run mobile`.
3. Scan the QR code: on Android inside Expo Go, on iPhone with the Camera app.

If the app can't connect, Windows Firewall is probably blocking Node.js. Allow it for your Wi-Fi network (ports 3100 and 8081). A "Block" rule for Node.js wins over an "Allow" rule, so remove the blocking one.

Voice and video calls need parts that Expo Go doesn't include, so they only work in an installed build.

**Make an installable app**

Put the live address of the website, which must be https, in `mobile/.env` as `EXPO_PUBLIC_API_URL` (for cloud builds, set it with `eas env:create`). Then, inside `mobile/`:

- Expo's cloud: `npx eas-cli build -p android --profile preview` makes an APK. `-p ios` makes the iPhone app and needs an Apple Developer account.
- This computer: `npm run android` with Android Studio installed. iPhone builds need a Mac.

**Good to know**

- `src/app` holds the screens, `src/components` the parts, `src/lib` the connection to the backend. Options, limits and prices come from `backend/src/shared`, the same files the website uses.
- The app identifies itself with `x-oc-client: app` and keeps its login in the phone's secure storage instead of a browser cookie. The admin console is only on the website.
- Calls ring while the app is open. Ringing a closed app needs push notifications (Firebase and Apple), which aren't set up.
- Apple and Google may require their own in-app payments for paid plans sold inside a store app. Check their rules before you submit.

## Encryption

- Emails, names, birth dates, profile fields, preferences, messages, reports and notifications are encrypted with AES-256-GCM before they reach MySQL (columns ending `_enc`). Each value has its own IV and is bound to its table, column and row. Photos are encrypted files in `backend/storage/`.
- Columns ending `_bidx` are keyed hashes used to find an email or filter by gender, birth year and place. Someone holding a copy of the database can see which rows share a value, but not the value.
- Passwords use Argon2id and are never decryptable. Session tokens and email codes are stored as hashes.
- Not encrypted: email domains, who liked or matched whom, timestamps, statuses, and staff notes.
- Messages are encrypted at rest, not end to end: the server holds the keys in `backend/.env`.
- **Back up `backend/.env` separately from the database. Without `ENCRYPTION_KEYS` the data can't be recovered.** To rotate, put a new `id:key` first and keep the old one after it.

## Calls

Audio and video travel directly between browsers over WebRTC. Browsers only allow the camera and microphone (calls, voice messages and chat photos) on `https://` or `localhost`, so testing from a phone needs https. Some networks block direct connections; set `TURN_URLS` and `TURN_SECRET` for a coturn server. `TURN_RELAY_ONLY=true` stops callers learning each other's IP address.

## Chat

- Text, emoji, voice messages (up to 2 minutes), photos (up to 6 at once, by file, paste or drag), live camera, GIFs, replies, emoji reactions, unsend. Double-tap a message to like it; on a phone, press and hold for options or swipe to reply.
- Voice messages are converted to 16 kHz mono WAV in the browser so they play everywhere; the server rebuilds the file from its samples.
- Chat pictures are re-encoded (which removes location data). Pictures and voice messages are stored encrypted in `backend/storage/`, and served only to the two people in the match. Files attached to a report are copied so moderators can still review them.
- 12 GIFs are built in (`frontend/public/stickers`). Setting `GIPHY_API_KEY` adds web search; search words and previews then go to GIPHY.

## Rules worth knowing

- Plans: Free, Basic, Medium and Pro. Prices, days and like limits are edited at `/admin/plans` (super administrator). An administrator can change one member's plan at `/admin/users`, without payment and with no end date.
- A paid plan is a one-off payment for a number of days; nothing renews. Buying the same plan adds days. Moving up converts the time left at the two daily prices. A plan that has ended counts as Free at once.
- The wait starts when the last one is used. A batch that isn't finished refills one wait after its first like or pass. Likes made from the Likes page count too.
- Discover shows the newest members first.
- Who to meet, age, place and colleagues work both ways: two people only see each other if both sides fit. The optional filters (height, education, interests and so on) only narrow what the person using them sees.
- Optional details and their filters come from one list, `DETAILS` in `backend/src/shared/filters.ts`. Add an entry there and it appears in the profile form, the filters and the profile view.
- A pass can later become a like from the Likes page. A like can't be withdrawn; unmatch instead. An unmatched pair is never shown to each other again.
- Unmatching or blocking closes the chat for both people at once. Messages are deleted after 30 days.
- Only an email address on a company domain is needed to join. No company name, website or approval. Personal and throwaway providers are refused (`backend/src/lib/domains.ts`), and staff can block any domain at `/admin/domains`.
- Colleagues on the same email domain don't see each other unless both turn that on.
- New profiles and photos wait for review at `/admin/moderation`. Edits to an approved profile stay live and join the queue.
- Moderators can't open chats. They see only messages a member attaches to a report.
- Roles: `moderator` (profiles, reports), `admin` (plus email domains, members, audit log), `super_admin` (plus settings).

## Email

A super administrator enters the email server (SMTP) at `/admin/email`. The settings are checked by logging in to the server, stored encrypted, and used at once. There is a button to send a test email. Without them, a site on `http://localhost` prints codes in the terminal, and a public site can't send codes.

## Payments

Payments use Razorpay payment links, so members pay on Razorpay's page and card or UPI details never reach this server.

1. In the Razorpay dashboard, create API keys. Enter them at `/admin/payments` as a super administrator. They are checked with Razorpay, stored encrypted, never shown again, and work at once. Use `rzp_test_` keys first.
2. On the same page, create a webhook secret. In Razorpay, add a webhook with the address shown, that secret, and the event `payment_link.paid`. It gives a member their plan even if they close the page right after paying.
3. Refunds are made in Razorpay; then change the member's plan.

With no keys, a site on `http://localhost` offers a pretend payment. A public site never does. The server always asks Razorpay whether a payment link was paid; it never trusts the browser or the webhook's contents.

## Tests

`npm run build && npm test`. The end-to-end tests drop and recreate a database called `officecrush_test`.

## Before a public launch

- Set `APP_URL` to the https address, an email server and live Razorpay keys in the admin console, a dedicated MySQL user, and TURN. Don't seed the example data.
- Run one server process. Rate limits, presence and ringing calls live in memory; several processes need Redis.
- Have a lawyer review `/privacy` and `/terms`, which are drafts, and add a staffed support address.

`npm run brand` regenerates the logo files and icons.

## Copying this project

`backend/.env` is never committed: it holds the encryption keys. On a new computer, `npm install` and `npm run setup` create fresh keys and a demo database.

`backend/database/backup/officecrush_db.sql` is a copy of the demo database. It is only readable with the `.env` it was made with, so to use it, copy that file across privately as well. It has no staff accounts; make one with `npm run admin:create`.
