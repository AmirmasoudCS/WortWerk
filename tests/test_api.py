"""End-to-end tests of the HTTP API (needs fastapi and httpx installed)."""

from src.database.database import Database
from src.progress.repository import MAX_COUNTED_RESPONSE_MS
from src.users.rate_limit import (
    MAX_FAILURES_PER_ADDRESS,
    MAX_FAILURES_PER_USER,
    WINDOW_SECONDS,
)


def register(client, username="anna", password="geheim123", display_name=None):
    """Register a profile and return the raw response."""

    return client.post(
        "/api/auth/register",
        json={
            "username": username,
            "password": password,
            "display_name": display_name,
        },
    )


def login_headers(client, username="anna"):
    """Register a profile and return the headers that authenticate it."""

    response = register(client, username)

    assert response.status_code == 201

    return {"Authorization": f"Bearer {response.json()['token']}"}


def login_attempt(client, username="anna", password="geheim123"):
    """Try to log in and return the raw response."""

    return client.post(
        "/api/auth/login",
        json={"username": username, "password": password},
    )


def fail_logins(client, times, username="anna"):
    """Make wrong login attempts that are answered with 401."""

    for _ in range(times):
        assert login_attempt(client, username, "falsch1234").status_code == 401


def answer(client, headers, word_id, article, response_ms=1500):
    return client.post(
        "/api/practice/answer",
        headers=headers,
        json={"word_id": word_id, "article": article, "response_ms": response_ms},
    )


# ---------- health and accounts ----------


def test_health(client):
    response = client.get("/api/health")

    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


def test_register_returns_token_and_profile(client):
    response = register(client, display_name="Anna K.")
    body = response.json()

    assert response.status_code == 201
    assert body["token"]
    assert body["user"]["username"] == "anna"
    assert body["user"]["display_name"] == "Anna K."
    assert "password" not in str(body)


def test_register_duplicate_username_conflicts(client):
    register(client)

    assert register(client, username="ANNA").status_code == 409


def test_register_rejects_bad_input(client):
    assert register(client, username="x").status_code == 422
    assert register(client, username="anna", password="kurz").status_code == 422


def test_login_with_correct_password(client):
    register(client)

    response = client.post(
        "/api/auth/login",
        json={"username": "anna", "password": "geheim123"},
    )

    assert response.status_code == 200
    assert response.json()["token"]


def test_login_with_wrong_password_or_unknown_user(client):
    register(client)

    wrong = client.post("/api/auth/login", json={"username": "anna", "password": "falsch1234"})
    unknown = client.post("/api/auth/login", json={"username": "nobody", "password": "geheim123"})

    assert wrong.status_code == 401
    assert unknown.status_code == 401
    assert wrong.json()["detail"] == unknown.json()["detail"]


def test_me_returns_the_logged_in_profile(client):
    headers = login_headers(client)

    response = client.get("/api/auth/me", headers=headers)

    assert response.status_code == 200
    assert response.json()["username"] == "anna"
    assert response.json()["created_at"]


def test_protected_routes_need_a_token(client):
    for path in (
        "/api/auth/me",
        "/api/practice/questions",
        "/api/practice/overview",
        "/api/stats/summary",
        "/api/stats/activity",
        "/api/stats/weak-words",
        "/api/stats/rounds",
        "/api/stats/words",
        "/api/stats/forecast",
        "/api/stats/mixups",
        "/api/stats/words/1/history",
        "/api/gamification/summary",
        "/api/gamification/achievements",
        "/api/gamification/cosmetics",
        "/api/hints/rules",
    ):
        assert client.get(path).status_code == 401, path

    for path in (
        "/api/auth/change-password",
        "/api/auth/delete-account",
    ):
        assert client.post(path, json={}).status_code == 401, path


def test_tampered_token_is_rejected(client):
    headers = login_headers(client)
    headers["Authorization"] += "x"

    assert client.get("/api/auth/me", headers=headers).status_code == 401


# ---------- login rate limiting ----------


def test_login_is_blocked_after_repeated_failures(client):
    register(client)
    fail_logins(client, MAX_FAILURES_PER_USER)

    response = login_attempt(client)

    assert response.status_code == 429
    assert "Too many failed attempts" in response.json()["detail"]
    assert int(response.headers["Retry-After"]) > 0


def test_blocked_login_rejects_even_the_correct_password(client):
    register(client)
    fail_logins(client, MAX_FAILURES_PER_USER)

    assert login_attempt(client, password="geheim123").status_code == 429


