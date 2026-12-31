<div align="center">

![WortWerk German Flag](./assets/images/german_flag/banner.png)

# WortWerk

**Learn German noun articles - der, die, das - with an installable web app.**

</div>

WortWerk is a personal project I'm building while learning German. The web app does one thing: it helps you get the article right, on your phone, tablet or laptop. A separate [command-line tool](./docs/cli.md) manages the vocabulary and offers more practice modes.

## 🌍 Live App

**Try it: [https://wortwerk.onrender.com](https://wortwerk.onrender.com)**

Create a free profile and start practising. You can install it on your phone: on Android choose **Install app** in Chrome's menu, on iPhone use **Share → Add to Home Screen**.

The app runs on free hosting, so after a quiet period the first page can take up to a minute to load.

## 📸 Screenshots

<table>
  <tr>
    <td align="center"><img src="./assets/images/screenshots/practice.png" width="200" alt="A practice round"><br><sub>Practice</sub></td>
    <td align="center"><img src="./assets/images/screenshots/quests.png" width="200" alt="Daily and weekly quests"><br><sub>Quests</sub></td>
    <td align="center"><img src="./assets/images/screenshots/profile.png" width="200" alt="Profile with daily goal and level"><br><sub>Profile</sub></td>
    <td align="center"><img src="./assets/images/screenshots/words.png" width="200" alt="Word list with status per word"><br><sub>Word list</sub></td>
  </tr>
  <tr>
    <td align="center"><img src="./assets/images/screenshots/achievements.png" width="200" alt="Achievements"><br><sub>Achievements</sub></td>
    <td align="center"><img src="./assets/images/screenshots/badges.png" width="200" alt="Emblem collection"><br><sub>Collection</sub></td>
    <td align="center"><img src="./assets/images/screenshots/dark_theme.png" width="200" alt="Dark theme with pink accent"><br><sub>Dark theme</sub></td>
    <td align="center"><img src="./assets/images/screenshots/light_theme.png" width="200" alt="Light theme with pink accent"><br><sub>Light theme</sub></td>
  </tr>
</table>

## ✨ Features

**Practice**

- Timed rounds of 5, 10, 20 or 30 words, with keyboard shortcuts on larger screens.
- Spaced repetition with FSRS, a model of memory: each word comes back when you are about to forget it, and words you miss return right away.
- Weak-word practice, and short hints about word endings after a wrong answer.

**Progress**

- Accuracy and speed statistics, a 14-day chart, a review forecast and your common mix-ups.
- A searchable word list with your status and history for each word.
- A page of ending rules with examples from the vocabulary.

**Motivation**

- Points, levels and achievements, with unlockable titles, emblems, banners and colours.
- A daily goal, streaks (one missed day a week is forgiven), and daily and weekly quests.

**Your app**

- Password-protected profiles; no email address is needed. Change your password or delete your account at any time.
- Light and dark themes, accent colours, and vibration on wrong answers (Android).

## 📊 Current Vocabulary

The current WortWerk vocabulary dataset is organized by German article and CEFR level:

<!-- vocabulary-table:start -->

| Article | A1 | A2 | B1 | B2 | C1 | C2 | Total |
| :------ | --: | --: | --: | --: | --: | --: | ----: |
| der     | 173 | 42 | 0 | 0 | 0 | 0 | 215 |
| die     | 162 | 49 | 0 | 0 | 0 | 0 | 211 |
| das     | 116 | 23 | 0 | 0 | 0 | 0 | 139 |
| **Total** | **451** | **114** | **0** | **0** | **0** | **0** | **565** |

<!-- vocabulary-table:end -->

The words in the live web app are gathered from the **Starten Wir** book series. They are not included in this repository, so if you clone it you need to add your own words with `python -m scripts.wortwerk add` (see [Getting Started](#-getting-started)).

> **Dataset snapshot:** <!-- vocabulary-snapshot:start -->December 2026<!-- vocabulary-snapshot:end -->
> The vocabulary dataset is continuously growing alongside my German-learning journey.
> Run `python -m scripts.wortwerk stats` to view the current statistics, or `python -m scripts.update_readme` to refresh the table above (see [CLI docs](./docs/cli.md#-maintenance)).

## ☁️ Deployment

The live app runs on free hosting:

| Part | Service |
| :-- | :-- |
| App (API and web app in one Docker container) | [Render](https://render.com), Frankfurt |
| Database | [Neon](https://neon.com) PostgreSQL, Frankfurt |
| Code | GitHub, deployed through the Render Blueprint in [`render.yaml`](./render.yaml) |

**Built with:** Python, FastAPI, PostgreSQL, React, TypeScript, Vite, Tailwind CSS and Docker.

The [`Dockerfile`](./Dockerfile) builds the React app and serves it from the API. Render needs two settings: `DATABASE_URL` (your PostgreSQL address) and `WORTWERK_SECRET` (a long random text that signs logins; the Blueprint generates it). The API refuses to start in production without it.

To host your own copy, fork the repository, create a Neon database, choose **New → Blueprint** on Render and enter `DATABASE_URL`. The tables are created on the first start. The vocabulary is not part of the repository, so add your own words with `python -m scripts.wortwerk add` (see the [CLI docs](./docs/cli.md)).

**Backups:** `python -m scripts.backup` saves a dump of the hosted database to `backups/` (a Windows task can run it daily with `scripts/schedule_backup.ps1`), and `python -m scripts.restore` restores one. Dumps contain password hashes and are never committed.

## 🚀 Getting Started

You need Python 3.10+ and [Node.js](https://nodejs.org/) (LTS). You also need [PostgreSQL](https://www.postgresql.org/download/) 16+. Create the local databases once with `psql -U postgres -f scripts/setup_postgres.sql`, or set `DATABASE_URL` to your own database.

```bash
git clone https://github.com/AmirmasoudCS/WortWerk.git
cd WortWerk
python -m venv .venv
```

Activate the environment with `.venv\Scripts\activate` (Windows) or `source .venv/bin/activate` (Linux / macOS), then install, build and start:

```bash
pip install -r requirements.txt -r web/requirements.txt
cd web/frontend
npm install
npm run build
cd ../..
python -m scripts.wortwerk init
uvicorn web.api.main:app --port 8000
```

The app needs words to practise: add them with `python -m scripts.wortwerk add` (see the [CLI docs](./docs/cli.md)). Then open `http://localhost:8000`.

For development, run `uvicorn web.api.main:app --reload` in one terminal and `npm run dev` (inside `web/frontend`) in another, then open the address Vite prints. API documentation is at `http://localhost:8000/docs`.

To use it on a phone, host it on an HTTPS address: installing to the home screen does not work over plain HTTP.

Login sessions are signed with `WORTWERK_SECRET`. If it is not set, a key is created in `data/secret.key`; never commit that file.

## 🧪 Tests

```bash
pytest                          # backend, from the project root
cd web/frontend && npm test     # frontend
```

The backend tests use the separate `wortwerk_test` database, which the same setup script creates, and they wipe it on every run. See [tests/README.md](./tests/README.md) for details.

## 📚 More

- [Command-line tool](./docs/cli.md)
- [Roadmap](./roadmap.md)
- [Contributing](./CONTRIBUTING.md)

## ⚖️ License

GNU Affero General Public License v3.0 - see [LICENSE](./LICENSE) for the full text.