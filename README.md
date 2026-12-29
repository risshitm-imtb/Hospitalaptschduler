# Nandi Hospital portal

Appointments and records for patients, doctors and administrators. A student case study: the hospital and every person in it are invented. **Do not enter real patient details.**

## Run it

Needs Node 24 or newer. Nothing else to install or set up: the database runs inside the app.

```bash
npm install
npm run build
npm start          # http://localhost:5180
```

| Command | What it does |
|---|---|
| `npm run dev` | Runs with live reload while you edit |
| `npm test` | API tests on a fresh in-memory database |
| `npm run typecheck`, `npm run lint` | Code checks |
| `npm run reset-demo` | Deletes all data. Stop the app first; demo data returns on the next start |

## Demo mode

Demo mode is on by default. It fills an empty database with invented people and shows one-click sign-in buttons on the login page. The accounts are in `server/seed.ts`. Bookings, cancellations and records are real database changes, not simulations.

`DEMO_MODE=off npm start` hides the buttons and does not seed. Delete `data/` first, because demo accounts already created keep working.

No email or SMS is sent. Password links are written to `data/outbox/outbox.txt`; reminders appear in the app only.

## How it is built

| Folder | Contents |
|---|---|
| `server/` | Express API. `scheduling.ts` holds the booking rules, `auth.ts` sign-in and sessions, `schema.sql` the tables |
| `src/pages/` | Screens for `public`, `patient`, `doctor` and `admin` |
| `src/components/`, `src/layouts/` | Shared parts. Colours, type and spacing are tokens in `src/styles/index.css` |
| `public/emergency.html` | Emergency page. Plain HTML with no login, API or script needed |
| `test/` | API tests |

- **Double booking** is refused by the database itself (exclusion constraints for doctor and patient), so two people pressing at once cannot both win.
- **Access** is checked on the server for every request. Doctors open only patients they have a visit with. Administrators are never sent the reason for a visit, and must give a reason of their own to open medical records. Each opening is logged, and the patient sees it in their profile.
- **Sessions** use an HttpOnly cookie. Nothing about a patient is kept in browser storage.
- **Emergency help** still opens when the portal is paused. After one visit it also opens with no connection.

## Photos

In `src/assets/photos/`, cropped and resized. The footer of the front page carries the same credits.

- [Sun rising over a blanket of clouds, Nandi Hills](https://commons.wikimedia.org/wiki/File:Sun_rising_over_a_blanket_of_clouds,_Nandi_Hills,_Karnataka_(edit).jpg) by Sri Chakra Pranav, edited by UnpetitproleX, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0)
- [The Streets of Bangalore](https://commons.wikimedia.org/wiki/File:The_Streets_of_Bangalore.jpg) by Eirik Refsdal, [CC BY 2.0](https://creativecommons.org/licenses/by/2.0)
- [Hands](https://www.rawpixel.com/image/6023464/photo-image-public-domain-hand-person) and [stethoscope](https://www.rawpixel.com/image/5949441/free-public-domain-cc0-photo), public domain (CC0)

## Before any real use

This is not certified for patient care. It would need a hosted PostgreSQL server in place of the built-in one (PGlite, one process only), HTTPS, encryption at rest, backups, a mail or SMS provider, a shared login limiter (now in memory), and an independent security and legal review.
