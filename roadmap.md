# WortWerk Roadmap 🇩🇪

Planned and finished features of the WortWerk web app (PWA). The command-line tool is described in [docs/cli.md](./docs/cli.md).

## 🎯 Practice

* [x] Practise the article of a word (der, die, das)
* [x] Timed rounds of 5, 10, 20 or 30 words with a Start button and live clock
* [x] Spaced repetition with FSRS (a memory model that schedules each word for 90% recall)

* [ ] Personal FSRS parameters trained on the answers of each user
* [x] Weak-word practice
* [x] Article hints after a wrong answer
* [x] Page with the ending rules and example words
* [x] Keyboard shortcuts on larger screens
* [x] Vibration on wrong answers (Android)
* [ ] Words that accept two articles (for example der/das See)

## 📊 Statistics

* [x] Accuracy, speed and mastered words
* [x] Statistics per article and per CEFR level
* [x] 14-day activity chart
* [x] Words to review and a review forecast
* [x] Most common mix-ups between articles
* [x] Round history with best rounds
* [x] Searchable word list with a status for each word
* [x] Answer history for each word

## 🏆 Motivation

* [x] Points and levels
* [x] Achievements with bronze, silver and gold tiers
* [x] Unlockable titles, emblems, banners and accent colours
* [x] Time zone setting, daily goal and streaks
* [x] Daily quests with bonus points
* [x] Weekly quests with bonus points
* [ ] Weekly recap
* [ ] Leaderboard among profiles (opt-in, privacy decision first)
* [ ] Store points instead of recalculating them from the whole history

## 👤 Profiles & Security

* [x] Profiles with username and password
* [x] Change password and delete account
* [x] Login rate limiting
* [ ] Sign out other devices after a password change
* [ ] Password reset
* [ ] Privacy policy page

## 🎨 Look & Feel

* [x] Mobile-first layout, installable as an app
* [x] Desktop layout with a side menu
* [x] Light, dark and system theme
* [x] Accent colours
* [ ] More themes
* [ ] Interface in other languages

## ☁️ Hosting & Operations

* [x] PostgreSQL database
* [x] Docker image and Render Blueprint
* [x] Live app with HTTPS (Render and Neon, Frankfurt)
* [x] Scheduled local backups and a restore script
* [x] Monitoring queries for the database
* [ ] Automatic backups stored outside the laptop
* [ ] Custom domain
* [ ] Paid hosting without sleep time, if the app grows

## 📶 Offline

* [ ] Offline mode: queue answers and sync them later

## 🧪 Quality

* [x] Backend and frontend test suites
* [ ] Fix the remaining ESLint errors
* [ ] GitHub Actions: run all tests on every push
* [ ] Coverage report
* [ ] A few Playwright browser tests for the main journey

## 🔮 Long-Term Ideas

* [ ] Add A2 and B1 vocabulary
* [ ] Import vocabulary from a CSV file
* [ ] Classes or organizations for schools, with invite codes and seats
* [ ] Go beyond articles (plurals, translations) in the web app

---

> WortWerk is a personal learning project, so features will be added gradually.