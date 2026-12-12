from src.progress.mixups import MAX_EXAMPLES, build_mixups


def attempt(german: str, article: str, chosen: str) -> dict:
    return {
        "german": german,
        "article": article,
        "chosen_article": chosen,
        "is_correct": int(article == chosen),
    }


def test_no_answers_give_no_mixups():
    assert build_mixups([]) == {
        "total_answers": 0,
        "total_wrong": 0,
        "pairs": [],
    }


def test_correct_answers_are_not_mixups():
    mixups = build_mixups([attempt("Hund", "der", "der"), attempt("Katze", "die", "die")])

    assert mixups["total_answers"] == 2
    assert mixups["total_wrong"] == 0
    assert mixups["pairs"] == []


def test_a_wrong_answer_is_counted_for_the_correct_and_chosen_article():
    mixups = build_mixups([attempt("Katze", "die", "der")])

    assert mixups["pairs"] == [
        {
            "correct": "die",
            "chosen": "der",
            "count": 1,
            "attempts": 1,
            "rate": 100.0,
            "examples": ["Katze"],
        }
    ]


def test_the_rate_counts_every_answer_to_words_of_that_article():
    mixups = build_mixups(
        [
            attempt("Katze", "die", "der"),
            attempt("Katze", "die", "die"),
            attempt("Lampe", "die", "die"),
            attempt("Zeit", "die", "die"),
            attempt("Hund", "der", "der"),
        ]
    )

    pair = mixups["pairs"][0]

    assert pair["attempts"] == 4
    assert pair["rate"] == 25.0
    assert mixups["total_answers"] == 5
    assert mixups["total_wrong"] == 1


def test_the_rate_is_rounded_to_one_decimal():
    mixups = build_mixups(
        [
            attempt("Katze", "die", "der"),
            attempt("Lampe", "die", "die"),
            attempt("Zeit", "die", "die"),
        ]
    )

    assert mixups["pairs"][0]["rate"] == 33.3


def test_both_directions_are_separate_mixups():
    mixups = build_mixups(
        [
            attempt("Katze", "die", "der"),
            attempt("Hund", "der", "die"),
        ]
    )

    keys = {(pair["correct"], pair["chosen"]) for pair in mixups["pairs"]}

    assert keys == {("die", "der"), ("der", "die")}


def test_the_most_frequent_mixups_come_first():
    mixups = build_mixups(
        [
            attempt("Haus", "das", "der"),
            attempt("Katze", "die", "der"),
            attempt("Katze", "die", "der"),
            attempt("Lampe", "die", "das"),
            attempt("Lampe", "die", "das"),
            attempt("Lampe", "die", "das"),
        ]
    )

    assert [(pair["correct"], pair["chosen"]) for pair in mixups["pairs"]] == [
        ("die", "das"),
        ("die", "der"),
        ("das", "der"),
    ]


def test_equal_counts_are_ordered_by_rate():
    mixups = build_mixups(
        [
            attempt("Haus", "das", "der"),
            attempt("Buch", "das", "das"),
            attempt("Katze", "die", "der"),
        ]
    )

    assert [pair["correct"] for pair in mixups["pairs"]] == ["die", "das"]


def test_examples_are_the_most_confused_words_first():
    mixups = build_mixups(
        [
            attempt("Lampe", "die", "der"),
            attempt("Katze", "die", "der"),
            attempt("Katze", "die", "der"),
            attempt("Zeit", "die", "der"),
        ]
    )

    assert mixups["pairs"][0]["examples"] == ["Katze", "Lampe", "Zeit"]


def test_examples_are_limited():
    words = ["Katze", "Lampe", "Zeit", "Tür", "Uhr"]
    mixups = build_mixups([attempt(word, "die", "der") for word in words])

    assert len(mixups["pairs"][0]["examples"]) == MAX_EXAMPLES
    assert mixups["pairs"][0]["count"] == 5


def test_example_limit_can_be_changed():
    mixups = build_mixups(
        [attempt("Katze", "die", "der"), attempt("Lampe", "die", "der")],
        example_limit=1,
    )

    assert mixups["pairs"][0]["examples"] == ["Katze"]


def test_repository_has_no_mixups_for_a_new_user(progress, user_id):
    assert progress.get_mixups(user_id) == {
        "total_answers": 0,
        "total_wrong": 0,
        "pairs": [],
    }


def test_repository_counts_the_chosen_article(progress, words, user_id):
    progress.record_attempt(user_id, words["Katze"], "der")
    progress.record_attempt(user_id, words["Lampe"], "das")
    progress.record_attempt(user_id, words["Lampe"], "die")
    progress.record_attempt(user_id, words["Hund"], "der")

    mixups = progress.get_mixups(user_id)

    assert mixups["total_answers"] == 4
    assert mixups["total_wrong"] == 2

    pairs = {(pair["correct"], pair["chosen"]): pair for pair in mixups["pairs"]}

    assert pairs[("die", "der")]["examples"] == ["Katze"]
    assert pairs[("die", "das")]["examples"] == ["Lampe"]
    assert pairs[("die", "das")]["attempts"] == 3
    assert ("der", "der") not in pairs


def test_repository_mixups_are_separate_for_each_user(
    progress,
    words,
    user_id,
    other_user_id,
):
    progress.record_attempt(user_id, words["Katze"], "der")

    assert progress.get_mixups(other_user_id)["total_answers"] == 0
    assert progress.get_mixups(other_user_id)["pairs"] == []