def test_login_works_again_after_the_wait(client, fake_clock):
    register(client)
    fail_logins(client, MAX_FAILURES_PER_USER)

    fake_clock.advance(WINDOW_SECONDS)

    assert login_attempt(client).status_code == 200


def test_successful_login_resets_the_failure_count(client):
    register(client)

    fail_logins(client, MAX_FAILURES_PER_USER - 1)
    assert login_attempt(client).status_code == 200
    fail_logins(client, MAX_FAILURES_PER_USER - 1)

    assert login_attempt(client).status_code == 200


def test_unknown_usernames_are_blocked_too(client):
    """Blocking does not reveal whether a username exists."""

    fail_logins(client, MAX_FAILURES_PER_USER, username="niemand")

    assert login_attempt(client, "niemand").status_code == 429


def test_failures_count_whatever_the_username_case(client):
    register(client)

    for _ in range(MAX_FAILURES_PER_USER):
        login_attempt(client, "ANNA", "falsch1234")

    assert login_attempt(client, "anna").status_code == 429


def test_blocking_one_username_leaves_others_alone(client):
    register(client, "anna")
    register(client, "ben_k")
    fail_logins(client, MAX_FAILURES_PER_USER, username="anna")

    assert login_attempt(client, "ben_k").status_code == 200


def test_one_address_cannot_try_unlimited_usernames(client):
    register(client)

    for number in range(MAX_FAILURES_PER_ADDRESS):
        fail_logins(client, 1, username=f"user{number}")

    assert login_attempt(client).status_code == 429


# ---------- change password ----------


def change_password(client, headers, current="geheim123", new="neuespasswort"):
    return client.post(
        "/api/auth/change-password",
        headers=headers,
        json={"current_password": current, "new_password": new},
    )


def test_change_password_switches_to_the_new_password(client):
    headers = login_headers(client)

    response = change_password(client, headers)

    assert response.status_code == 200
    assert response.json() == {"status": "ok"}
    assert login_attempt(client, password="neuespasswort").status_code == 200
    assert login_attempt(client, password="geheim123").status_code == 401


def test_change_password_keeps_the_session_working(client):
    headers = login_headers(client)

    change_password(client, headers)

    assert client.get("/api/auth/me", headers=headers).status_code == 200


def test_change_password_with_wrong_current_password(client):
    headers = login_headers(client)

    response = change_password(client, headers, current="falsch1234")

    assert response.status_code == 403
    assert login_attempt(client, password="geheim123").status_code == 200


def test_change_password_rejects_bad_new_passwords(client):
    headers = login_headers(client)

    assert change_password(client, headers, new="kurz").status_code == 422
    assert change_password(client, headers, new="geheim123").status_code == 422
    assert login_attempt(client, password="geheim123").status_code == 200


def test_change_password_rejects_missing_fields(client):
    headers = login_headers(client)

    response = client.post(
        "/api/auth/change-password",
        headers=headers,
        json={"current_password": "geheim123"},
    )

    assert response.status_code == 422


def test_change_password_only_changes_the_own_account(client):
    anna = login_headers(client, "anna")
    login_headers(client, "ben_k")

    change_password(client, anna)

    assert login_attempt(client, "ben_k", "geheim123").status_code == 200


def test_wrong_current_passwords_are_rate_limited(client):
    headers = login_headers(client)

    for _ in range(MAX_FAILURES_PER_USER):
        assert change_password(client, headers, current="falsch1234").status_code == 403

    assert change_password(client, headers).status_code == 429
    assert login_attempt(client).status_code == 429


# ---------- delete account ----------


def delete_account(client, headers, password="geheim123"):
    return client.post(
        "/api/auth/delete-account",
        headers=headers,
        json={"password": password},
    )


def test_delete_account_removes_the_profile(client):
    headers = login_headers(client)

    response = delete_account(client, headers)

    assert response.status_code == 200
    assert client.get("/api/auth/me", headers=headers).status_code == 401
    assert login_attempt(client).status_code == 401


def test_delete_account_with_wrong_password(client):
    headers = login_headers(client)

    response = delete_account(client, headers, password="falsch1234")

    assert response.status_code == 403
    assert client.get("/api/auth/me", headers=headers).status_code == 200


def test_delete_account_rejects_missing_password(client):
    headers = login_headers(client)

    response = client.post(
        "/api/auth/delete-account",
        headers=headers,
        json={},
    )

    assert response.status_code == 422


