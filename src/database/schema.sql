CREATE TABLE IF NOT EXISTS vocabulary (
    id INTEGER PRIMARY KEY AUTOINCREMENT,

    german TEXT NOT NULL UNIQUE,
    english TEXT NOT NULL,

    article TEXT NOT NULL CHECK (article IN ('der', 'die', 'das')),
    plural TEXT,

    level TEXT CHECK (level IN ('A1', 'A2', 'B1', 'B2', 'C1', 'C2')),

    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,

    username TEXT NOT NULL UNIQUE COLLATE NOCASE,
    display_name TEXT NOT NULL,
    password_hash TEXT NOT NULL,

    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS article_attempts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,

    user_id INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    word_id INTEGER NOT NULL REFERENCES vocabulary (id) ON DELETE CASCADE,

    chosen_article TEXT NOT NULL CHECK (chosen_article IN ('der', 'die', 'das')),
    is_correct INTEGER NOT NULL CHECK (is_correct IN (0, 1)),
    response_ms INTEGER,

    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_attempts_user_word
    ON article_attempts (user_id, word_id);

CREATE INDEX IF NOT EXISTS idx_attempts_user_date
    ON article_attempts (user_id, created_at);

CREATE TABLE IF NOT EXISTS practice_rounds (
    id INTEGER PRIMARY KEY AUTOINCREMENT,

    user_id INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,

    mode TEXT NOT NULL CHECK (mode IN ('regular', 'weak')),
    total INTEGER NOT NULL CHECK (total > 0),
    correct INTEGER NOT NULL CHECK (correct >= 0 AND correct <= total),
    duration_ms INTEGER NOT NULL CHECK (duration_ms >= 0),

    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_rounds_user_date
    ON practice_rounds (user_id, created_at);

CREATE TABLE IF NOT EXISTS user_achievements (
    user_id INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    achievement_id TEXT NOT NULL,

    unlocked_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    PRIMARY KEY (user_id, achievement_id)
);

CREATE TABLE IF NOT EXISTS user_cosmetics (
    user_id INTEGER PRIMARY KEY REFERENCES users (id) ON DELETE CASCADE,

    title_id TEXT,
    emblem_id TEXT,
    banner_id TEXT
);

CREATE TABLE IF NOT EXISTS user_daily_settings (
    user_id INTEGER PRIMARY KEY REFERENCES users (id) ON DELETE CASCADE,

    timezone TEXT,
    daily_goal INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS user_quest_rewards (
    user_id INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    quest_id TEXT NOT NULL,
    day TEXT NOT NULL,

    attempt_id INTEGER NOT NULL,
    points INTEGER NOT NULL,

    PRIMARY KEY (user_id, quest_id, day)
);