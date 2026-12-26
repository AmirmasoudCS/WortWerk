import { vi } from "vitest";

import type {
  ActivityDay,
  RoundHistoryData,
  Summary,
  User,
  WordListItem,
  ArticleRule,
  Achievement,
  AchievementsData,
  Award,
  Cosmetic,
  CosmeticsData,
  Forecast,
  GamificationSummary,
  Mixups,
  RoundSaved,
  WordHistory,
} from "../api";

/** Make window.matchMedia report the given colour-scheme preference. */
export function setPrefersDark(prefersDark: boolean): void {
  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    writable: true,
    value: (query: string) => ({
      matches: query.includes("dark") ? prefersDark : false,
      media: query,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => false,
      onchange: null,
    }),
  });
}

/** Give the browser a vibrate function (jsdom has none), or remove it. */
export function setVibrate(vibrate: ReturnType<typeof vi.fn> | undefined): void {
  if (vibrate === undefined) {
    Reflect.deleteProperty(navigator, "vibrate");
    return;
  }

  Object.defineProperty(navigator, "vibrate", {
    configurable: true,
    writable: true,
    value: vibrate,
  });
}

export function makeUser(overrides: Partial<User> = {}): User {
  return {
    id: 1,
    username: "anna",
    display_name: "Anna K.",
    created_at: "2026-12-05 17:40:00",
    ...overrides,
  };
}

export function makeSummary(overrides: Partial<Summary> = {}): Summary {
  return {
    attempts: 30,
    correct: 24,
    accuracy: 80,
    avg_response_ms: 2500,
    words_seen: 12,
    words_mastered: 5,
    words_total: 40,
    by_article: {
      der: { attempts: 10, correct: 8, avg_ms: 2000 },
      die: { attempts: 12, correct: 10, avg_ms: 3000 },
      das: { attempts: 8, correct: 6, avg_ms: null },
    },
    by_level: {
      A1: { attempts: 30, correct: 24 },
    },
    ...overrides,
  };
}

export function makeActivity(): ActivityDay[] {
  return [];
}

export function makeRounds(
  overrides: Partial<RoundHistoryData> = {},
): RoundHistoryData {
  return {
    rounds_played: 0,
    recent: [],
    best: [],
    ...overrides,
  };
}

export function makeWord(overrides: Partial<WordListItem> = {}): WordListItem {
  return {
    word_id: 1,
    german: "Hund",
    article: "der",
    level: "A1",
    status: "new",
    attempts: 0,
    correct: 0,
    due_in_days: null,
    ...overrides,
  };
}

export function makeRule(overrides: Partial<ArticleRule> = {}): ArticleRule {
  return {
    kind: "ending",
    title: "-heit",
    article: "die",
    strength: "always",
    description: "Words ending in -heit are always die.",
    example: "die Gesundheit",
    note: null,
    follows: [],
    exceptions: [],
    ...overrides,
  };
}

export function makeForecast(overrides: Partial<Forecast> = {}): Forecast {
  return {
    due_now: 3,
    days: [2, 1, 0, 4, 0, 0, 1],
    later: 12,
    new_words: 5,
    ...overrides,
  };
}

export function makeMixups(overrides: Partial<Mixups> = {}): Mixups {
  return {
    total_answers: 60,
    total_wrong: 6,
    pairs: [
      {
        correct: "die",
        chosen: "der",
        count: 4,
        attempts: 20,
        rate: 20,
        examples: ["Katze", "Lampe"],
      },
      {
        correct: "das",
        chosen: "die",
        count: 2,
        attempts: 20,
        rate: 10,
        examples: ["Buch"],
      },
    ],
    ...overrides,
  };
}

export function makeWordHistory(overrides: Partial<WordHistory> = {}): WordHistory {
  return {
    word_id: 1,
    german: "Hund",
    article: "der",
    level: "A1",
    status: "learning",
    attempts: 3,
    correct: 2,
    avg_response_ms: 2500,
    box: 3,
    max_box: 6,
    due_in_days: 7,
    due_at: "2026-12-17T12:00:00Z",
    stability_days: 12.3,
    difficulty: 5.2,
    recall_now: 0.87,
    answers: [
      {
        chosen_article: "der",
        is_correct: true,
        response_ms: 2100,
        answered_at: "2026-12-10T12:00:00Z",
      },
      {
        chosen_article: "die",
        is_correct: false,
        response_ms: 4000,
        answered_at: "2026-12-09T12:00:00Z",
      },
      {
        chosen_article: "der",
        is_correct: true,
        response_ms: null,
        answered_at: "2026-12-08T12:00:00Z",
      },
    ],
    ...overrides,
  };
}

