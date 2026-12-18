<div align="center">

![WortWerk German Flag](./assets/images/german_flag/banner.png)

# WortWerk

**Learn German noun articles - der, die, das - with an installable web app.**

</div>

WortWerk is a personal project I'm building while learning German. The web app does one thing: it helps you get the article right, on your phone, tablet or laptop. A separate [command-line tool](./docs/cli.md) manages the vocabulary and offers more practice modes.

## ✨ Features

**Practice**

- Timed rounds of 5, 10, 20 or 30 words, with keyboard shortcuts on larger screens.
- Spaced repetition: words you know return less often, words you miss return right away.
- Weak-word practice, and short hints about word endings after a wrong answer.

**Progress**

- Accuracy and speed statistics, a 14-day chart, a review forecast and your common mix-ups.
- A searchable word list with your status and history for each word.
- A page of ending rules with examples from the vocabulary.

**Motivation**

- Points, levels and achievements, with unlockable titles, emblems, banners and colours.
- A daily goal, streaks (one missed day a week is forgiven), and daily and weekly quests.

**Your app**

- Password-protected profiles; change your password or delete your account at any time.
- Light and dark themes, accent colours, and vibration on wrong answers (Android).

## 📊 Current Vocabulary

The current WortWerk vocabulary dataset is organized by German article and CEFR level:

<!-- vocabulary-table:start -->

| Article | A1 | A2 | B1 | B2 | C1 | C2 | Total |
| :------ | --: | --: | --: | --: | --: | --: | ----: |
| der     | 173 | 0 | 0 | 0 | 0 | 0 | 173 |
| die     | 162 | 0 | 0 | 0 | 0 | 0 | 162 |
| das     | 116 | 0 | 0 | 0 | 0 | 0 | 116 |
| **Total** | **451** | **0** | **0** | **0** | **0** | **0** | **451** |

<!-- vocabulary-table:end -->

All the words are gathered from the **Starten Wir** book series.

> **Dataset snapshot:** <!-- vocabulary-snapshot:start -->December 2026<!-- vocabulary-snapshot:end -->
> The vocabulary dataset is continuously growing alongside my German-learning journey.
> Run `python -m scripts.wortwerk stats` to view the current statistics, or `python -m scripts.update_readme` to refresh the table above (see [CLI docs](./docs/cli.md#-maintenance)).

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

Open `http://localhost:8000`.

For development, run `uvicorn web.api.main:app --reload` in one terminal and `npm run dev` (inside `web/frontend`) in another, then open the address Vite prints. API documentation is at `http://localhost:8000/docs`.

To use it on a phone, host it on an HTTPS address: installing to the home screen does not work over plain HTTP.

Login sessions are signed with `WORTWERK_SECRET`. If it is not set, a key is created in `data/secret.key`; never commit that file.

## 🧪 Tests

```bash
pytest                          # backend, from the project root
cd web/frontend && npm test     # frontend
```

See [tests/README.md](./tests/README.md) for details.

## 📚 More

- [Command-line tool](./docs/cli.md)
- [Roadmap](./roadmap.md) - hosting comes next
- [Contributing](./CONTRIBUTING.md)

## ⚖️ License

GNU Affero General Public License v3.0 - see [LICENSE](./LICENSE) for the full text.