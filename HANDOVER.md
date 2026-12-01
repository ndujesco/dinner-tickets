# December Unscripted — technical and operations handover

Updated: 1 December 2026. This document describes the source in this repository.
It does not certify the current Vercel deployment, domain, database contents or
mail delivery. Check those services separately before operating the event.

## Purpose and confirmed requirements

This is the ticket-issuing and door check-in tool for **December Unscripted**,
St Anthony Catholic Church, AIT Road, Alagbado, Lagos. The event is on
**Sunday, 27 December 2026, at 5:30pm prompt**, on the church premises.

Chizzy asked to reuse the Starlight app and its existing process for another
group. The later WhatsApp messages supplied the event name; the flyer supplied
the Christmas design, activities, date, time, venue and pass prices. The original
voice-note transcription is in `docs/voice-note-transcript.txt`; it marks the
uncertain phrases rather than treating them as requirements.

| Pass ID | Display name | Price | Admission |
| --- | --- | --- | --- |
| `picasso` | Picasso Pass | ₦5,000 | One guest, one scan |
| `unscripted` | Unscripted Pass | ₦3,000 | One guest, one scan |
| `kiddies` | Kiddies Pass | ₦1,000 | One guest, one scan |

The default is Unscripted. Pass benefits and Kiddies age limits were not supplied;
the app does not invent them. There is no table-for-six offering for this event.
Activities are sip & paint, stage play, food, karaoke, dance & good music, and
Bible trivia & Christmas quiz. The social handle is `st.anthonyalagbado`.

Payments happen outside the app. Staff confirm payment before adding a guest.
There is no checkout, payment integration, public purchase form or automatic
payment verification. The displayed ticket value is the sum of current pass
prices on the list, not a payment ledger.

## Access and responsibilities

One shared `ADMIN_PASSWORD` signs the team in. Everyone with that password can
view the list, add/edit/remove guests, email tickets, send bulk reminders and
scan passes. There are no individual accounts, named roles or separate
superadmin permissions.

The “superadmin” discussion referred to activity-email recipients. Chizzy
explicitly asked to keep her address and add the media team. Every report goes
to both addresses in `lib/event.ts` → `ACTIVITY_EMAILS`:

- Chizzy: `oforjamachinazo@gmail.com`
- Church media team: `saccmediateam@gmail.com`

Receiving these reports does not grant dashboard access. SMTP credentials
control the sending account, independently of these recipients.

## Runtime and architecture

| Component | Implementation |
| --- | --- |
| Web framework | Next.js 16.2.10, App Router, React 19.2.4, TypeScript |
| Styling | Tailwind CSS 4; Cormorant Garamond display face and Karla body face |
| Persistence | MongoDB driver 7.5; database selected by `MONGODB_URI` |
| Mail | Nodemailer 9 over configured SMTP; Gmail app passwords supported |
| QR codes | `qrcode`; codes encode the full personal ticket URL |
| PNG generation | Sharp plus fontkit paths from bundled TTF fonts |
| Camera scanner | `html5-qrcode`, loaded only on the scanner page |
| Intended hosting | Vercel; Node runtime required for database, mail and images |

```mermaid
flowchart LR
  Team[Team browser] --> Guard[proxy.ts: session check]
  Guard --> API[Protected API routes]
  API --> DB[(Event guest collection)]
  API --> Mail[SMTP delivery]
  API --> Activity[after: activity report]
  Activity --> Mail
  Guest[Guest ticket link] --> Ticket[Public ticket page]
  Ticket --> DB
  Ticket --> Image[Personal ticket PNG]
  Preview[Sharing crawler] --> OG[Public event preview artwork]
```

`proxy.ts` protects the dashboard, scanner and administrative APIs. Unauthenticated
page requests redirect to `/login`; API requests receive 401. Login, personal
ticket pages/images, branded social images/icons and `robots.txt` are public.
An unset `ADMIN_PASSWORD` cannot authenticate a cookie through the proxy.

