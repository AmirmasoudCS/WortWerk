export type Article = "der" | "die" | "das";

export const ARTICLES: Article[] = ["der", "die", "das"];

export type User = {
  id: number;
  username: string;
  display_name: string;
};

export type Question = {
  word_id: number;
  german: string;
  level: string | null;
};

export type AnswerResult = {
  is_correct: boolean;
  correct_article: Article;
  german: string;
};

type AuthResponse = {
  token: string;
  user: User;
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
): Promise<User> {
  const data = await request<AuthResponse>("/auth/register", {
    method: "POST",
    body: JSON.stringify({
      username,
      password,
      display_name: displayName || null,
    }),
  });

  saveToken(data.token);

  return data.user;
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

export function getQuestions(count: number): Promise<Question[]> {
  return request<Question[]>(`/practice/questions?count=${count}`);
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