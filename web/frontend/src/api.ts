export type Article = "der" | "die" | "das";

export const ARTICLES: Article[] = ["der", "die", "das"];

export type User = {
  id: number;
  username: string;
  display_name: string;
  created_at: string | null;
};

export type Question = {
  word_id: number;
  german: string;
  level: string | null;
};

export type Hint = {
  text: string;
  is_exception: boolean;
};

export type PointSource =
  | "quests"
  | "first_answers"
  | "reviews"
  | "extra_practice"
  | "mastery"
  | "rounds";

export type PointParts = Partial<Record<PointSource, number>>;

/** What an answer or a finished round earned. */
export type AchievementTier = "bronze" | "silver" | "gold" | null;

/** An achievement that was just unlocked. */
export type UnlockedAchievement = {
  id: string;
  group: string;
  tier: AchievementTier;
  name: string;
  description: string;
};

export type CosmeticType = "title" | "emblem" | "banner" | "accent";

/** A title, emblem, banner or colour. */
export type CosmeticBrief = {
  id: string;
  type: CosmeticType;
  name: string;
  detail: string | null;
  icon: string | null;
};

export type Cosmetic = CosmeticBrief & {
  unlocked: boolean;
  hint: string;
};

export type EquippedCosmetics = {
  title: string | null;
  emblem: string | null;
  banner: string | null;
};

export type ActiveCosmetics = {
  title: CosmeticBrief | null;
  emblem: CosmeticBrief | null;
  banner: CosmeticBrief;
};

export type CosmeticsData = {
  items: Cosmetic[];
  equipped: EquippedCosmetics;
  active: ActiveCosmetics;
};

export type Award = {
  points_earned: number;
  parts: PointParts;
  points_total: number;
  level: number;
  leveled_up: boolean;
  achievements: UnlockedAchievement[];
  cosmetics: CosmeticBrief[];
};

export type Achievement = UnlockedAchievement & {
  unit: string;
  unlocked: boolean;
  unlocked_at: string | null;
  value: number;
  target: number;
};

export type AchievementGroup = {
  id: string;
  title: string;
};

export type AchievementsData = {
  groups: AchievementGroup[];
  unlocked: number;
  total: number;
  achievements: Achievement[];
};

export function getCosmetics(): Promise<CosmeticsData> {
  return request<CosmeticsData>("/gamification/cosmetics");
}

/** Chooses a title, emblem and/or banner; null clears a choice. */
export function saveCosmetics(
  changes: Partial<EquippedCosmetics>,
): Promise<CosmeticsData> {
  return request<CosmeticsData>("/gamification/cosmetics", {
    method: "PUT",
    body: JSON.stringify(changes),
  });
}

export function getAchievements(): Promise<AchievementsData> {
  return request<AchievementsData>("/gamification/achievements");
}

export type AnswerResult = {
  is_correct: boolean;
  correct_article: Article;
  german: string;
  hint: Hint | null;
  award: Award;
};

export type RoundSaved = {
  status: string;
  award: Award;
};

export type PointRule = {
  source: PointSource;
  label: string;
  points: string;
};

export type GamificationSummary = {
  points: number;
  level: number;
  level_start: number;
  next_level_at: number;
  points_into_level: number;
  points_to_next: number;
  breakdown: Record<PointSource, number>;
  rules: PointRule[];
};

export function getGamification(): Promise<GamificationSummary> {
  return request<GamificationSummary>("/gamification/summary");
}

export type PracticeMode = "regular" | "weak";

type AuthResponse = {
  token: string;
  user: User;
  recovery_code?: string | null;
};

const TOKEN_KEY = "wortwerk_token";

export class ApiError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export function hasToken(): boolean {
  return getToken() !== null;
}

export function clearToken(): void {
  try {
    localStorage.removeItem(TOKEN_KEY);
  } catch {
    // Storage can be unavailable (private mode); nothing to clear.
  }
}

function getToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

