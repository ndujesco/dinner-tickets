# Starlight Dinner ’26 tickets & check-in

A small app for the Starlight Dinner ’26 (Saturday, 14th November 2026). Payments happen outside the app; once the
team confirms someone has paid (e.g. on WhatsApp), they add the person here.
Each guest gets a personal QR ticket that admits **one person, scanned once**.

## What it does

- **Add a paid guest**: name + email, as an Individual ticket or a discounted
  **Table for 6**. Invalid or duplicate emails are rejected.
- **Table for 6**: one buyer, one QR code in their name. The ticket and email
  clearly say "table for six". At the door the scanner shows a big TABLE FOR 6
  banner telling the steward to hand the buyer 6 hand tags; the rest of the
  table enters by showing a hand tag, no QR needed.
- **Send email / Send again**: emails the guest a place-card ticket (QR code
  with their name on it). The button label follows the `emailSent` flag, and
  failures (e.g. a bad address) are shown on the row so you can edit and resend.
- **Copy ticket link**: copies the guest's ticket URL to paste anywhere
  (WhatsApp, SMS). Guests can also copy the link or save their ticket image
  from their own ticket page. Email is optional; guests without one show a
  "Needs email" tag, and Send email prompts you to add an address first.
- **Edit / Remove**: fix a name or email anytime. Changing the email resets
  the "sent" status so you remember to resend.
- **Scanner** (`/scan`): point a phone camera at a ticket. Green = welcome in,
  amber = already checked in (with the time), red = not on the list. The
  "Checked in" tab updates as people enter.

## Running it

```bash
npm install
npm run dev        # http://localhost:3000
```

Sign in with the password from `.env.local` (`ADMIN_PASSWORD`, change it!).

## Configuration (`.env.local`)

Only secrets and deploy-specific values live in `.env.local`:

| Variable | What it is |
| --- | --- |
| `ADMIN_PASSWORD` | Shared password for the team dashboard |
| `APP_URL` | Public URL of the deployed app, used inside QR codes and email links. **Must be set to the real domain before sending tickets.** |
| `MONGODB_URI` | MongoDB Atlas connection string; the database name in the URI path (`churchDinnerDB`) is where guests are stored |
| `SMTP_HOST/PORT/USER/PASS` | Mail server credentials (Gmail: port 587) |
| `MAIL_FROM` | The "from" line on ticket emails |

Event details (name, theme, date, dress code, arrival time) are plain
constants in `lib/event.ts`; edit that file to change any wording.

### Sending email with Gmail

1. Turn on 2-step verification on the Gmail account.
2. Create an App Password: <https://myaccount.google.com/apppasswords>
3. Put the Gmail address in `SMTP_USER` and the 16-character app password in
   `SMTP_PASS`. Leave `SMTP_HOST=smtp.gmail.com`, `SMTP_PORT=587`.

(Already configured in `.env.local` with the ugopeter26@gmail.com account.)

## Deploying

The guest list lives in MongoDB Atlas, so the app is stateless and deploys
anywhere. **Vercel** is the easiest (import the repo, paste the `.env.local`
variables into Project Settings → Environment Variables, deploy). Remember to
set `APP_URL` to the deployed domain. The scanner needs the site on **HTTPS**
for camera access, which Vercel provides automatically.

Also make sure Atlas Network Access allows connections from anywhere
(`0.0.0.0/0`) since Vercel's IPs vary.

```bash
npm run build
npm start
```