`lib/auth.ts` and the proxy calculate the same SHA-256 token from the password.
The HTTP-only, SameSite=Lax session cookie lasts 30 days. Changing the password
invalidates existing tokens on the next request. Signing out clears this
browser’s cookie. The internal `dinner:` token prefix is retained for compatibility;
it is not visible branding. This is a small shared-password implementation, not
an identity or role-management system.

## Source map

| File or directory | Responsibility |
| --- | --- |
| `app/layout.tsx` | Site fonts, base metadata, viewport and theme colour |
| `app/page.tsx` | Dashboard, totals, guest form/list, search, purchase groups, action sheets and edit dialog; polls every 5 seconds |
| `app/login/page.tsx` | Branded team sign-in; displays event and pass details; handles connection errors |
| `app/login/layout.tsx` | Sign-in title and canonical URL |
| `app/scan/page.tsx` | Rear-camera scanner, manual entry, scan results and connection errors |
| `app/scan/layout.tsx` | Scanner title, description and canonical URL |
| `app/ticket/[code]/page.tsx` | Server-rendered personal ticket, metadata and genuine 404 for missing codes; request-level cached lookup |
| `app/ticket/[code]/share-buttons.tsx` | Copy link, native file share where supported, PNG download fallback |
| `app/not-found.tsx` | Branded unavailable-page/ticket screen |
| `app/components/brand.tsx` | Reusable DU mark and event wordmark |
| `app/components/ui-icon.tsx` | Small SVG control icons; avoids Next’s reserved `icon` filename |
| `app/components/dialog.tsx` | Modal focus containment, Escape, backdrop dismissal, scroll lock and focus restoration |
| `app/globals.css` | Palette, reusable controls/cards, branding and reduced-motion support |
| `app/opengraph-image.ts`, `app/twitter-image.ts` | Public, build-generated 1200×630 event preview PNGs |
| `app/icon.ts`, `app/apple-icon.ts` | Build-generated DU browser and home-screen icons, 64×64 and 180×180 |
| `app/robots.ts` | Crawl rules; page metadata independently carries `noindex` |
| `lib/event.ts` | Event copy, pass IDs/prices, default pass, validation and report recipients |
| `lib/db.ts` | Mongo connection, indexes, guest CRUD, purchase grouping and atomic admission |
| `lib/urls.ts` | `APP_URL` handling and personal ticket URLs |
| `lib/metadata.ts` | Shared descriptions and Open Graph/Twitter metadata |
| `lib/artwork.ts` | Bundled-font loading, fitted text paths and decorative vector helpers |
| `lib/brand-images.ts` | Event preview and DU icon generation without personal ticket data |
| `lib/ticket.ts` | 720×1040 personal ticket PNG and high-contrast QR |
| `lib/mail.ts` | SMTP transport and grouped ticket delivery |
| `lib/email-templates.ts` | Escaped, branded confirmation/reminder HTML, including mixed pass types |
| `lib/notify.ts` | Activity report HTML, running totals and delivery to both organisers |
| `next.config.ts` | External Mongo package and serverless tracing of bundled ticket fonts |
| `scripts/check-branding.mjs` | Read-only HTTP smoke checks for metadata and public artwork |
| `.env.example` | Placeholder-only configuration template; safe to track |

`tsconfig.json` enables strict checking and the `@/` import alias. ESLint uses
Next core-web-vitals and TypeScript rules. PostCSS loads Tailwind. Follow
`AGENTS.md`: consult the installed Next docs before changing framework APIs.
The GitHub repository/directory retain the legacy `dinner-tickets` name; the npm
package is `december-unscripted`. Neither renames a Vercel domain.

## HTTP routes and contracts

All administrative routes below depend on the proxy’s session guard.

