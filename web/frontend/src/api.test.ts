import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  ApiError,
  changePassword,
  clearToken,
  deleteAccount,
  getArticleRules,
  getAchievements,
  getCosmetics,
  getForecast,
  getGamification,
  getMixups,
  saveCosmetics,
  getWordHistory,
  getMe,
  getWordList,
  getOverview,
  getQuestions,
  hasToken,
  login,
  register,
  saveRound,
} from "./api";

const TOKEN_KEY = "wortwerk_token";

const USER = {
  id: 1,
  username: "anna",
  display_name: "Anna K.",
  created_at: null,
};

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function mockFetch(response: Response | Error) {
  const fetchMock = vi.fn(async () => {
    if (response instanceof Error) {
      throw response;
    }

    // A response body can only be read once, so give every call its own copy.
    return response.clone();
  });

  vi.stubGlobal("fetch", fetchMock);

  return fetchMock;
}

function lastRequest(fetchMock: ReturnType<typeof mockFetch>) {
  const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];

  return { url, init, headers: init.headers as Headers };
}

describe("session token", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("login stores the token and returns the user", async () => {
    const fetchMock = mockFetch(jsonResponse({ token: "abc", user: USER }));

    const user = await login("anna", "geheim123");
    const { url, init, headers } = lastRequest(fetchMock);

    expect(user).toEqual(USER);
    expect(localStorage.getItem(TOKEN_KEY)).toBe("abc");
    expect(hasToken()).toBe(true);
    expect(url).toBe("/api/auth/login");
    expect(init.method).toBe("POST");
    expect(JSON.parse(init.body as string)).toEqual({
      username: "anna",
      password: "geheim123",
    });
    expect(headers.get("Content-Type")).toBe("application/json");
  });

  it("register sends the display name, or null when empty", async () => {
    const fetchMock = mockFetch(jsonResponse({ token: "abc", user: USER }, 201));

    await register("anna", "geheim123", "");

    expect(JSON.parse(lastRequest(fetchMock).init.body as string)).toEqual({
      username: "anna",
      password: "geheim123",
      display_name: null,
    });
  });

  it("requests carry the token once logged in", async () => {
    localStorage.setItem(TOKEN_KEY, "abc");
    const fetchMock = mockFetch(jsonResponse(USER));

    await getMe();

    expect(lastRequest(fetchMock).headers.get("Authorization")).toBe("Bearer abc");
  });

  it("requests carry no Authorization header without a token", async () => {
    const fetchMock = mockFetch(jsonResponse(USER));

    await getMe();

    expect(lastRequest(fetchMock).headers.get("Authorization")).toBeNull();
  });

  it("clearToken logs out", () => {
    localStorage.setItem(TOKEN_KEY, "abc");

    clearToken();

    expect(hasToken()).toBe(false);
  });
});

describe("errors", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("uses the message the server sends", async () => {
    mockFetch(jsonResponse({ detail: "Incorrect username or password." }, 401));

    await expect(login("anna", "wrong")).rejects.toMatchObject({
      status: 401,
      message: "Incorrect username or password.",
    });
  });

  it("uses the first message of a validation error", async () => {
    mockFetch(jsonResponse({ detail: [{ msg: "Field required" }] }, 422));

    await expect(getMe()).rejects.toMatchObject({
      status: 422,
      message: "Field required",
    });
  });

  it("falls back to a generic message for an unreadable error", async () => {
    mockFetch(new Response("<html>oops</html>", { status: 500 }));

    await expect(getMe()).rejects.toMatchObject({
      status: 500,
      message: "Something went wrong.",
    });
  });

  it("reports a network failure with status 0", async () => {
    mockFetch(new Error("offline"));

    const error = await getMe().catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({
      status: 0,
      message: "Cannot reach the server. Check your connection.",
    });
  });
});

describe("practice requests", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("asks for regular questions by default", async () => {
    const fetchMock = mockFetch(jsonResponse([]));

    await getQuestions(5);

    expect(lastRequest(fetchMock).url).toBe("/api/practice/questions?count=5&mode=regular");
  });

  it("passes the mode and the levels", async () => {
    const fetchMock = mockFetch(jsonResponse([]));

    await getQuestions(10, ["A1", "A2"], "weak");

    expect(lastRequest(fetchMock).url).toBe(
      "/api/practice/questions?count=10&mode=weak&levels=A1,A2",
    );
  });

  it("asks for the review overview, with or without levels", async () => {
    const fetchMock = mockFetch(jsonResponse({ due: 0, new: 0, weak: 0, total: 0 }));

    await getOverview();
    await getOverview(["B1"]);

    const urls = fetchMock.mock.calls.map((call) => (call as unknown as [string])[0]);

    expect(urls).toEqual([
      "/api/practice/overview",
      "/api/practice/overview?levels=B1",
    ]);
  });

  it("saves a finished round", async () => {
    const fetchMock = mockFetch(jsonResponse({ status: "saved" }, 201));

    await saveRound("regular", 10, 9, 48000);

    const { url, init } = lastRequest(fetchMock);

    expect(url).toBe("/api/practice/rounds");
    expect(init.method).toBe("POST");
    expect(JSON.parse(init.body as string)).toEqual({
      mode: "regular",
      total: 10,
      correct: 9,
      duration_ms: 48000,
    });
  });
});