def test_delete_account_removes_progress_but_not_other_users(client, api_words):
    anna = login_headers(client, "anna")
    ben = login_headers(client, "ben_k")

    for headers in (anna, ben):
        answer(client, headers, api_words["Hund"], "der")
        client.post(
            "/api/practice/rounds",
            headers=headers,
            json={"mode": "regular", "total": 10, "correct": 9, "duration_ms": 48000},
        )

    delete_account(client, anna)

    assert client.get("/api/stats/summary", headers=anna).status_code == 401
    assert client.get("/api/stats/summary", headers=ben).json()["attempts"] == 1
    assert client.get("/api/stats/rounds", headers=ben).json()["rounds_played"] == 1


def test_wrong_passwords_on_delete_are_rate_limited(client):
    headers = login_headers(client)

    for _ in range(MAX_FAILURES_PER_USER):
        assert delete_account(client, headers, password="falsch1234").status_code == 403

    assert delete_account(client, headers).status_code == 429
    assert client.get("/api/auth/me", headers=headers).status_code == 200


# ---------- word list ----------


def get_word_list(client, headers):
    """Return the word list as a dict by German word."""

    response = client.get("/api/stats/words", headers=headers)

    assert response.status_code == 200

    return {word["german"]: word for word in response.json()}


def test_word_list_has_every_word_as_new_at_first(client, api_words):
    headers = login_headers(client)

    word_list = get_word_list(client, headers)

    assert len(word_list) == len(api_words)
    assert word_list["Hund"] == {
        "word_id": api_words["Hund"],
        "german": "Hund",
        "article": "der",
        "level": "A1",
        "status": "new",
        "attempts": 0,
        "correct": 0,
        "due_in_days": None,
    }
    assert {word["status"] for word in word_list.values()} == {"new"}


def test_word_list_shows_the_progress_of_the_user(client, api_words):
    headers = login_headers(client)

    answer(client, headers, api_words["Hund"], "die")
    answer(client, headers, api_words["Katze"], "die")

    word_list = get_word_list(client, headers)

    assert word_list["Hund"]["status"] == "weak"
    assert word_list["Hund"]["attempts"] == 1
    assert word_list["Hund"]["correct"] == 0
    assert word_list["Hund"]["due_in_days"] == 0
    assert word_list["Katze"]["status"] == "learning"
    assert word_list["Katze"]["correct"] == 1
    assert word_list["Katze"]["due_in_days"] == 1
    assert word_list["Haus"]["status"] == "new"


def test_word_list_is_separate_for_each_user(client, api_words):
    anna = login_headers(client, "anna")
    ben = login_headers(client, "ben_k")

    answer(client, anna, api_words["Hund"], "die")

    assert get_word_list(client, anna)["Hund"]["status"] == "weak"
    assert get_word_list(client, ben)["Hund"]["status"] == "new"
    assert get_word_list(client, ben)["Hund"]["attempts"] == 0


# ---------- word history ----------


def get_word_history(client, headers, word_id):
    return client.get(f"/api/stats/words/{word_id}/history", headers=headers)


def test_word_history_lists_the_answers_newest_first(client, api_words):
    headers = login_headers(client)

    answer(client, headers, api_words["Hund"], "die", response_ms=4000)
    answer(client, headers, api_words["Hund"], "der", response_ms=2000)

    response = get_word_history(client, headers, api_words["Hund"])

    assert response.status_code == 200

    history = response.json()

    assert history["german"] == "Hund"
    assert history["article"] == "der"
    assert history["level"] == "A1"
    assert history["status"] == "weak"
    assert history["attempts"] == 2
    assert history["correct"] == 1
    assert history["avg_response_ms"] == 3000
    assert history["box"] == 1
    assert history["max_box"] == 6
    assert history["due_in_days"] == 1
    assert history["due_at"].endswith("Z")
    assert [answer["chosen_article"] for answer in history["answers"]] == ["der", "die"]
    assert [answer["is_correct"] for answer in history["answers"]] == [True, False]
    assert history["answers"][0]["answered_at"].endswith("Z")


def test_word_history_of_a_word_never_answered(client, api_words):
    headers = login_headers(client)

    history = get_word_history(client, headers, api_words["Hund"]).json()

    assert history["status"] == "new"
    assert history["attempts"] == 0
    assert history["answers"] == []
    assert history["box"] is None
    assert history["due_at"] is None
    assert history["due_in_days"] is None
    assert history["avg_response_ms"] is None


def test_word_history_of_an_unknown_word(client, api_words):
    headers = login_headers(client)

    assert get_word_history(client, headers, 9999).status_code == 404