| Method and path | Input / behaviour | Result |
| --- | --- | --- |
| `POST /api/login` | `{ password }` | Session cookie; 401 wrong password, 500 missing configuration |
| `POST /api/logout` | No body | Clears session cookie |
| `GET /api/guests` | No body | `{ guests }`, newest records first |
| `POST /api/guests` | `{ name, email?, type?, qty? }` | 201 `{ guests }`; trimmed name, lowercase optional email; invalid name/email/pass returns 400 |
| `PATCH /api/guests/[id]` | Any of `{ name, email, type }` | `{ guest }`; 400 invalid fields, 404 missing guest |
| `DELETE /api/guests/[id]` | No body | `{ ok: true }`; record removed, its ticket stops working |
| `POST /api/guests/[id]/send-email` | No body | Sends all passes in the purchase; 502 on mail failure with visible error |
| `POST /api/checkin` | `{ code }`, bare code or ticket URL | `{ status: "ok" | "already" | "not_found", guest? }`; missing code returns 400 |
| `POST /api/remind` | No body | One reminder per distinct nonempty buyer email; `{ sent, failed, skipped }` |
| `GET /api/ticket/[code]/image` | Public code in path | Personal PNG; 404 for missing code |

The create endpoint defaults/clamps quantity to 1–10 per request; this is not a
lifetime purchase limit. Ticket codes are normalised to uppercase on ticket and
check-in routes. A check-in HTTP 200 can represent a duplicate or unknown code;
clients must inspect `status`. Only `ok` increases the scanner’s session count.

## Data model and event separation

The URI path chooses the database. The collection is derived from `EVENT.id`:
`guests_december_unscripted_2026`. Existing Starlight records remain in `guests`;
the new list, mail operations and scanner never query that old collection.
Do not change `EVENT.id` during this event: that switches to another collection.

| Guest field | Meaning |
| --- | --- |
| `id` / stored `_id` | Mongo ObjectId exposed as a hex string |
| `name`, `email` | Attendee name and buyer email; email may be empty |
| `code` | Random 10-character bearer ticket code, unique index |
| `type` | `picasso`, `unscripted` or `kiddies` |
| `purchaseId` | Shared purchase-group identifier |
| `emailSent`, `emailError` | Ticket-send status and latest failure text |
| `checkedIn`, `checkedInAt` | Admission state and Lagos local timestamp |
| `createdAt` | Lagos local creation timestamp |

Indexes: unique `code`; nonunique `email`; nonunique `purchaseId`. Connection
and index setup are cached per Node process. Missing optional type/purchase
fields fall back to the standard pass and the record’s own ID. Timestamps use
`Africa/Lagos` and sortable `YYYY-MM-DD HH:MM:SS` strings.

A new purchase with a nonempty existing email joins that buyer’s purchase and
continues guest numbering. Mixed pass types may share one purchase. Guests
without email get independent purchases. Editing an email detaches that single
record into a new purchase; it does not edit every member of the old group.
A later purchase under the same email can regroup records for that email.
Changing email or pass type resets the sent status. Editing the name changes
the live ticket but does not mark it unsent.

Admission uses a single `findOneAndUpdate({ code, checkedIn: false }, ...)`.
Only the first successful scan changes the record. Subsequent scans show the
stored check-in time. The scanner supports manual entry, ignores immediate
re-reads while results are visible, and reports failed requests for retry.
There is no offline mode, undo admission button or automatically enforced
calendar cutoff. The actual ticket link is a bearer capability: forward each
person their own pass, not the same pass to several people.

## Mail and activity reports

Confirmation mail contains every ticket in the buyer’s purchase, each as an
inline PNG attachment plus its own forwarding link. Sending is a separate
staff action after creation. Successful delivery marks every included pass as
sent. A failed send records an error on the selected record. Delivery status
means SMTP accepted the message, not that the recipient opened it.

Reminders group all current records by email, skip empty emails, and use three
workers with a pooled SMTP transport. The route requests `maxDuration = 300`;
confirm the hosting plan permits the required duration and mail provider limits.
Reminder sending does not change `emailSent` or check-in state.