describe("account requests", () => {
  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem(TOKEN_KEY, "abc");
  });

  it("changes the password", async () => {
    const fetchMock = mockFetch(jsonResponse({ status: "ok" }));

    await changePassword("geheim123", "neuespasswort");

    const { url, init, headers } = lastRequest(fetchMock);

    expect(url).toBe("/api/auth/change-password");
    expect(init.method).toBe("POST");
    expect(JSON.parse(init.body as string)).toEqual({
      current_password: "geheim123",
      new_password: "neuespasswort",
    });
    expect(headers.get("Authorization")).toBe("Bearer abc");
    expect(hasToken()).toBe(true);
  });

  it("reports a wrong current password and keeps the session", async () => {
    mockFetch(jsonResponse({ detail: "The current password is incorrect." }, 403));

    await expect(changePassword("falsch1234", "neuespasswort")).rejects.toMatchObject({
      status: 403,
      message: "The current password is incorrect.",
    });
    expect(hasToken()).toBe(true);
  });

  it("deleting the account sends the password and drops the token", async () => {
    const fetchMock = mockFetch(jsonResponse({ status: "deleted" }));

    await deleteAccount("geheim123");

    const { url, init } = lastRequest(fetchMock);

    expect(url).toBe("/api/auth/delete-account");
    expect(init.method).toBe("POST");
    expect(JSON.parse(init.body as string)).toEqual({ password: "geheim123" });
    expect(hasToken()).toBe(false);
  });

  it("a failed deletion keeps the token", async () => {
    mockFetch(jsonResponse({ detail: "The current password is incorrect." }, 403));

    await expect(deleteAccount("falsch1234")).rejects.toMatchObject({ status: 403 });
    expect(hasToken()).toBe(true);
  });
});

describe("word list request", () => {
  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem(TOKEN_KEY, "abc");
  });

  it("loads the word list with the session token", async () => {
    const words = [
      {
        word_id: 1,
        german: "Hund",
        article: "der",
        level: "A1",
        status: "new",
        attempts: 0,
        correct: 0,
        due_in_days: null,
      },
    ];
    const fetchMock = mockFetch(jsonResponse(words));

    await expect(getWordList()).resolves.toEqual(words);

    const { url, headers } = lastRequest(fetchMock);

    expect(url).toBe("/api/stats/words");
    expect(headers.get("Authorization")).toBe("Bearer abc");
  });

  it("reports an expired session", async () => {
    mockFetch(jsonResponse({ detail: "Please log in again." }, 401));

    await expect(getWordList()).rejects.toMatchObject({ status: 401 });
  });
});

describe("ending rules request", () => {
  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem(TOKEN_KEY, "abc");
  });

  it("loads the rules with the session token", async () => {
    const rules = [
      {
        kind: "ending",
        title: "-heit",
        article: "die",
        strength: "always",
        description: "Words ending in -heit are always die.",
        example: "die Gesundheit",
        note: null,
        follows: [{ german: "Freiheit", article: "die" }],
        exceptions: [],
      },
    ];
    const fetchMock = mockFetch(jsonResponse(rules));

    await expect(getArticleRules()).resolves.toEqual(rules);

    const { url, headers } = lastRequest(fetchMock);

    expect(url).toBe("/api/hints/rules");
    expect(headers.get("Authorization")).toBe("Bearer abc");
  });

  it("reports an expired session", async () => {
    mockFetch(jsonResponse({ detail: "Please log in again." }, 401));

    await expect(getArticleRules()).rejects.toMatchObject({ status: 401 });
  });
});

describe("forecast request", () => {
  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem(TOKEN_KEY, "abc");
  });

  it("loads the forecast with the session token", async () => {
    const forecast = { due_now: 3, days: [2, 1, 0, 4, 0, 0, 1], later: 12, new_words: 5 };
    const fetchMock = mockFetch(jsonResponse(forecast));

    await expect(getForecast()).resolves.toEqual(forecast);

    const { url, headers } = lastRequest(fetchMock);

    expect(url).toBe("/api/stats/forecast");
    expect(headers.get("Authorization")).toBe("Bearer abc");
  });

  it("reports an expired session", async () => {
    mockFetch(jsonResponse({ detail: "Please log in again." }, 401));

    await expect(getForecast()).rejects.toMatchObject({ status: 401 });
  });
});

