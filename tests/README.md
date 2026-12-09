# WortWerk tests

## Run

From the project root, with your virtual environment active:

```python
pip install -r requirements.txt
pytest
```

Useful variants:

```python
pytest tests/test_progress.py      # one file
pytest -k weak                     # tests whose name contains "weak"
pytest -x                          # stop at the first failure
```

Tests use temporary databases, so your real `data/german.db` is never touched.

## Layout

| File | Covers |
| --- | --- |
| `test_users.py` | profiles, passwords, login checks |
| `test_security.py` | session tokens |
| `test_progress.py` | answers, mastery, stats, weak words |
| `test_rounds.py` | round history and best rounds |
| `test_srs.py` | spaced-repetition schedule |
| `test_selection.py` | which words a round contains |
| `test_hints.py` | article hint rules |
| `test_api.py` | the HTTP API end to end |

`conftest.py` holds the shared fixtures (`db`, `users`, `progress`, `words`,
`user_id`, `client`, ...). `helpers.py` holds the sample vocabulary and helpers
to insert answers at a chosen time, to simulate days of practice.

## Adding a test with a new feature

1. Put repository or logic tests in the matching `test_*.py` file (or a new one).
2. Add an API test to `test_api.py` for every new endpoint: the normal case,
   invalid input, and a request without a token.
3. Use `add_attempt(...)` with `timestamp_ago(...)` to simulate past practice.
4. Run `pytest` before committing.