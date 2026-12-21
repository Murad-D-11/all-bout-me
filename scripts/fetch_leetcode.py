"""Save public LeetCode stats to data/leetcode.json.

Usage: LEETCODE_USERNAME=<name> python scripts/fetch_leetcode.py
Uses LeetCode's unofficial GraphQL API. On any failure the old file is kept.
"""
import datetime
import json
import os
import pathlib
import sys
import urllib.request

QUERY = """
query stats($username: String!) {
  allQuestionsCount { difficulty count }
  matchedUser(username: $username) {
    userCalendar { streak totalActiveDays submissionCalendar }
    profile { ranking }
    submitStats {
      acSubmissionNum { difficulty count submissions }
      totalSubmissionNum { difficulty submissions }
    }
    languageProblemCount { languageName problemsSolved }
    tagProblemCounts {
      advanced { tagName problemsSolved }
      intermediate { tagName problemsSolved }
      fundamental { tagName problemsSolved }
    }
  }
  userContestRanking(username: $username) { rating }
}
"""


def fetch(username):
    request = urllib.request.Request(
        "https://leetcode.com/graphql",
        data=json.dumps({"query": QUERY, "variables": {"username": username}}).encode(),
        headers={
            "Content-Type": "application/json",
            "Referer": "https://leetcode.com/",
            "User-Agent": "stats-fetcher",
        },
    )
    with urllib.request.urlopen(request, timeout=30) as response:
        return json.load(response)


def shape(data):
    user = data["matchedUser"]
    accepted = {row["difficulty"]: row for row in user["submitStats"]["acSubmissionNum"]}
    total = {row["difficulty"]: row for row in user["submitStats"]["totalSubmissionNum"]}
    submissions = total["All"]["submissions"]

    questions = {row["difficulty"]: row["count"] for row in data["allQuestionsCount"]}
    calendar = user["userCalendar"]

    def top(rows, key, limit):
        rows = sorted(rows, key=lambda row: row["problemsSolved"], reverse=True)
        return [{"name": row[key], "solved": row["problemsSolved"]} for row in rows[:limit] if row["problemsSolved"]]

    contest = data.get("userContestRanking")
    return {
        "solved": {name.lower(): accepted[name]["count"] for name in ("All", "Easy", "Medium", "Hard")},
        "total": {name.lower(): questions[name] for name in ("All", "Easy", "Medium", "Hard")},
        "acceptance": round(100 * accepted["All"]["submissions"] / submissions, 1) if submissions else None,
        "ranking": user["profile"]["ranking"],
        "contestRating": round(contest["rating"]) if contest else None,
        "languages": top(user["languageProblemCount"], "languageName", 5),
        "skills": {level: top(rows, "tagName", 5) for level, rows in user["tagProblemCounts"].items()},
        "activeDays": calendar["totalActiveDays"],
        "streak": calendar["streak"],
        # LeetCode sends this as a JSON string of {unix day: submissions} for the past year
        "calendar": json.loads(calendar["submissionCalendar"]),
    }


def main():
    username = os.environ.get("LEETCODE_USERNAME", "").strip()
    if not username:
        print("LEETCODE_USERNAME is empty; nothing to do.")
        return

    reply = fetch(username)
    if reply.get("errors") or not reply["data"]["matchedUser"]:
        sys.exit("LeetCode error: " + json.dumps(reply.get("errors")))
    stats = shape(reply["data"])

    path = pathlib.Path(__file__).resolve().parent.parent / "data" / "leetcode.json"
    if path.exists():
        old = json.loads(path.read_text(encoding="utf-8"))
        old.pop("updated", None)
        if old == stats:
            print("No change.")
            return

    stats["updated"] = datetime.date.today().isoformat()
    path.parent.mkdir(exist_ok=True)
    path.write_text(json.dumps(stats, indent=2) + "\n", encoding="utf-8")
    print("Saved", path)


if __name__ == "__main__":
    main()