describe("mix-ups request", () => {
  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem(TOKEN_KEY, "abc");
  });

  it("loads the mix-ups with the session token", async () => {
    const mixups = {
      total_answers: 4,
      total_wrong: 2,
      pairs: [
        {
          correct: "die",
          chosen: "der",
          count: 2,
          attempts: 3,
          rate: 66.7,
          examples: ["Katze", "Lampe"],
        },
      ],
    };
    const fetchMock = mockFetch(jsonResponse(mixups));

    await expect(getMixups()).resolves.toEqual(mixups);

    const { url, headers } = lastRequest(fetchMock);

    expect(url).toBe("/api/stats/mixups");
    expect(headers.get("Authorization")).toBe("Bearer abc");
  });

  it("reports an expired session", async () => {
    mockFetch(jsonResponse({ detail: "Please log in again." }, 401));

    await expect(getMixups()).rejects.toMatchObject({ status: 401 });
  });
});

describe("word history request", () => {
  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem(TOKEN_KEY, "abc");
  });

  it("loads the history of one word with the session token", async () => {
    const history = { word_id: 7, german: "Hund", answers: [] };
    const fetchMock = mockFetch(jsonResponse(history));

    await expect(getWordHistory(7)).resolves.toEqual(history);

    const { url, headers } = lastRequest(fetchMock);

    expect(url).toBe("/api/stats/words/7/history");
    expect(headers.get("Authorization")).toBe("Bearer abc");
  });

  it("reports an unknown word", async () => {
    mockFetch(jsonResponse({ detail: "No word with ID 9." }, 404));

    await expect(getWordHistory(9)).rejects.toMatchObject({
      status: 404,
      message: "No word with ID 9.",
    });
  });
});

describe("points", () => {
  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem(TOKEN_KEY, "abc");
  });

  it("loads the points summary with the session token", async () => {
    const summary = { points: 120, level: 2, rules: [] };
    const fetchMock = mockFetch(jsonResponse(summary));

    await expect(getGamification()).resolves.toEqual(summary);

    const { url, headers } = lastRequest(fetchMock);

    expect(url).toBe("/api/gamification/summary");
    expect(headers.get("Authorization")).toBe("Bearer abc");
  });

  it("reports an expired session", async () => {
    mockFetch(jsonResponse({ detail: "Please log in again." }, 401));

    await expect(getGamification()).rejects.toMatchObject({ status: 401 });
  });
});

describe("achievements request", () => {
  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem(TOKEN_KEY, "abc");
  });

  it("loads the achievements with the session token", async () => {
    const data = { groups: [], unlocked: 0, total: 0, achievements: [] };
    const fetchMock = mockFetch(jsonResponse(data));

    await expect(getAchievements()).resolves.toEqual(data);

    const { url, headers } = lastRequest(fetchMock);

    expect(url).toBe("/api/gamification/achievements");
    expect(headers.get("Authorization")).toBe("Bearer abc");
  });

  it("reports an expired session", async () => {
    mockFetch(jsonResponse({ detail: "Please log in again." }, 401));

    await expect(getAchievements()).rejects.toMatchObject({ status: 401 });
  });
});

describe("cosmetics requests", () => {
  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem(TOKEN_KEY, "abc");
  });

  it("loads the collection with the session token", async () => {
    const data = { items: [], equipped: { title: null, emblem: null, banner: null } };
    const fetchMock = mockFetch(jsonResponse(data));

    await expect(getCosmetics()).resolves.toEqual(data);

    const { url, headers } = lastRequest(fetchMock);

    expect(url).toBe("/api/gamification/cosmetics");
    expect(headers.get("Authorization")).toBe("Bearer abc");
  });

  it("sends only what is chosen", async () => {
    const fetchMock = mockFetch(jsonResponse({ items: [] }));

    await saveCosmetics({ emblem: "emblem_feather" });

    const { url, init, headers } = lastRequest(fetchMock);

    expect(url).toBe("/api/gamification/cosmetics");
    expect(init.method).toBe("PUT");
    expect(JSON.parse(init.body as string)).toEqual({ emblem: "emblem_feather" });
    expect(headers.get("Authorization")).toBe("Bearer abc");
  });

  it("can clear a choice", async () => {
    const fetchMock = mockFetch(jsonResponse({ items: [] }));

    await saveCosmetics({ title: null });

    expect(JSON.parse(lastRequest(fetchMock).init.body as string)).toEqual({ title: null });
  });

  it("reports a cosmetic that is still locked", async () => {
    mockFetch(jsonResponse({ detail: "Crown is not unlocked yet." }, 403));

    await expect(saveCosmetics({ emblem: "emblem_crown" })).rejects.toMatchObject({
      status: 403,
      message: "Crown is not unlocked yet.",
    });
  });
});