# Church Dinner — tickets & check-in

A small app for the church dinner. Payments happen outside the app; once the
team confirms someone has paid (e.g. on WhatsApp), they add the person here.
Each guest gets a personal QR ticket that admits **one person, scanned once**.

## What it does

- **Add a paid guest** — name + email. Invalid or duplicate emails are rejected.
- **Send email / Send again** — emails the guest a place-card ticket (QR code
  with their name on it). The button label follows the `emailSent` flag, and
  failures (e.g. a bad address) are shown on the row so you can edit and resend.
- **WhatsApp** — share the guest's ticket link straight into WhatsApp. Guests
  can also share/save their ticket image from their own ticket page.
- **Edit / Remove** — fix a name or email anytime. Changing the email resets
  the "sent" status so you remember to resend.
- **Scanner** (`/scan`) — point a phone camera at a ticket. Green = welcome in,
  amber = already checked in (with the time), red = not on the list. The
  "Checked in" tab updates as people enter.

## Running it

```bash
npm install
npm run dev        # http://localhost:3000
```

Sign in with the password from `.env.local` (`ADMIN_PASSWORD` — change it!).

## Configuration (`.env.local`)

| Variable | What it is |
| --- | --- |
| `ADMIN_PASSWORD` | Shared password for the team dashboard |
| `EVENT_NAME` / `NEXT_PUBLIC_EVENT_NAME` | Event name shown on tickets, emails and pages (keep both the same) |
| `APP_URL` | Public URL of the deployed app — used inside QR codes and email links. **Must be set to the real domain before sending tickets.** |
| `SMTP_HOST/PORT/USER/PASS` | Mail server credentials |
| `MAIL_FROM` | The "from" line on ticket emails |

### Sending email with Gmail

1. Turn on 2-step verification on the Gmail account.
2. Create an App Password: <https://myaccount.google.com/apppasswords>
3. Put the Gmail address in `SMTP_USER` and the 16-character app password in
   `SMTP_PASS`. Leave `SMTP_HOST=smtp.gmail.com`, `SMTP_PORT=465`.

## Deploying

The app stores its guest list in a SQLite file at `data/dinner.db`, so it needs
a host with a **persistent disk** — e.g. Railway, Fly.io, Render (paid disk),
or any small VPS. Serverless hosts like Vercel will lose the database between
deploys. The scanner needs the site on **HTTPS** for camera access (any of the
hosts above provide this automatically).

```bash
npm run build
npm start
```

Back up `data/dinner.db` before the event day, just in case.