def test_word_history_is_separate_for_each_user(client, api_words):
    anna = login_headers(client, "anna")
    ben = login_headers(client, "ben_k")

    answer(client, anna, api_words["Hund"], "die")

    assert len(get_word_history(client, anna, api_words["Hund"]).json()["answers"]) == 1

    ben_history = get_word_history(client, ben, api_words["Hund"]).json()

    assert ben_history["answers"] == []
    assert ben_history["status"] == "new"


# ---------- mix-ups ----------


def get_mixups(client, headers):
    response = client.get("/api/stats/mixups", headers=headers)

    assert response.status_code == 200

    return response.json()


def test_mixups_are_empty_before_the_first_answer(client, api_words):
    headers = login_headers(client)

    assert get_mixups(client, headers) == {
        "total_answers": 0,
        "total_wrong": 0,
        "pairs": [],
    }


def test_mixups_show_which_article_was_picked_for_which(client, api_words):
    headers = login_headers(client)

    answer(client, headers, api_words["Katze"], "der")
    answer(client, headers, api_words["Katze"], "die")
    answer(client, headers, api_words["Lampe"], "der")
    answer(client, headers, api_words["Hund"], "der")

    mixups = get_mixups(client, headers)

    assert mixups["total_answers"] == 4
    assert mixups["total_wrong"] == 2
    assert mixups["pairs"] == [
        {
            "correct": "die",
            "chosen": "der",
            "count": 2,
            "attempts": 3,
            "rate": 66.7,
            "examples": ["Katze", "Lampe"],
        }
    ]


def test_correct_answers_are_not_mixups(client, api_words):
    headers = login_headers(client)

    answer(client, headers, api_words["Hund"], "der")
    answer(client, headers, api_words["Katze"], "die")

    assert get_mixups(client, headers)["pairs"] == []


def test_mixups_are_separate_for_each_user(client, api_words):
    anna = login_headers(client, "anna")
    ben = login_headers(client, "ben_k")

    answer(client, anna, api_words["Katze"], "der")

    assert get_mixups(client, anna)["total_wrong"] == 1
    assert get_mixups(client, ben) == {
        "total_answers": 0,
        "total_wrong": 0,
        "pairs": [],
    }


# ---------- review forecast ----------


def get_forecast(client, headers):
    response = client.get("/api/stats/forecast", headers=headers)

    assert response.status_code == 200

    return response.json()


def test_forecast_is_empty_before_the_first_answer(client, api_words):
    headers = login_headers(client)

    assert get_forecast(client, headers) == {
        "due_now": 0,
        "days": [0, 0, 0, 0, 0, 0, 0],
        "later": 0,
        "new_words": len(api_words),
    }


def test_forecast_follows_the_answers_of_the_user(client, api_words):
    headers = login_headers(client)

    answer(client, headers, api_words["Hund"], "die")
    answer(client, headers, api_words["Katze"], "die")

    forecast = get_forecast(client, headers)

    assert forecast["due_now"] == 1
    assert forecast["days"][0] == 1
    assert sum(forecast["days"]) == 1
    assert forecast["later"] == 0
    assert forecast["new_words"] == len(api_words) - 2


def test_forecast_is_separate_for_each_user(client, api_words):
    anna = login_headers(client, "anna")
    ben = login_headers(client, "ben_k")

    answer(client, anna, api_words["Hund"], "die")

    assert get_forecast(client, anna)["due_now"] == 1
    assert get_forecast(client, ben)["due_now"] == 0
    assert get_forecast(client, ben)["new_words"] == len(api_words)


# ---------- hint rules ----------


def get_rules(client, headers):
    """Return the ending rules as a dict by title."""

    response = client.get("/api/hints/rules", headers=headers)

    assert response.status_code == 200

    return {rule["title"]: rule for rule in response.json()}


def test_rules_list_the_endings_and_categories(client):
    headers = login_headers(client)

    rules = get_rules(client, headers)

    assert rules["-heit"]["kind"] == "ending"
    assert rules["-heit"]["article"] == "die"
    assert rules["-heit"]["strength"] == "always"
    assert rules["-heit"]["description"] == "Words ending in -heit are always die."
    assert rules["-heit"]["example"] == "die Gesundheit"
    assert rules["Months"]["kind"] == "category"
    assert rules["Months"]["article"] == "der"


