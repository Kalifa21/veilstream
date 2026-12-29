# Prompts to paste (not part of the app)

## Kickoff
Read GEMINI.md and every file it lists, plus reference/. Then:
1. Summarise the project in 8 lines or fewer.
2. List gaps, contradictions and VERIFY items you can see.
3. Plan task P0-1 only.
Do not write or run anything until I say "go". One task per "go". Never rewrite reference/ code from memory.

## Continue (new session)
Read GEMINI.md, then docs/progress_tracker.md, then docs/encryption.md. Run `git log --oneline -10` (or ask me to paste it).
Tell me the last finished task with its proof, and the next task. Plan it and wait for "go".

## When something fails
Task <ID> failed. Here is the full output including "cause": <paste>.
Follow the debug order in docs/encryption.md. Give two hypotheses and one test. Change nothing until I say "go".

## Chat-only Gemini (backup if quota runs out)
Attach all .md files and reference/, then add to the kickoff:
"You cannot edit files. Follow the chat rules in docs/ai_workflow_rules.md."
