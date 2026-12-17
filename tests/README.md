# WortWerk tests

## Run

From the project root, with your virtual environment active:

    pip install -r requirements-dev.txt
    pytest

Useful variants:

    pytest tests/test_progress.py      # one file
    pytest -k weak                     # tests whose name contains "weak"
    pytest -x                          # stop at the first failure

Tests need PostgreSQL and use the `wortwerk_test` database (override with `TEST_DATABASE_URL`). They wipe it on every test and refuse any database whose name does not end in `_test`.

## Layout

| File | Covers |
| --- | --- |
| `test_users.py` | profiles, passwords, login checks, password change, account deletion |
| `test_rate_limit.py` | failed-login throttling by username and address |
| `test_security.py` | session tokens |
| `test_progress.py` | answers, mastery, stats, weak words |
| `test_rounds.py` | round history and best rounds |
| `test_srs.py` | spaced-repetition schedule |
| `test_selection.py` | which words a round contains |
| `test_mixups.py` | mix-up statistics: pairs, rates, examples, ordering, per user |
| `test_levels.py` | level thresholds and progress |
| `test_points.py` | point rules: first answers, reviews, extra practice, mastery, rounds; never negative; once-only bonuses |
| `test_gamification.py` | points summary and awards from the database, level ups, achievements (unlocking, announcing, catching up, per user) |
| `test_cosmetics.py` | cosmetics catalog, unlock rules, hints, what is shown (defaults, invalid choices) |
| `test_achievements.py` | achievement definitions, snapshot numbers, thresholds, best accuracy, unlocks never lost |
| `test_forecast.py` | review forecast: rolling 24-hour steps, later and new words, per user |
| `test_word_history.py` | word history: answers, averages, review stage, unknown word, per user |
| `test_word_list.py` | word status (new, learning, weak, mastered), days until due, the word list per user |
| `test_hints.py` | article hint rules and the rules overview (agrees with the hints) |
| `test_api.py` | the HTTP API end to end |

`conftest.py` holds the shared fixtures (`db`, `users`, `progress`, `words`,
`user_id`, `client`, ...). `helpers.py` holds the sample vocabulary, helpers
to insert answers at a chosen time, to simulate days of practice, and `FakeClock`,
which the `login_guard` fixture uses so rate-limit tests can skip the waiting time.

## Adding a test with a new feature

1. Put repository or logic tests in the matching `test_*.py` file (or a new one).
2. Add an API test to `test_api.py` for every new endpoint: the normal case,
   invalid input, and a request without a token.
3. Use `add_attempt(...)` with `timestamp_ago(...)` to simulate past practice.
4. Run `pytest` before committing.

## Frontend tests

The React app has its own tests, run with Vitest from `web/frontend`:

    npm test               # run everything once
    npm run test:watch     # re-run on every save

| File | Covers |
| --- | --- |
| `src/format.test.ts` | time formatting |
| `src/words.test.ts` | word search (umlauts), filters, status counts, sorting, due text |
| `src/settings.test.ts` | round settings stored on the device |
| `src/preferences.test.ts` | theme, accent colour, vibration setting |
| `src/api.test.ts` | the API client: token, errors, request URLs, account requests |
| `src/components/AccountSettings.test.tsx` | change password and delete account forms |
| `src/screens/AuthScreen.test.tsx` | login and registration form |
| `src/screens/QuizScreen.test.tsx` | start screen, answering, keyboard shortcuts, hints, vibration, round saving, weak mode, points and level-ups |
| `src/components/TabBar.test.tsx` | tab navigation (Practice, Words, Rules, Awards, Profile) and the shortcut list |
| `src/rules.test.ts` | rules page helpers: article filter, grouping, summaries |
| `src/screens/RulesScreen.test.tsx` | rules page: groups, cards, word lists, filter, errors |
| `src/forecast.test.ts` | forecast chart helpers |
| `src/mixups.test.ts` | mix-up card helpers: rates, bar widths, wording |
| `src/components/MixupsCard.test.tsx` | mix-up card: pairs, examples, empty state |
| `src/gamification.test.ts` | point formatting, award wording, level progress, sums |
| `src/components/LevelCard.test.tsx` | level card: ring, points by source, rules |
| `src/components/Medal.test.tsx` | medal: icon, tier colour, locked look |
| `src/components/Icon.test.tsx` | icon names, fallback, decoration only |
| `src/cosmetics.test.ts` | banner colours, cosmetic helpers, wording of new unlocks |
| `src/components/ProfileHeader.test.tsx` | profile header: name, title, emblem, banner |
| `src/components/CollectionView.test.tsx` | collection: choosing, locked items, errors |
| `src/components/AppearanceSettings.test.tsx` | free and unlockable accent colours |
| `src/screens/AwardsScreen.test.tsx` | Awards tab: switching between achievements and collection |
| `src/screens/AchievementsScreen.test.tsx` | Awards tab: totals, groups, cards, progress, filters, errors |
| `src/components/ForecastCard.test.tsx` | forecast card: numbers, bars, wording |
| `src/wordHistory.test.ts` | date formatting and the "latest answers" note |
| `src/components/WordHistoryDialog.test.tsx` | history dialog: facts, answers, errors, closing, focus |
| `src/screens/WordsScreen.test.tsx` | word list: loading, search, filters, status, opening the history, errors |
| `src/screens/ProfileScreen.test.tsx` | statistics, forecast, round history, settings, appearance |
| `src/App.test.tsx` | session restore, tabs (practice, words, profile), weak practice from the profile, logout, theme |

Shared setup is in `src/test/setup.ts`, and helpers (sample data, fake
vibration and colour-scheme support) are in `src/test/helpers.ts`.

When you add a screen or a feature, add a `*.test.tsx` file next to it. The
screen tests replace `../api` with fakes, so no server is needed.