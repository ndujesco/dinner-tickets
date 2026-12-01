# December Unscripted test report

Date: 1 December 2026.

## Reported production failure

The mobile dashboard displayed “Could not add this person”. Vercel logs showed
that guest routes crashed during module loading before reaching MongoDB:
Sharp could not load the Linux x64 library `libvips-cpp.so.8.18.3`.
The import chain was guests → activity notifications → mail → ticket renderer.

The fix makes the renderer a dynamic import used only for ticket mail and
explicitly traces Sharp native bindings, libvips and fonts into serverless
functions. Vercel installs optional packages with `npm ci --include=optional`.
A clean lockfile fixes omitted optional dependency entries in Linux installs.

## Automated verification

Final run: **49 passed**, zero failed, skipped or flaky tests, in 51.1 seconds.
The suite builds and runs the production Next server with a temporary,
authenticated MongoDB 8.2 instance and a local SMTP protocol capture server.
The app database user has read/write access only to the temporary test database.
Production database and SMTP configuration are overridden for these tests.

| Area | Verified |
| --- | --- |
| Authentication | Wrong/correct passwords, protected routes, expiry and logout |
| Requests | Malformed JSON, primitive bodies, field types, lengths, pass types, quantity limits |
| Guests | Create all pass types, quantities, repeat purchases, independent guests without email, edit, delete, search and tabs |
| Database | Actual indexes, unique ticket codes, old-event separation, concurrent creates, permission/duplicate errors, startup failure and recovery |
| Tickets | Public ticket pages, missing/deleted tickets, all three PNGs, Unicode/long names, decoded QR URLs |
| Admission | Forwarded links, lowercase codes, unknown codes, repeats, 20 concurrent scans admitting exactly one guest |
| Mail | Grouped mixed passes, actual MIME attachments, escaping, resend, SMTP authentication/recipient failures, reminder grouping and partial failures |
| Activity | Both configured organiser recipients verified through local SMTP capture |
| Browsers | 12 scenarios each in desktop Chromium and mobile WebKit, including the reported Add to list workflow |
| Failure recovery | HTML server errors, disconnected requests, preserved form values, retry controls, failed deletion and expired sessions |

Additional checks passed: lint, production build/type checking, public metadata
and artwork smoke checks, native deployment trace validation, clean npm install,
and Linux-target npm 12 clean-install validation. `npm audit` reported zero
vulnerabilities after updating the affected framework, mail and image packages.
The repository source and documents contain no em dashes.

## Real Vercel Linux verification

Verified preview deployment:
`dpl_4C1XfvgfnRJBu1mm5hFqJDsQ9u8E`.

The preview ran the same source and Linux dependencies with an isolated Atlas
scratch database. Outbound SMTP was disabled so deployment tests did not email
attendees or organisers. Temporary automation access was revoked after testing.

Passed on Vercel: login, guest-list cold start, create each of the three pass
types, native PNG generation and QR decoding for each, editing, grouped ticket
image rendering through the mail route, admission and duplicate rejection,
deletion, deleted-image 404, logout and unauthenticated API rejection.
All created scratch guests were removed. The database account does not permit
`dropDatabase`; no production database or attendee data was changed.

## Real mail check

The configured SMTP service authenticated successfully and accepted one clearly
labelled test message with the general event artwork for the user-approved
`ugondu635@gmail.com`. It rejected no recipients. SMTP acceptance is verified;
arrival in the recipient's inbox/spam folder requires the inbox owner to confirm.
This message was not an admission ticket.

## Remaining practical checks

Use the actual door phone to grant camera permission and scan a QR from another
phone over HTTPS. Browser/manual-entry tests and decoded PNGs cannot verify the
physical camera, lighting or device permission prompts. Shared-password access,
nontransactional purchase grouping and large purchase email-size limits remain
as documented in `HANDOVER.md`.

## Reproduce

With `mongod` on PATH:

```bash
npm ci --include=optional
npm run test:install-browsers
npm test
npm run lint
npm audit
```

`npm test` prints its temporary service-log directory and writes browser results
to ignored `test-results/`. Public deployment checks can also be run with
`CHECK_URL=https://your-domain.example APP_URL=https://your-domain.example npm run check:branding`.