Activity reports run through Next `after()` so scans do not wait for report
mail. Additions/increases, edits, removals, ticket sends/failures, reminder
summaries and successful/duplicate/unknown scans are reported with running
totals. Reports are best effort: failures are logged and do not fail the action.
There is no persistent audit-log collection, delivery queue or retry worker.

SMTP resolves the host to IPv4 and keeps the original hostname for TLS.
Port 465 uses implicit TLS; the default port is 587. `MAIL_FROM` falls back to
`SMTP_USER` if absent. Configure the visible sender name as December Unscripted.

## Environment and local setup

No actual credentials are included in this handover. Obtain service access
through the project owner and configure secrets in `.env.local` / Vercel.

| Variable | Required for | Change when |
| --- | --- | --- |
| `ADMIN_PASSWORD` | Team access | Sharing/rotating team access |
| `APP_URL` | Absolute QR/email/canonical/social URLs | The public production domain changes |
| `MONGODB_URI` | Guests, ticket lookup, admission | Database/credentials change; the rebrand alone does not require this |
| `SMTP_HOST`, `SMTP_PORT` | Mail transport | SMTP provider changes |
| `SMTP_USER`, `SMTP_PASS` | Sending authentication | Sender account/credentials change |
| `MAIL_FROM` | Visible sender label/address | Event name or sender changes |

```bash
npm ci
cp .env.example .env.local
# Fill in local configuration using your own authorised values.
npm run dev
```

Node must meet the installed Next version’s requirements. Next/font downloads
the web fonts during a build; the PNG generators use bundled TTF files and do
not need installed system fonts. The deployment is a Node Next app, not a static
export. Camera access requires HTTPS or localhost. Do not use live production
Mongo/SMTP credentials for automated mutations or mail tests.

## Vercel URL change and deployment

For the actual public address, open the project’s **Settings → Domains**. Add
an available name such as `december-unscripted.vercel.app` and assign it to the
production deployment. If the current domain offers Edit, that can change its
name; retaining the old address is useful for already shared links. A suggested
name is not a verified available or configured domain.