function saveToken(token: string): void {
  try {
    localStorage.setItem(TOKEN_KEY, token);
  } catch {
    // The user will simply have to log in again next time.
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers);
  const token = getToken();

  if (options.body) {
    headers.set("Content-Type", "application/json");
  }

  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  let response: Response;

  try {
    response = await fetch(`/api${path}`, { ...options, headers });
  } catch {
    throw new ApiError(0, "Cannot reach the server. Check your connection.");
  }

  if (!response.ok) {
    let message = "Something went wrong.";

    try {
      const data = await response.json();

      if (typeof data.detail === "string") {
        message = data.detail;
      } else if (Array.isArray(data.detail) && data.detail[0]?.msg) {
        message = data.detail[0].msg;
      }
    } catch {
      // Keep the generic message.
    }

    throw new ApiError(response.status, message);
  }

  return (await response.json()) as T;
}

export async function register(
  username: string,
  password: string,
  displayName: string,
): Promise<{ user: User; recoveryCode: string }> {
  const data = await request<AuthResponse>("/auth/register", {
    method: "POST",
    body: JSON.stringify({
      username,
      password,
      display_name: displayName || null,
    }),
  });

  saveToken(data.token);

  return { user: data.user, recoveryCode: data.recovery_code ?? "" };
}

export async function login(username: string, password: string): Promise<User> {
  const data = await request<AuthResponse>("/auth/login", {
    method: "POST",
    body: JSON.stringify({ username, password }),
  });

  saveToken(data.token);

  return data.user;
}

export function getMe(): Promise<User> {
  return request<User>("/auth/me");
}

export function changePassword(
  currentPassword: string,
  newPassword: string,
): Promise<unknown> {
  return request<unknown>("/auth/change-password", {
    method: "POST",
    body: JSON.stringify({
      current_password: currentPassword,
      new_password: newPassword,
    }),
  });
}

export async function deleteAccount(password: string): Promise<void> {
  await request<unknown>("/auth/delete-account", {
    method: "POST",
    body: JSON.stringify({ password }),
  });

  clearToken();
}

export function getQuestions(
  count: number,
  levels: string[] = [],
  mode: PracticeMode = "regular",
): Promise<Question[]> {
  const levelParam = levels.length > 0 ? `&levels=${levels.join(",")}` : "";

  return request<Question[]>(
    `/practice/questions?count=${count}&mode=${mode}${levelParam}`,
  );
}

export function submitAnswer(
  wordId: number,
  article: Article,
  responseMs: number,
): Promise<AnswerResult> {
  return request<AnswerResult>("/practice/answer", {
    method: "POST",
    body: JSON.stringify({
      word_id: wordId,
      article,
      response_ms: responseMs,
    }),
  });
}

export type AnswerCounts = {
  attempts: number;
  correct: number;
  avg_ms?: number | null;
};

export type Summary = {
  attempts: number;
  correct: number;
  accuracy: number;
  avg_response_ms: number | null;
  words_seen: number;
  words_mastered: number;
  words_total: number;
  by_article: Record<Article, AnswerCounts>;
  by_level: Record<string, AnswerCounts>;
};

export type ActivityDay = {
  date: string;
  attempts: number;
  correct: number;
  avg_ms: number | null;
};

export type WeakWord = {
  word_id: number;
  german: string;
  article: Article;
  attempts: number;
  correct: number;
};

export function getSummary(): Promise<Summary> {
  return request<Summary>("/stats/summary");
}

export function getActivity(days: number): Promise<ActivityDay[]> {
  return request<ActivityDay[]>(`/stats/activity?days=${days}`);
}

export function getWeakWords(limit: number): Promise<WeakWord[]> {
  return request<WeakWord[]>(`/stats/weak-words?limit=${limit}`);
}

export type WordStatus = "new" | "learning" | "weak" | "mastered";

export type WordListItem = {
  word_id: number;
  german: string;
  article: Article;
  level: string | null;
  status: WordStatus;
  attempts: number;
  correct: number;
  due_in_days: number | null;
};

export function getWordList(): Promise<WordListItem[]> {
  return request<WordListItem[]>("/stats/words");
}

export type WordAnswer = {
  chosen_article: Article;
  is_correct: boolean;
  response_ms: number | null;
  answered_at: string;
};

