from collections import Counter

MAX_EXAMPLES = 3


def build_mixups(rows, example_limit: int = MAX_EXAMPLES) -> dict:
    """Count which wrong article was chosen for which correct article.

    Each row is one answer with the word's German text, its correct
    article, the chosen article and whether it was correct. A mix-up is
    a pair of the correct article and the wrong one that was chosen.
    The rate is the share of all answers to words with that correct
    article, so it also counts the answers that were right. The most
    frequent mix-ups come first, with the words that were mixed up the
    most as examples.
    """

    answers = Counter()
    pair_counts = Counter()
    pair_words: dict[tuple[str, str], Counter] = {}

    total_answers = 0

    for row in rows:
        total_answers += 1
        answers[row["article"]] += 1

        if row["is_correct"]:
            continue

        pair = (row["article"], row["chosen_article"])

        pair_counts[pair] += 1
        pair_words.setdefault(pair, Counter())[row["german"]] += 1

    pairs = []

    for (correct, chosen), count in pair_counts.items():
        words = sorted(
            pair_words[(correct, chosen)].items(),
            key=lambda item: (-item[1], item[0].casefold()),
        )

        pairs.append(
            {
                "correct": correct,
                "chosen": chosen,
                "count": count,
                "attempts": answers[correct],
                "rate": round(count / answers[correct] * 100, 1),
                "examples": [german for german, _ in words[:example_limit]],
            }
        )

    pairs.sort(
        key=lambda pair: (
            -pair["count"],
            -pair["rate"],
            pair["correct"],
            pair["chosen"],
        )
    )

    return {
        "total_answers": total_answers,
        "total_wrong": sum(pair_counts.values()),
        "pairs": pairs,
    }