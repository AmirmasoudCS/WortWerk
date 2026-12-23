import pytest

from tests.test_api import register


def headers(response) -> dict:
    """Return the login header of a register response."""

    return {"Authorization": f"Bearer {response.json()['token']}"}


def test_registering_returns_a_recovery_code_once(client):
    """The code comes with the new profile and is not shown again."""

    response = register(client)
    auth = headers(response)

    assert len(response.json()["recovery_code"]) == 19
    assert client.get("/api/auth/recovery-code", headers=auth).json() == {"has_code": True}
    assert "recovery_code" not in client.get("/api/auth/me", headers=auth).json()


def test_the_full_reset_flow(client):
    """A forgotten password is replaced with the recovery code."""

    code = register(client).json()["recovery_code"]
    reset = client.post(
        "/api/auth/reset-with-code",
        json={"username": "anna", "recovery_code": code, "new_password": "neues-passwort"},
    )

    assert reset.status_code == 200
    assert reset.json()["recovery_code"] != code
    assert client.post("/api/auth/login", json={"username": "anna", "password": "geheim123"}).status_code == 401
    assert client.post("/api/auth/login", json={"username": "anna", "password": "neues-passwort"}).status_code == 200
    assert client.post(
        "/api/auth/reset-with-code",
        json={"username": "anna", "recovery_code": code, "new_password": "noch-ein-passwort"},
    ).status_code == 403


def test_wrong_codes_are_refused_and_limited(client):
    """Guessing is stopped after five failures, even with the right code."""

    code = register(client).json()["recovery_code"]
    body = {"username": "anna", "recovery_code": "AAAA-AAAA-AAAA-AAAA", "new_password": "neues-passwort"}

    assert [client.post("/api/auth/reset-with-code", json=body).status_code for _ in range(5)] == [403] * 5
    assert client.post("/api/auth/reset-with-code", json=body).status_code == 429
    assert client.post("/api/auth/reset-with-code", json={**body, "recovery_code": code}).status_code == 429


def test_a_weak_new_password_is_refused(client):
    """The password rules apply and the code stays usable."""

    code = register(client).json()["recovery_code"]
    body = {"username": "anna", "recovery_code": code, "new_password": "x"}

    assert client.post("/api/auth/reset-with-code", json=body).status_code == 422
    assert client.post("/api/auth/reset-with-code", json={**body, "new_password": "gutes-passwort"}).status_code == 200


def test_a_new_code_needs_the_password(client):
    """The password is checked, and the old code stops working afterwards."""

    first = register(client)
    auth = headers(first)

    assert client.post("/api/auth/recovery-code", json={"password": "wrong-one"}, headers=auth).status_code == 403
    assert client.post("/api/auth/recovery-code", json={"password": "geheim123"}).status_code == 401

    new = client.post("/api/auth/recovery-code", json={"password": "geheim123"}, headers=auth).json()["recovery_code"]
    body = {"username": "anna", "new_password": "neues-passwort"}

    assert client.post("/api/auth/reset-with-code", json={**body, "recovery_code": first.json()["recovery_code"]}).status_code == 403
    assert client.post("/api/auth/reset-with-code", json={**body, "recovery_code": new}).status_code == 200
    assert client.get("/api/auth/recovery-code").status_code == 401


def test_users_are_kept_apart(client):
    """A code only works for its own username."""

    code = register(client).json()["recovery_code"]
    register(client, username="ben")
    response = client.post(
        "/api/auth/reset-with-code",
        json={"username": "ben", "recovery_code": code, "new_password": "neues-passwort"},
    )

    assert response.status_code == 403