To rename the dashboard project and future generated deployment names, use
**Settings → General → Project Name**, enter `december-unscripted`, and save.
Project renaming does not update environment-variable values. See
[Vercel’s project-renaming guide](https://vercel.com/kb/guide/how-do-i-change-the-name-of-my-vercel-project)
and [domain settings](https://vercel.com/docs/domains/working-with-domains/add-a-domain).

Set production `APP_URL` to the exact final HTTPS origin, and update `MAIL_FROM`
if it retains the old event label. Redeploy the latest source after changing
configuration. New ticket PNGs, mail links, canonicals and share-image URLs then
use that origin. Existing emails/PNG files cannot rewrite their embedded links:
keep the old domain pointing/redirecting to the new one with paths preserved,
or resend affected tickets. Renaming the GitHub repo/npm package is unnecessary.

For the existing repository, the Next app is at the repository root. If importing
the outer workspace instead, set Vercel’s Root Directory to `dinner-tickets`.
Use the Next framework preset, the npm lockfile and `npm run build`. Configure
production variables in Vercel; local `.env.local` is deliberately ignored.
Do not infer a successful deployment from a successful local build.

## Titles, sharing images and design

`APP_URL` is the metadata base. All titles/descriptions, Open Graph/Twitter cards,
DU icons and the theme colour use December Unscripted branding. The public
1200×630 artwork contains event details and pass prices, with no attendee data
or usable QR code. Personal ticket metadata uses that general artwork; the
actual PNG remains on the personal ticket page and in its confirmation email.
Missing ticket codes use Next’s branded not-found response.

This is an operations app, so page metadata asks search engines not to index
staff screens or personal passes. Sharing crawlers can still read the HTML and
public artwork; `robots.txt` restricts administrative APIs and scanning. There
is no marketing homepage or public sitemap. If public event discovery becomes
a requirement, add a separate public landing page and index that deliberately.
Social platforms may cache previous previews; verify a newly shared URL after
deployment rather than relying on an old chat preview.

The UI uses restrained burgundy, evergreen and gold with cream surfaces,
consistent spacing, reusable SVG controls and less ornament. Desktop sign-in
has separate event/team panels; mobile uses a stacked layout. Dialogs trap
keyboard focus, restore it when closed and support Escape. Reduced-motion
preferences are respected. The QR retains a high-contrast light panel. For a
future event, update the wordmark/date compositions in `lib/ticket.ts` and
`lib/brand-images.ts` along with `lib/event.ts`; those raster layouts are
currently composed specifically for December Unscripted.

## Validation and event-day runbook

```bash
npm run lint
npm run build
npm start
# In a second terminal, against the running local server:
npm run check:branding
# For another local port or a deployed site:
CHECK_URL=https://your-confirmed-domain.example npm run check:branding
```

`check:branding` only reads public pages/images. It checks event titles and
copy, OG/Twitter tags, canonical presence, noindex, image dimensions, icons and
unauthenticated media access. To also assert the canonical origin, pass the
same `APP_URL` used for the build. These checks do not send mail or query guests.
There is no committed full automated database/camera/mail test suite.

Before the event, use a nonproduction database and a controlled email recipient:

1. Add multiple passes and another pass type under the same email. Confirm the
   group and each unique code. Edit a name, email and type; verify resulting
   grouping/sent status. Confirm removal invalidates the selected pass.
2. Send a ticket email and reminder to the controlled inbox. Check every image,
   pass label and link, plus reports in both approved organiser inboxes.
3. Open the pass on a second phone. Check the QR with the actual door phone over
   HTTPS: first scan green, repeated scan amber, unknown code red. Test manual
   entry and a connection failure. Ensure errors are retriable.
4. Verify the production domain, `APP_URL`, metadata images and camera permission.
   Check that the deployed build contains the intended commit and that new-event
   totals exclude Starlight records.

The current change was checked locally with lint/build, public metadata/image
HTTP checks, isolated guest/check-in tests, generated-QR decoding, and browser
checks with controlled data. Real production SMTP delivery, real camera hardware
and the final Vercel domain remain separate deployment acceptance checks.

## Known limitations and next maintenance work

- Authentication has no per-user roles, rate limiting, individual revocation or
  persisted login audit. It is appropriate only for the intended small team.
- Mongo/API errors are not uniformly mapped to JSON. Some dashboard mutations
  still lack complete network-error recovery, and deletion currently announces
  success without inspecting the response. Improve these before expanding use.
- Creating purchases performs a read/update/insert sequence without a transaction
  or idempotency key. Concurrent purchases for the same new email may split into
  separate groups. Atomic admission is independent and already uses one update.
- A single purchase can grow beyond the per-request limit. PNG generation is
  concurrent for the whole group; large groups can exceed memory or email size
  limits. Consider bounded attachment generation and grouped-send limits.
- Email reports are not a durable audit log. If guaranteed reporting matters,
  add persistent events and a mail delivery queue with retries.
- Prices are read from configuration, not stored as purchase-time amounts.
  Changing a price updates displayed values on existing tickets and totals.
- The cached Mongo connection retains a rejected promise until process restart.
  Index initialisation is tied to first connection; restart after changing event
  collection configuration during development.
- API body/length validation is basic. If opening this beyond trusted staff,
  harden request schemas, pagination, abuse controls and error handling first.

Do not replace the old collection, delete live attendees to reset counters, or
change admission state just to retest production. Keep backups under the database
owner’s process. Future maintainers should start with `lib/event.ts`, `lib/db.ts`,
`proxy.ts` and this document, then inspect `git status` and the latest deployment
before deciding which changes still need releasing.
