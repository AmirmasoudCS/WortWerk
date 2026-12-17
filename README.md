<div align="center">

![WortWerk German Flag](./assets/images/german_flag/banner.png)

# WortWerk

**A German vocabulary trainer: a feature-rich CLI and an installable web app (PWA) for practicing articles - der, die, das.**

*WortWerk is a personal project I'm building alongside my journey of learning German. The goal is to create simple tools that I can actually use while learning - at my desk and on my phone.*

</div>
<br>

## 🧭 Two Ways to Use WortWerk

| | 💻 CLI | 🌐 Web App (PWA) |
| :-- | :-- | :-- |
| **For** | Managing vocabulary, exports, all practice modes | Daily article practice on phone, tablet and laptop |
| **Practice** | Article, translation and plural practice, quizzes | Articles only (der / die / das) |
| **Accounts** | Single user | Profiles with their own progress |
| **Progress** | JSON files in `history/` | Per-user progress in the database |
| **Run it** | `python -m scripts.wortwerk` | `uvicorn web.api.main:app` |

Both use the same vocabulary database (`data/german.db`).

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
> Run `python -m scripts.wortwerk stats` to view the current statistics, or `python -m scripts.update_readme` to refresh the table above (see [Maintenance](#-maintenance)).

## 🌐 Web App (PWA)

A mobile-first web app for one thing: getting the article right. It is installable on Android and iOS ("Add to Home Screen"), works in any modern browser, and adapts to the screen size.

> The web app is deliberately focused on articles. There are no translations, plurals or quizzes in it - those stay in the CLI.

### What it does

- **👤 Profiles** - create a profile with a username and password. Passwords are stored as salted scrypt hashes; sessions use signed tokens.
- **🔐 Account basics** - change your password or delete your account (and all its progress) from the Profile tab. Failed logins are rate limited: after 5 wrong passwords an account is blocked for up to 15 minutes, and one client address after 20.
- **🖥️ Desktop layout and keyboard shortcuts** - from tablet width up the tab bar becomes a side menu and the practice screen gets larger. Press `1`, `2`, `3` to answer `der`, `die`, `das`, and `Enter` to start a round or continue after a mistake.
- **⏱️ Timed rounds** - choose 5, 10, 20 or 30 words, tap **Start**, and answer `der`, `die` or `das`. A clock runs during the round, and every answer is timed.
- **🧠 Spaced repetition** - words you know come back less often, words you miss come back right away (see below).
- **🎯 Weak-word practice** - one tap starts a round with only the words you got wrong and haven't recovered yet.
- **💡 Article hints** - after a wrong answer you get a short tip based on the word's ending, such as "Words ending in -heit are always die". Exceptions are flagged instead of teaching the wrong rule.
- **🏆 Points and levels** - every answer earns points that follow the learning schedule: the first answer to a word, correct reviews of words that are due, a bonus the first time a word is mastered, and a bonus for finished rounds. Wrong answers never cost points. You see the points after each answer and at the end of a round, and your level, progress and points by source on the Profile tab.
- **🏅 Achievements** - an Awards tab with 28 achievements in groups (answers, mastery, vocabulary levels, accuracy, rounds, articles, comebacks and levels). Medals come in bronze, silver and gold, locked ones show how far you are, and new ones are announced right after the answer or round that unlocked them.
- **🎨 Titles, emblems and banners** - unlock cosmetics with your level and achievements and choose them in the Collection view of the Awards tab: titles such as "Wortsammler" (with the English meaning), emblems, profile banners and extra accent colours. They show at the top of your profile, and new ones are announced when you unlock them.
- **📖 Ending rules** - a Rules tab that lists the endings and groups behind the hints (-heit, -ung, -chen, days and months and so on), sorted by how reliable they are, with the words from your own vocabulary that follow each rule and the exceptions.
- **📚 Word list** - a Words tab with every word, its article, level and your status for it (new, learning, weak or mastered), when it is due again, and your results. Tap a word to see all your answers to it, when it is due next and its review stage. Search by typing (umlauts also work as `ae`, `oe`, `ue`, `ss`) and filter by status, article and level.
- **📈 Profile and stats** - accuracy, average answer time, accuracy and speed per article and per CEFR level, a review forecast (how many words are due now and in each of the next 7 days), mix-ups (which article you wrongly pick for which, with example words), a 14-day activity chart (answers or speed), mastered words, and words to review.
- **🏆 Round history** - your best score and time per round size, and your latest rounds.
- **🎨 Themes** - light, dark or follow the device, plus seven accent colors (blue, purple, pink, yellow, green, orange, teal). The article colors (`der` blue, `die` red, `das` green) never change.
- **📳 Vibration on wrong answers** - on devices that allow it (Android; iPhone and iPad browsers do not).

### How the learning works

Each word has its own schedule. After a correct answer the word moves up one step; a wrong answer sends it back to the start and makes it due again immediately.

| Step | Next review after a correct answer |
| :--- | :--- |
| 1 | 1 day |
| 2 | 3 days |
| 3 | 7 days |
| 4 | 14 days |
| 5 | 30 days |
| 6 | 60 days |

- Extra practice on a word that is not due yet does not move it forward or push its review away - but a mistake always counts.
- A round is made of due words first (most overdue first), mixed with a few new words so you keep making progress. If too few words are due, new words and then the words due soonest fill the round.
- A word counts as **mastered** after three correct answers in a row.
- Answers that take longer than 30 seconds are left out of the speed statistics (usually the phone was put down).

### Run it

Install the Python and Node.js dependencies once (the web app can use the same virtual environment as the CLI):

```bash
pip install -r requirements.txt -r web/requirements.txt
cd web/frontend
npm install
```

**Development** - two terminals:

```bash
# Terminal 1 - API, from the project root
uvicorn web.api.main:app --reload --host 0.0.0.0

# Terminal 2 - frontend
cd web/frontend
npm run dev
```

Open the address Vite prints (usually `http://localhost:5173`). To try it on your phone, connect it to the same Wi-Fi and open the **Network** address. The interactive API documentation is at `http://localhost:8000/docs`.

**Production build** - the API then serves the built app by itself:

```bash
cd web/frontend
npm run build
cd ../..
uvicorn web.api.main:app --host 0.0.0.0 --port 8000
```

The database tables for profiles and progress are created automatically on start.

> **Installing on a phone needs HTTPS.** Over plain `http://192.168...` the app works in the browser, but "Add to Home Screen" and the offline shell only work on a secure (HTTPS) address. Use a reverse proxy or tunnel, or host it on a server.

### Configuration

| Setting | Purpose |
| :-- | :-- |
| `WORTWERK_SECRET` (environment variable) | Secret used to sign login sessions. If it is not set, a random key is created in `data/secret.key` on first start. |

Keep `data/secret.key` out of Git (add it to `.gitignore`). Deleting it logs everyone out.

## 💻 CLI Features

### 📚 Vocabulary Management
Add, edit, delete, and search vocabulary. Filter by article or CEFR level, sort by ID/alphabetical order/level (with reverse option), and view overall vocabulary statistics.

### 📤 Export
Export your vocabulary to CSV, Excel, or PDF - individually or all at once. Exports can be sorted by ID, alphabetical order, or level (with reverse option), and each format/sort combination is saved to its own file so multiple orderings can coexist side by side:

```text
📁 exports
├── 📁 csv
│   ├── 📊 vocabulary_alphabetical.csv
│   └── 📊 vocabulary_id.csv
├── 📁 excel
│   ├── 📄 vocabulary_alphabetical.xlsx
│   └── 📄 vocabulary_id.xlsx
└── 📁 pdf
    ├── 📕 vocabulary_alphabetical.pdf
    └── 📕 vocabulary_id.pdf
```
> Generated using [Tree Printer](https://github.com/AmirmasoudCS/Tree-Printer.git)

**Run it:**
```bash
python -m scripts.wortwerk export --format csv
python -m scripts.wortwerk export -f all -s alphabetical -rev
```

### 📝 Practice Mode
Four practice modes:
- German → Article
- German → English
- English → German
- German → Plural

Before each session you can choose the number of words, the CEFR level(s), and whether a German article is required. Questions are randomized, with answer validation, per-question timing, session timing, accuracy tracking, and saving of both completed and unfinished sessions.

**Run it:**
```bash
python -m scripts.practice_mode
```

### 🎯 Quiz Mode
A more structured experience for combining multiple question types in one session.

- Predefined templates: **Short**, **Medium**, **Long**
- Custom quiz creation with a configurable number of questions per mode
- Randomized question selection and order
- CEFR level selection and optional article requirement
- Accuracy tracking, per-question timing, and completed/unfinished session tracking

**Run it:**
```bash
python -m scripts.practice_mode --quiz
```

### 💾 Reusable Quiz Templates
Custom quizzes can be saved as named, reusable templates with their own question distribution - useful for keeping separate configurations for different learning goals. Saved templates load instantly without recreating the setup, and are stored locally for future sessions.

Example:
```text
Grammar Focus
├── 10 × German -> Article
├── 5 × English -> German
└── 5 × German -> Plural

Translation Practice
├── 10 × German -> English
└── 10 × English -> German
```

When launching quiz mode, you choose between:
```text
1. Short
2. Medium
3. Long
4. Custom
5. Saved templates
```

### 📈 Learning History
Practice and quiz results are recorded automatically to the `history/` directory, with a separate file per practice mode:

```text
history
├── article_practice_history.json
├── english_practice_history.json
├── german_practice_history.json
├── plural_practice_history.json
└── sessions.json
```

Each session records: date/time, session type, practice mode, selected CEFR levels, number of questions, correct/incorrect answers, accuracy, total answer time, and whether it was completed. Unfinished sessions are saved too. Per-word stats (attempts, correct, incorrect) are also tracked.

> The web app keeps its own progress per user in the database (`users`, `article_attempts` and `practice_rounds` tables), separate from these CLI history files.

**Run it:**
```bash
python -m scripts.practice_mode --history
```

### 🎨 CLI Experience
Colored, interactive terminal interface with clear validation messages, interactive menus, and randomized questions.

## 🛠️ Requirements

- Python 3.10+
- SQLite (no external database server required)
- For the web app: [Node.js](https://nodejs.org/) (LTS) to build and run the frontend

## 📸 Screenshots

### Practice Mode

<div align="center">

<img src="./assets/images/screenshots/menu.png" alt="WortWerk Practice Mode" width="600">

</div>
</br>

### Vocabulary List

<div align="center">

<img src="./assets/images/screenshots/stats.png" alt="WortWerk Vocabulary List" width="600">

</div>
</br>

### Wrong Answer

<div align="center">

<img src="./assets/images/screenshots/wrong.png" alt="WortWerk Vocabulary List" width="600">

</div>
</br>

### Session Summary

<div align="center">

<img src="./assets/images/screenshots/summary.png" alt="WortWerk Vocabulary List" width="600">

</div>
</br>

<!-- TODO: add screenshots of the web app (practice, profile, themes) -->

## 📦 Installation

```bash
git clone https://github.com/AmirmasoudCS/WortWerk.git
cd WortWerk
```

Create and activate a virtual environment:

```bash
python -m venv .venv
```

**Windows:**
```bash
.venv\Scripts\activate
```

**Linux / macOS:**
```bash
source .venv/bin/activate
```

Install dependencies:

```bash
pip install -r requirements.txt
```

For the web app, also install its dependencies - see [Run it](#run-it).

## 🚀 Getting Started

### Vocabulary Commands

See all available commands and options:

```bash
python -m scripts.wortwerk -h
```

| Command                     | Alias                   | Functionality                              |
| :-------------------------- | :---------------------- | :----------------------------------------- |
| `--help`                    | `-h`                    | Show help messages                         |
| `init`                      | -                       | Initialize the database                    |
| `add`                       | -                       | Add a new word                             |
| `list`                      | -                       | List vocabulary                            |
| `list --help`               | `list -h`               | Show help for the list command             |
| `list --article <article>`  | `list -art <article>`   | Filter by article                          |
| `list --level <level>`      | `list -lev <level>`     | Filter by level                            |
| `list --sort <method>`      | `list -s <method>`      | Sort by ID, alphabetical order, or level   |
| `list --reverse`            | `list -rev`             | Reverse the sort order                     |
| `delete <id>`               | -                       | Delete a word by ID                        |
| `edit <id>`                 | -                       | Edit a word by ID                          |
| `stats`                     | -                       | Show vocabulary statistics                 |
| `search <query>`            | -                       | Search for a word or translation           |
| `export`                    | -                       | Export vocabulary (csv, excel, pdf, all)   |
| `export --format <format>`  | `export -f <format>`    | Choose export format                       |
| `export --sort <method>`    | `export -s <method>`    | Sort exported words by ID, alphabetical order, or level |
| `export --reverse`          | `export -rev`           | Reverse the export sort order              |

### Practice Mode Commands

See all available commands and options:

```bash
python -m scripts.practice_mode -h
```

| Command                     | Alias                  | Functionality                              |
| :-------------------------- | :--------------------- | :----------------------------------------- |
| `--help`                    | `-h`                   | Show help message                          |
| `--quiz`                    | `-q`                   | Launch quiz mode                           |
| `--history`                 | `-H`                   | Show practice history                      |
| `--weak`                    | `-w`                   | Practice your weakest words                |
| `--show-weak`               | `-sw`                  | Show your weakest words                    |
| `--show-progress`           | `-sp`                  | Show accuracy progress over time           |
| `--save`                    | `-s`                   | Save the progress chart created with `-sp` |


Example:
```bash
python -m scripts.wortwerk list --sort alphabetical
```

> For Practice Mode, Quiz Mode, templates, and history details, see the [CLI Features](#-cli-features) section above.

## 🔧 Maintenance

### Update the vocabulary table

The table in [Current Vocabulary](#-current-vocabulary) is generated from the database:

```bash
python -m scripts.update_readme              # update the table and the snapshot date
python -m scripts.update_readme --dry-run    # show the new table without changing the README
python -m scripts.update_readme --check      # exit with 1 if the table is outdated
```

The script only replaces what is between the `vocabulary-table` markers in this file, and only changes the snapshot date when the numbers change. Words without a valid CEFR level are not shown in the table (the script tells you if there are any).

## 🧪 Tests

**Backend** (pytest) - from the project root:

```bash
pip install -r requirements.txt
pytest
```

**Frontend** (Vitest + Testing Library):

```bash
cd web/frontend
npm test
```

The tests use temporary databases, so your real `data/german.db` is never touched. See [tests/README.md](./tests/README.md) for what each test file covers and how to add tests with a new feature.

## 🗂️ Project Structure

```text
WortWerk
├── assets/                 images and screenshots
├── config/                 colors, constants and paths
├── data/                   german.db, quiz templates (and secret.key, not committed)
├── exports/                csv, excel and pdf exports
├── history/                CLI practice history (JSON)
├── scripts/                CLI entry points
│   ├── cli/                vocabulary commands
│   ├── practice/           practice mode
│   ├── quiz/               quiz mode and templates
│   ├── utils/              export, formatting, helpers
│   └── update_readme.py    refreshes the vocabulary table
├── src/                    shared logic used by the CLI and the web app
│   ├── database/           SQLite access and schema
│   ├── hints/              article hint rules
│   ├── progress/           answers, stats, spaced repetition, round history
│   ├── users/              profiles, password hashing, login rate limiting
│   └── vocabulary/         vocabulary repository
├── tests/                  backend tests (pytest)
├── web/
│   ├── api/                FastAPI app (routes, schemas, security)
│   └── frontend/           React + TypeScript + Tailwind PWA (Vite)
├── pytest.ini
├── requirements.txt
├── requirements-dev.txt
└── roadmap.md
```

## 🤝 Contributing

WortWerk is a personal learning project, but contributions and suggestions are welcome. See [CONTRIBUTING.md](./CONTRIBUTING.md).

## ⚖️ License

MIT License - see [LICENSE](./LICENSE) for the full text.

## 📌 Project Status

WortWerk is an ongoing personal project that will evolve alongside my German-learning journey.

**Daily goal and streaks:** the Profile tab shows today’s answers against a goal of 10, 20 or 30, plus your streak in your own time zone (one missed day a week is forgiven).

**Quests tab:** three daily quests (5 points each) and three weekly quests (15 points each), with the time left.

**Coming up:** hosting.

[🛣️ Roadmap](./roadmap.md)