export type WordHistory = {
  word_id: number;
  german: string;
  article: Article;
  level: string | null;
  status: WordStatus;
  attempts: number;
  correct: number;
  avg_response_ms: number | null;
  box: number | null;
  max_box: number;
  due_in_days: number | null;
  due_at: string | null;
  stability_days: number | null;
  difficulty: number | null;
  recall_now: number | null;
  answers: WordAnswer[];
};

export function getWordHistory(wordId: number): Promise<WordHistory> {
  return request<WordHistory>(`/stats/words/${wordId}/history`);
}

export type MixupPair = {
  correct: Article;
  chosen: Article;
  count: number;
  attempts: number;
  rate: number;
  examples: string[];
};

export type Mixups = {
  total_answers: number;
  total_wrong: number;
  pairs: MixupPair[];
};

export function getMixups(): Promise<Mixups> {
  return request<Mixups>("/stats/mixups");
}

export type Forecast = {
  due_now: number;
  days: number[];
  later: number;
  new_words: number;
};

export function getForecast(): Promise<Forecast> {
  return request<Forecast>("/stats/forecast");
}

export type RuleStrength = "always" | "nearly always" | "mostly";

export type RuleWord = {
  german: string;
  article: Article;
};

export type ArticleRule = {
  kind: "ending" | "category";
  title: string;
  article: Article;
  strength: RuleStrength;
  description: string;
  example: string;
  note: string | null;
  follows: RuleWord[];
  exceptions: RuleWord[];
};

export function getArticleRules(): Promise<ArticleRule[]> {
  return request<ArticleRule[]>("/hints/rules");
}

export type ReviewOverview = {
  due: number;
  new: number;
  weak: number;
  total: number;
};

export type RoundRecord = {
  mode: PracticeMode;
  total: number;
  correct: number;
  duration_ms: number;
  created_at: string;
};

export type RoundHistoryData = {
  rounds_played: number;
  recent: RoundRecord[];
  best: RoundRecord[];
};

export function getOverview(levels: string[] = []): Promise<ReviewOverview> {
  const levelParam = levels.length > 0 ? `?levels=${levels.join(",")}` : "";

  return request<ReviewOverview>(`/practice/overview${levelParam}`);
}

export function saveRound(
  mode: PracticeMode,
  total: number,
  correct: number,
  durationMs: number,
): Promise<RoundSaved> {
  return request<RoundSaved>("/practice/rounds", {
    method: "POST",
    body: JSON.stringify({
      mode,
      total,
      correct,
      duration_ms: durationMs,
    }),
  });
}

export function getRoundHistory(limit: number): Promise<RoundHistoryData> {
  return request<RoundHistoryData>(`/stats/rounds?limit=${limit}`);
}

export type Quest = {
  id: string;
  name: string;
  target: number;
  value: number;
  done: boolean;
  points: number;
};

export type Daily = {
  timezone: string | null;
  daily_goal: number;
  goals: number[];
  answered_today: number;
  streak: number;
  best_streak: number;
  quests: Quest[];
  weekly_quests: Quest[];
  day_seconds_left: number;
  week_seconds_left: number;
};

export function getDaily(): Promise<Daily> {
  return request<Daily>("/gamification/daily");
}

export function updateDaily(changes: {
  timezone?: string;
  daily_goal?: number;
}): Promise<Daily> {
  return request<Daily>("/gamification/daily", {
    method: "PUT",
    body: JSON.stringify(changes),
  });
}

export async function resetWithCode(
  username: string,
  recoveryCode: string,
  newPassword: string,
): Promise<string> {
  const data = await request<{ recovery_code: string }>("/auth/reset-with-code", {
    method: "POST",
    body: JSON.stringify({
      username,
      recovery_code: recoveryCode,
      new_password: newPassword,
    }),
  });

  return data.recovery_code;
}

export async function hasRecoveryCode(): Promise<boolean> {
  const data = await request<{ has_code: boolean }>("/auth/recovery-code");

  return data.has_code;
}

export async function createRecoveryCode(password: string): Promise<string> {
  const data = await request<{ recovery_code: string }>("/auth/recovery-code", {
    method: "POST",
    body: JSON.stringify({ password }),
  });

  return data.recovery_code;
}