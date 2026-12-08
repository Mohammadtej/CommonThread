# CommonThread

**CommonThread** is a daily crowd-consensus word game built as an interactive community post. Every day at **14:00 UTC**, a fresh prompt asks players to guess the single word or short phrase most other players will answer.

---

## How Gameplay Works

Each post represents one 24-hour round and adapts automatically as you play and as the round settles:

1. **Read & Guess (Live Round):** Enter a 1–3 word answer (max 25 characters) and click **Lock In Guess**. Before you submit, the Top 5 board remains locked and hidden so every guess is independent.
2. **Partial Reveal:** Immediately after locking in your guess, your score card flips open to show your normalized guess, live match percentage, provisional rank, and live score. The **#1 Leader** is revealed right away (along with your own row if you landed in #2–#5), while the remaining Top 5 spots stay frosted until the 24-hour round closes.
3. **Final Settlement (After 24 Hours):** Once the 24-hour window ends, the leaderboard freezes and unlocks all Top 5 answers, vote counts, percentages, and merged variants (for example, `COUCH · includes: sofa`).
4. **Late Entry:** Missed the 24-hour window? You can still submit one late guess against the frozen board to earn Top-5 bonus points without altering the finalized percentages.

### Scoring & Streaks

- **Base Crowd Score (Live Only):** `round(matchPercent × 10)` (e.g., `34.2%` = `342 pts`).
- **Top-5 Bonus:** `#1` = `+150 pts`, `#2–#3` = `+75 pts`, `#4–#5` = `+40 pts`.
- **Streaks:** Playing live rounds on consecutive UTC days builds your daily streak.

### Offline Word Clustering

All answer grouping runs deterministically on the server without external API calls or LLMs:

1. Normalizes spacing, punctuation, leading articles (`a`, `an`, `the`), and common plurals.
2. Merges clear synonyms using an offline synonym dictionary (e.g., `sofa` merges with `couch`, while distinct concepts like `fox` and `cat` never merge).
3. Applies a 1-character typo tolerance for words of 5+ letters (e.g., `cofee` → `coffee`).

---

## Moderator Setup & Tools

Moderators have two built-in submenu actions on the subreddit:

- **Create Demo CommonThread Post:** Immediately creates a live interactive post pre-seeded with realistic votes across multiple clusters for testing or showcasing.
- **Queue Community Prompt:** Opens a moderator form to add vetted community prompts (with category selection) into the upcoming daily rotation. Queued prompts are posted first at the 14:00 UTC daily schedule before rotating through built-in prompts.

---

## Privacy, Safety & Moderation Safeguards

- **Opt-In Comment Sharing:** Player guesses are never posted publicly by default. Clicking **Post Spoiler Receipt** explicitly posts a spoiler-tagged reply (`>!guess!<`) strictly inside the pinned Spoiler Receipts thread.
- **Automated Filtering & Reporting:** Submissions pass through an embedded profanity and slur filter before entering any leaderboard. Players can also flag any revealed board entry via the in-app **Report** button for moderator review.
- **Data Retention & Deletion Compliance:** Per-user guess records, reports, and stats expire automatically after 30 days in Redis. Post and comment deletion triggers clean up associated round mappings and receipt references.
- **Self-Contained Execution:** Zero external network calls; all clustering, scoring, and scheduling run inside the platform runtime.