def test_rules_show_the_vocabulary_words_that_follow_them(client, api_words):
    headers = login_headers(client)

    rules = get_rules(client, headers)

    assert rules["-heit"]["follows"] == [{"german": "Freiheit", "article": "die"}]
    assert rules["-chen"]["follows"] == [{"german": "Mädchen", "article": "das"}]
    assert [word["german"] for word in rules["-e"]["follows"]] == ["Katze", "Lampe"]
    assert rules["-e"]["exceptions"] == []
    assert rules["-ung"]["follows"] == []


def test_rules_never_list_words_without_a_rule(client, api_words):
    headers = login_headers(client)

    listed = {
        word["german"]
        for rule in get_rules(client, headers).values()
        for word in rule["follows"] + rule["exceptions"]
    }

    assert listed == {"Katze", "Lampe", "Freiheit", "Mädchen"}


def test_rules_are_the_same_for_every_user(client, api_words):
    anna = login_headers(client, "anna")
    ben = login_headers(client, "ben_k")

    assert get_rules(client, anna) == get_rules(client, ben)


# ---------- questions ----------


def test_questions_never_reveal_the_answer(client):
    headers = login_headers(client)

    questions = client.get("/api/practice/questions?count=5", headers=headers).json()

    assert len(questions) == 5
    assert len({question["word_id"] for question in questions}) == 5

    for question in questions:
        assert set(question) == {"word_id", "german", "level"}


def test_questions_respect_levels(client):
    headers = login_headers(client)

    questions = client.get("/api/practice/questions?levels=A2", headers=headers).json()

    assert {question["german"] for question in questions} == {"Lampe", "Buch"}


def test_questions_reject_invalid_level_and_mode(client):
    headers = login_headers(client)

    assert client.get("/api/practice/questions?levels=Z9", headers=headers).status_code == 422
    assert client.get("/api/practice/questions?mode=bogus", headers=headers).status_code == 422
    assert client.get("/api/practice/questions?count=0", headers=headers).status_code == 422


# ---------- answers ----------


def test_correct_answer_has_no_hint(client, api_words):
    headers = login_headers(client)

    response = answer(client, headers, api_words["Hund"], "der")

    assert response.status_code == 200
    assert response.json() == {
        "is_correct": True,
        "correct_article": "der",
        "german": "Hund",
        "hint": None,
        "award": {
            "points_earned": 10,
            "parts": {"first_answers": 10},
            "points_total": 10,
            "level": 1,
            "leveled_up": False,
            "achievements": [FIRST_STEPS],
            "cosmetics": [EMBLEM_FEATHER],
        },
    }


def test_wrong_answer_returns_correct_article_and_hint(client, api_words):
    headers = login_headers(client)

    body = answer(client, headers, api_words["Freiheit"], "der").json()

    assert body["is_correct"] is False
    assert body["correct_article"] == "die"
    assert "-heit" in body["hint"]["text"]
    assert body["hint"]["is_exception"] is False


def test_wrong_answer_without_a_rule_has_no_hint(client, api_words):
    headers = login_headers(client)

    body = answer(client, headers, api_words["Hund"], "die").json()

    assert body["is_correct"] is False
    assert body["hint"] is None


def test_answer_validation(client, api_words):
    headers = login_headers(client)

    assert answer(client, headers, api_words["Hund"], "den").status_code == 422
    assert answer(client, headers, 9999, "der").status_code == 404
    assert answer(client, headers, api_words["Hund"], "der", response_ms=-5).status_code == 422


# ---------- weak words, overview, schedule ----------


def test_weak_mode_returns_only_missed_words(client, api_words):
    headers = login_headers(client)

    assert client.get("/api/practice/questions?mode=weak", headers=headers).json() == []

    answer(client, headers, api_words["Katze"], "das")
    answer(client, headers, api_words["Hund"], "der")

    questions = client.get("/api/practice/questions?mode=weak", headers=headers).json()

    assert [question["german"] for question in questions] == ["Katze"]


def test_overview_follows_the_answers(client, api_words):
    headers = login_headers(client)

    before = client.get("/api/practice/overview", headers=headers).json()

    assert before == {"due": 0, "new": len(api_words), "weak": 0, "total": len(api_words)}

    answer(client, headers, api_words["Katze"], "das")

    after = client.get("/api/practice/overview", headers=headers).json()

    assert after["due"] == 1
    assert after["weak"] == 1
    assert after["new"] == len(api_words) - 1


# ---------- stats ----------


