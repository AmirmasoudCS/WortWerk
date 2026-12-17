# WortWerk CLI

The command-line tool manages the vocabulary and offers article, translation and plural practice, quizzes and exports. It shares its database with the [web app](../README.md). Run all commands from the project root after [installing the Python requirements](../README.md#-getting-started).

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

## ⌨️ Commands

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

The table in [Current Vocabulary](../README.md#-current-vocabulary) is generated from the database:

```bash
python -m scripts.update_readme              # update the table and the snapshot date
python -m scripts.update_readme --dry-run    # show the new table without changing the README
python -m scripts.update_readme --check      # exit with 1 if the table is outdated
```

The script only replaces what is between the `vocabulary-table` markers in the main README, and only changes the snapshot date when the numbers change. Words without a valid CEFR level are not shown in the table (the script tells you if there are any).

## 📸 Screenshots

### Practice Mode

<div align="center">

<img src="../assets/images/screenshots/menu.png" alt="WortWerk Practice Mode" width="600">

</div>
</br>

### Vocabulary List

<div align="center">

<img src="../assets/images/screenshots/stats.png" alt="WortWerk Vocabulary List" width="600">

</div>
</br>

### Wrong Answer

<div align="center">

<img src="../assets/images/screenshots/wrong.png" alt="WortWerk Vocabulary List" width="600">

</div>
</br>

### Session Summary

<div align="center">

<img src="../assets/images/screenshots/summary.png" alt="WortWerk Vocabulary List" width="600">

</div>
</br>