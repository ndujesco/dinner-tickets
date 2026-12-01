# December Unscripted tickets & check-in

Tickets for December Unscripted at St Anthony Catholic Church, AIT Road,
Alagbado, Lagos: Sunday, 27 December 2026, 5:30pm prompt, on the church premises.

Payments happen outside the app. Once the team confirms payment, they add
paid guests here and send their personal QR tickets.

## Passes

| Pass | Price | Admission |
| --- | --- | --- |
| Picasso Pass | ₦5,000 | One person, one scan |
| Unscripted Pass | ₦3,000 | One person, one scan |
| Kiddies Pass | ₦1,000 | One person, one scan |

The flyer does not specify benefits or age limits for the passes. None are
assumed in the app. Pass names, prices and event details live in `lib/event.ts`.
The old dress code and table-for-six offering do not apply to this event.

## What it does

- Add 1–10 passes of the selected type per purchase. Every pass has its own
  QR code. Repeat purchases with the same email join the buyer’s group,
  including purchases of a different pass type.
- Send one email containing all of a buyer’s passes, with a separate image
  and link for each guest to forward. Guests can arrive separately.
- Copy ticket links for WhatsApp or SMS; email is optional. Guests can save
  or share their ticket image from their ticket page.
- Edit names, email addresses and pass types. Changing an email or pass
  resets the sent status so the updated ticket can be sent again.
- Send a reminder to every buyer, with the event details and all their links.
- Scan tickets at `/scan`: green means welcome, amber means already used,
  and red means the code is not on this event’s list. Admission is atomic:
  simultaneous scans cannot both admit the same ticket.
- Email every activity report to both Chizzy (`oforjamachinazo@gmail.com`)
  and the church media team (`saccmediateam@gmail.com`). The recipient list
  is configured in `lib/event.ts` (`ACTIVITY_EMAILS`).

## Event data

December Unscripted uses the `guests_december_unscripted_2026` collection in
MongoDB. Existing Starlight records remain in the original `guests`
collection. They are not relabelled, included in reminders or admitted by
the new event’s scanner. No records are deleted by this change.

The voice-note transcript is in `docs/voice-note-transcript.txt`. Chizzy asked
to reuse the existing process for a new event. The later WhatsApp messages
supply the new name; the flyer supplies the date, time, venue, three passes,
prices and Christmas styling.

## Handover and branding

See [HANDOVER.md](HANDOVER.md) for the full architecture, route contracts,
event-day runbook, domain-change procedure and known limitations.
Event previews and DU icons are generated in code. Personal ticket pages
use the event artwork for sharing and carry `noindex` metadata.

## Running it

```bash
npm ci
cp .env.example .env.local  # fill in your own configuration
npm run dev        # http://localhost:3000
```

Sign in with `ADMIN_PASSWORD` from `.env.local`.

## Configuration (`.env.local`)

| Variable | Purpose |
| --- | --- |
| `ADMIN_PASSWORD` | Shared password for the team dashboard |
| `APP_URL` | Public HTTPS URL, used in QR codes and email links |
| `MONGODB_URI` | MongoDB connection string, including the database name |
| `SMTP_HOST/PORT/USER/PASS` | Mail server configuration and credentials |
| `MAIL_FROM` | Sender displayed on ticket emails |

Set `APP_URL` to the deployed domain before sending tickets. The scanner
requires HTTPS or localhost for camera access. Configure the mail sender
for the organising team before sending real emails. Activity reports go
to both addresses listed above.

```bash
npm run lint
npm run build
npm start
# In another terminal, while the server is running:
npm run check:branding
```

Deploy on the existing host, or import the repository into Vercel and set
the environment variables in its project settings. Ensure the database’s
network rules allow the chosen host to connect.

## Regression tests

Install a local MongoDB server (`mongod` on PATH), then run:

```bash
npm run test:install-browsers
npm test
npm run lint
npm audit
```

The 49-test suite builds the production app and starts its own authenticated
MongoDB plus SMTP capture on loopback. It covers API operations and browser
flows in desktop Chromium and mobile WebKit without using live guests or
sending bulk test messages. `npm run check:runtime` verifies that the built
image/mail routes include native Sharp and libvips files. See
[docs/TEST_REPORT.md](docs/TEST_REPORT.md) for coverage and deployment evidence.