export function makeAward(overrides: Partial<Award> = {}): Award {
  return {
    points_earned: 0,
    parts: {},
    points_total: 0,
    level: 1,
    leveled_up: false,
    achievements: [],
    cosmetics: [],
    ...overrides,
  };
}

export function makeCosmetic(overrides: Partial<Cosmetic> = {}): Cosmetic {
  return {
    id: "wortsammler",
    type: "title",
    name: "Wortsammler",
    detail: "Word collector",
    icon: null,
    unlocked: false,
    hint: "Reach level 5",
    ...overrides,
  };
}

export function makeCosmetics(overrides: Partial<CosmeticsData> = {}): CosmeticsData {
  return {
    items: [
      makeCosmetic({ id: "neuling", name: "Neuling", detail: "Beginner", unlocked: true, hint: "Reach level 1" }),
      makeCosmetic({ id: "lehrling", name: "Lehrling", detail: "Apprentice", unlocked: true, hint: "Reach level 3" }),
      makeCosmetic(),
      makeCosmetic({ id: "emblem_feather", type: "emblem", name: "Feather", detail: null, icon: "feather", unlocked: true, hint: "Unlock the achievement “First steps”" }),
      makeCosmetic({ id: "emblem_crown", type: "emblem", name: "Crown", detail: null, icon: "crown", hint: "Unlock the achievement “Wortmeister”" }),
      makeCosmetic({ id: "dawn", type: "banner", name: "Dawn", detail: null, unlocked: true, hint: "Reach level 1" }),
      makeCosmetic({ id: "meadow", type: "banner", name: "Meadow", detail: null, hint: "Reach level 4" }),
      makeCosmetic({ id: "indigo", type: "accent", name: "Indigo", detail: null, unlocked: true, hint: "Reach level 6" }),
      makeCosmetic({ id: "sky", type: "accent", name: "Sky", detail: null, hint: "Unlock the achievement “Warm-up”" }),
    ],
    equipped: { title: null, emblem: null, banner: null },
    active: {
      title: { id: "lehrling", type: "title", name: "Lehrling", detail: "Apprentice", icon: null },
      emblem: null,
      banner: { id: "dawn", type: "banner", name: "Dawn", detail: null, icon: null },
    },
    ...overrides,
  };
}

export function makeAchievement(overrides: Partial<Achievement> = {}): Achievement {
  return {
    id: "answers_100",
    group: "answers",
    tier: "bronze",
    name: "Warm-up",
    description: "Give 100 answers.",
    unit: "",
    unlocked: false,
    unlocked_at: null,
    value: 37,
    target: 100,
    ...overrides,
  };
}

export function makeAchievements(
  overrides: Partial<AchievementsData> = {},
): AchievementsData {
  return {
    groups: [
      { id: "answers", title: "Answers" },
      { id: "accuracy", title: "Accuracy" },
    ],
    unlocked: 1,
    total: 4,
    achievements: [
      makeAchievement({
        id: "first_answer",
        tier: null,
        name: "First steps",
        description: "Answer your first word.",
        unlocked: true,
        unlocked_at: "2026-12-10T12:00:00Z",
        value: 1,
        target: 1,
      }),
      makeAchievement(),
      makeAchievement({
        id: "answers_500",
        tier: "silver",
        name: "Regular",
        description: "Give 500 answers.",
        value: 37,
        target: 500,
      }),
      makeAchievement({
        id: "accuracy_90",
        group: "accuracy",
        tier: "bronze",
        name: "Steady aim",
        description: "Get at least 90% of 50 answers in a row right.",
        unit: "%",
        value: 87.5,
        target: 90,
      }),
    ],
    ...overrides,
  };
}

export function makeRoundSaved(overrides: Partial<Award> = {}): RoundSaved {
  return { status: "saved", award: makeAward(overrides) };
}

export function makeGamification(
  overrides: Partial<GamificationSummary> = {},
): GamificationSummary {
  return {
    points: 1240,
    level: 5,
    level_start: 1000,
    next_level_at: 1800,
    points_into_level: 240,
    points_to_next: 560,
    breakdown: {
      first_answers: 600,
      reviews: 300,
      extra_practice: 40,
      mastery: 250,
      rounds: 50,
      quests: 0,
    },
    rules: [
      {
        source: "first_answers",
        label: "First answer to a word",
        points: "+10 if correct, +3 if wrong",
      },
      {
        source: "reviews",
        label: "Correct review of a word that is due",
        points: "+4 to +10, more for higher review stages",
      },
      {
        source: "extra_practice",
        label: "Correct extra practice of a word that is not due",
        points: "+1, once a day per word",
      },
      {
        source: "mastery",
        label: "Word mastered for the first time",
        points: "+25",
      },
      {
        source: "rounds",
        label: "Finished round of 5+ answers",
        points: "+5, +5 more if every answer is correct",
      },
    ],
    ...overrides,
  };
}