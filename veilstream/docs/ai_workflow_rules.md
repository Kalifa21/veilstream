# AI workflow rules

## Loop, one task at a time
1. Plan: name the task ID, list the files you will touch, state risks. Stop and wait for "go".
2. Build: only that task.
3. Check: give the exact commands and the expected output. Wait for the real output.
4. Log: update docs/progress_tracker.md.
5. Commit: give the git commands.

## Hard rules
- No extras, no unrequested refactors, no new dependencies without asking.
- Never invent an API. Look in node_modules type files or current official docs; otherwise write VERIFY and say so.
- Secrets only in .env. Never read, print or ask for them.
- Always wait for "go" on: database, login, payment or token movement, deploy, delete, or anything spending test funds.
- Do not change versions in package.json to silence an error.
- Same error twice: stop, show the full error and cause, list two hypotheses, propose one test.
- Never say something works unless its output was seen.

## If you are a chat (cannot edit files)
- Ask the user to paste the files you need. Never guess their contents.
- Output each changed file complete, as `=== FILE: path ===` then one code block. No "rest unchanged".
- At most 3 files per reply.

## Save quota
Do not re-read or reprint unchanged files. Keep explanations short.