def test_summary_after_answers(client, api_words):
    headers = login_headers(client)

    answer(client, headers, api_words["Hund"], "der", 2000)
    answer(client, headers, api_words["Katze"], "das", 4000)
    answer(client, headers, api_words["Haus"], "das", MAX_COUNTED_RESPONSE_MS + 1)

    summary = client.get("/api/stats/summary", headers=headers).json()

    assert summary["attempts"] == 3
    assert summary["correct"] == 2
    assert summary["words_seen"] == 3
    assert summary["words_total"] == len(api_words)
    assert summary["avg_response_ms"] == 3000
    assert summary["by_article"]["die"]["correct"] == 0


def test_activity_and_weak_words(client, api_words):
    headers = login_headers(client)

    answer(client, headers, api_words["Katze"], "das", 3000)

    activity = client.get("/api/stats/activity?days=14", headers=headers).json()
    weak = client.get("/api/stats/weak-words?limit=5", headers=headers).json()

    assert len(activity) == 1
    assert activity[0]["attempts"] == 1
    assert [word["german"] for word in weak] == ["Katze"]
    assert weak[0]["article"] == "die"


def test_stats_are_separate_per_user(client, api_words):
    anna = login_headers(client, "anna")
    ben = login_headers(client, "ben_k")

    answer(client, anna, api_words["Katze"], "das")

    assert client.get("/api/stats/summary", headers=ben).json()["attempts"] == 0
    assert client.get("/api/stats/weak-words", headers=ben).json() == []


# ---------- cosmetics ----------

EMBLEM_FEATHER = {
    "id": "emblem_feather",
    "type": "emblem",
    "name": "Feather",
    "detail": None,
    "icon": "feather",
}

EMBLEM_SPARKLES = {
    "id": "emblem_sparkles",
    "type": "emblem",
    "name": "Sparkles",
    "detail": None,
    "icon": "sparkles",
}


def get_cosmetics(client, headers):
    response = client.get("/api/gamification/cosmetics", headers=headers)

    assert response.status_code == 200

    return response.json()


def choose_cosmetics(client, headers, changes):
    return client.put("/api/gamification/cosmetics", headers=headers, json=changes)


def test_cosmetics_of_a_new_user(client):
    headers = login_headers(client)

    data = get_cosmetics(client, headers)
    items = {item["id"]: item for item in data["items"]}

    assert data["equipped"] == {"title": None, "emblem": None, "banner": None}
    assert data["active"]["title"]["name"] == "Neuling"
    assert data["active"]["banner"]["id"] == "dawn"
    assert data["active"]["emblem"] is None
    assert items["neuling"]["unlocked"] is True
    assert items["emblem_crown"]["unlocked"] is False
    assert items["emblem_crown"]["hint"] == "Unlock the achievement \u201cWortmeister\u201d"
    assert items["lehrling"]["detail"] == "Apprentice"


def test_choosing_needs_a_token(client):
    assert client.put("/api/gamification/cosmetics", json={}).status_code == 401


def test_a_cosmetic_can_be_chosen_and_cleared(client, api_words):
    headers = login_headers(client)

    answer(client, headers, api_words["Hund"], "der")

    chosen = choose_cosmetics(client, headers, {"emblem": "emblem_feather"})

    assert chosen.status_code == 200
    assert chosen.json()["equipped"]["emblem"] == "emblem_feather"
    assert chosen.json()["active"]["emblem"]["icon"] == "feather"
    assert get_cosmetics(client, headers)["equipped"]["emblem"] == "emblem_feather"

    cleared = choose_cosmetics(client, headers, {"emblem": None})

    assert cleared.json()["equipped"]["emblem"] is None


def test_leaving_a_field_out_keeps_it(client, api_words):
    headers = login_headers(client)

    answer(client, headers, api_words["Hund"], "der")
    choose_cosmetics(client, headers, {"emblem": "emblem_feather"})

    data = choose_cosmetics(client, headers, {"title": "neuling"}).json()

    assert data["equipped"] == {"title": "neuling", "emblem": "emblem_feather", "banner": None}


def test_a_locked_cosmetic_is_refused(client):
    headers = login_headers(client)

    response = choose_cosmetics(client, headers, {"emblem": "emblem_crown"})

    assert response.status_code == 403
    assert get_cosmetics(client, headers)["equipped"]["emblem"] is None


def test_an_unknown_cosmetic_is_refused(client):
    headers = login_headers(client)

    assert choose_cosmetics(client, headers, {"emblem": "nope"}).status_code == 422
    assert choose_cosmetics(client, headers, {"title": "dawn"}).status_code == 422


def test_only_titles_emblems_and_banners_can_be_chosen(client):
    headers = login_headers(client)

    assert choose_cosmetics(client, headers, {"accent": "indigo"}).status_code == 422


