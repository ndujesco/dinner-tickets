# Church Dinner tickets & check-in

A small app for the church dinner. Payments happen outside the app; once the
team confirms someone has paid (e.g. on WhatsApp), they add the person here.
Each guest gets a personal QR ticket that admits **one person, scanned once**.

## What it does

- **Add a paid guest**: name + email. Invalid or duplicate emails are rejected.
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

| Variable | What it is |
| --- | --- |
| `ADMIN_PASSWORD` | Shared password for the team dashboard |
| `EVENT_NAME` / `NEXT_PUBLIC_EVENT_NAME` | Event name shown on tickets, emails and pages (keep both the same) |
| `APP_URL` | Public URL of the deployed app, used inside QR codes and email links. **Must be set to the real domain before sending tickets.** |
| `MONGODB_URI` | MongoDB Atlas connection string; the database name in the URI path (`churchDinnerDB`) is where guests are stored |
| `SMTP_HOST/PORT/USER/PASS` | Mail server credentials (Gmail: port 587) |
| `MAIL_FROM` | The "from" line on ticket emails |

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