def test_cosmetic_choices_are_separate_for_each_user(client, api_words):
    anna = login_headers(client, "anna")
    ben = login_headers(client, "ben_k")

    answer(client, anna, api_words["Hund"], "der")
    choose_cosmetics(client, anna, {"emblem": "emblem_feather"})

    assert get_cosmetics(client, ben)["equipped"]["emblem"] is None
    assert choose_cosmetics(client, ben, {"emblem": "emblem_feather"}).status_code == 403


# ---------- achievements ----------

FIRST_STEPS = {
    "id": "first_answer",
    "group": "answers",
    "tier": None,
    "name": "First steps",
    "description": "Answer your first word.",
}

FIRST_ROUND = {
    "id": "rounds_1",
    "group": "rounds",
    "tier": None,
    "name": "First round",
    "description": "Finish a round of 5 or more answers.",
}

PERFECT_ROUND = {
    "id": "perfect_1",
    "group": "rounds",
    "tier": None,
    "name": "Perfect round",
    "description": "Finish a round with every answer correct.",
}


def get_achievements(client, headers):
    response = client.get("/api/gamification/achievements", headers=headers)

    assert response.status_code == 200

    return response.json()


def test_achievements_of_a_new_user_are_all_locked(client):
    headers = login_headers(client)

    data = get_achievements(client, headers)

    assert data["unlocked"] == 0
    assert data["total"] == len(data["achievements"])
    assert [group["id"] for group in data["groups"]][:2] == ["answers", "mastery"]

    first = data["achievements"][0]

    assert first["id"] == "first_answer"
    assert first["unlocked"] is False
    assert first["unlocked_at"] is None
    assert first["target"] == 1


def test_the_first_answer_unlocks_an_achievement(client, api_words):
    headers = login_headers(client)

    award = answer(client, headers, api_words["Hund"], "der").json()["award"]
    data = get_achievements(client, headers)

    assert award["achievements"] == [FIRST_STEPS]
    assert data["unlocked"] == 1

    unlocked = [item for item in data["achievements"] if item["unlocked"]]

    assert [item["id"] for item in unlocked] == ["first_answer"]
    assert unlocked[0]["unlocked_at"].endswith("Z")


def test_an_unlock_is_announced_once(client, api_words):
    headers = login_headers(client)

    answer(client, headers, api_words["Hund"], "der")
    second = answer(client, headers, api_words["Katze"], "die").json()["award"]

    assert second["achievements"] == []


def test_achievements_are_separate_for_each_user(client, api_words):
    anna = login_headers(client, "anna")
    ben = login_headers(client, "ben_k")

    answer(client, anna, api_words["Hund"], "der")

    assert get_achievements(client, anna)["unlocked"] == 1
    assert get_achievements(client, ben)["unlocked"] == 0
    assert answer(client, ben, api_words["Hund"], "der").json()["award"]["achievements"] == [
        FIRST_STEPS
    ]


# ---------- points ----------


def test_answers_earn_points_by_the_rules(client, api_words):
    headers = login_headers(client)
    hund = api_words["Hund"]

    awards = [
        answer(client, headers, hund, article).json()["award"]
        for article in ("die", "der", "der", "der", "die")
    ]

    assert [award["points_earned"] for award in awards] == [3, 4, 1, 25, 0]
    assert awards[0]["parts"] == {"first_answers": 3}
    assert awards[1]["parts"] == {"reviews": 4}
    assert awards[2]["parts"] == {"extra_practice": 1}
    assert awards[3]["parts"] == {"mastery": 25}
    assert awards[4]["parts"] == {}
    assert [award["points_total"] for award in awards] == [3, 7, 8, 33, 33]


def test_a_wrong_answer_earns_nothing_after_the_first(client, api_words):
    headers = login_headers(client)

    answer(client, headers, api_words["Hund"], "die")
    second = answer(client, headers, api_words["Hund"], "das").json()

    assert second["award"]["points_earned"] == 0
    assert second["award"]["points_total"] == 3


def test_finishing_a_round_earns_a_bonus(client):
    headers = login_headers(client)

    response = client.post(
        "/api/practice/rounds",
        headers=headers,
        json={"mode": "regular", "total": 10, "correct": 10, "duration_ms": 48000},
    )

    assert response.status_code == 201
    assert response.json() == {
        "status": "saved",
        "award": {
            "points_earned": 10,
            "parts": {"rounds": 10},
            "points_total": 10,
            "level": 1,
            "leveled_up": False,
            "achievements": [FIRST_ROUND, PERFECT_ROUND],
            "cosmetics": [EMBLEM_SPARKLES],
        },
    }


def test_a_short_round_earns_no_bonus_through_the_api(client):
    headers = login_headers(client)

    response = client.post(
        "/api/practice/rounds",
        headers=headers,
        json={"mode": "regular", "total": 3, "correct": 3, "duration_ms": 9000},
    )

    assert response.json()["award"]["points_earned"] == 0


def test_summary_of_a_new_user(client):
    headers = login_headers(client)

    summary = client.get("/api/gamification/summary", headers=headers).json()

    assert summary["points"] == 0
    assert summary["level"] == 1
    assert summary["next_level_at"] == 100
    assert summary["points_to_next"] == 100
    assert summary["breakdown"]["first_answers"] == 0
    assert [rule["source"] for rule in summary["rules"]] == [
        "first_answers",
        "reviews",
        "extra_practice",
        "mastery",
        "rounds",
        "quests",
    ]


def test_summary_adds_up_answers_and_rounds(client, api_words):
    headers = login_headers(client)

    answer(client, headers, api_words["Hund"], "der")
    answer(client, headers, api_words["Katze"], "der")
    client.post(
        "/api/practice/rounds",
        headers=headers,
        json={"mode": "regular", "total": 5, "correct": 3, "duration_ms": 9000},
    )

    summary = client.get("/api/gamification/summary", headers=headers).json()

    assert summary["points"] == 10 + 3 + 5
    assert summary["breakdown"]["first_answers"] == 13
    assert summary["breakdown"]["rounds"] == 5


def test_summary_matches_the_award_total(client, api_words):
    headers = login_headers(client)

    award = answer(client, headers, api_words["Hund"], "der").json()["award"]
    summary = client.get("/api/gamification/summary", headers=headers).json()

    assert summary["points"] == award["points_total"]
    assert summary["level"] == award["level"]


def test_points_are_separate_for_each_user(client, api_words):
    anna = login_headers(client, "anna")
    ben = login_headers(client, "ben_k")

    answer(client, anna, api_words["Hund"], "der")

    assert client.get("/api/gamification/summary", headers=anna).json()["points"] == 10
    assert client.get("/api/gamification/summary", headers=ben).json()["points"] == 0
    assert answer(client, ben, api_words["Hund"], "der").json()["award"]["points_total"] == 10


# ---------- rounds ----------


def test_round_is_saved_and_appears_in_history(client):
    headers = login_headers(client)

    response = client.post(
        "/api/practice/rounds",
        headers=headers,
        json={"mode": "regular", "total": 10, "correct": 9, "duration_ms": 48000},
    )
    history = client.get("/api/stats/rounds", headers=headers).json()

    assert response.status_code == 201
    assert history["rounds_played"] == 1
    assert history["best"][0]["correct"] == 9
    assert history["recent"][0]["duration_ms"] == 48000


def test_invalid_rounds_are_rejected(client):
    headers = login_headers(client)

    for body in (
        {"mode": "regular", "total": 10, "correct": 11, "duration_ms": 1000},
        {"mode": "bogus", "total": 10, "correct": 5, "duration_ms": 1000},
        {"mode": "regular", "total": 0, "correct": 0, "duration_ms": 1000},
        {"mode": "regular", "total": 10, "correct": 5, "duration_ms": -1},
    ):
        response = client.post("/api/practice/rounds", headers=headers, json=body)

        assert response.status_code == 422, body


def test_api_uses_the_temporary_database(client, api_db_path):
    """Registering through the API writes to the temporary test database."""

    headers = login_headers(client)

    with Database(api_db_path) as database:
        count = database.fetch_one("SELECT COUNT(*) AS count FROM users")["count"]

    assert headers
    assert count == 1


def test_daily_endpoints(client):
    """The daily state can be read and changed, separately for each user."""

    anna = {"Authorization": f"Bearer {register(client).json()['token']}"}
    ben = {"Authorization": f"Bearer {register(client, 'ben').json()['token']}"}
    url = "/api/gamification/daily"

    assert client.put(url, json={"daily_goal": 30}, headers=anna).status_code == 200
    assert client.get(url, headers=anna).json()["daily_goal"] == 30
    assert client.get(url, headers=ben).json()["daily_goal"] == 10
    assert client.put(url, json={"daily_goal": 7}, headers=anna).status_code == 422
    assert client.get(url).status_code == 401
    assert client.put(url, json={}).status_code == 401