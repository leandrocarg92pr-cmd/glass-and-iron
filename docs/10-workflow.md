# Chapter 10: Working with Claude (sessions, Claude Code, economy)

Read at the start of every session, together with `HANDOFF.md` in the repository.

## Which tool does what
- **Chat session (this project):** physics and design decisions, specs, analysing the user's designs, reviewing results, publishing the artifact, project docs.
- **Claude Code (on the user's PC):** well-specified implementation, refactors, long test runs, bulk data work.
- Small fixes (a few lines) stay where they were asked: a handoff costs more than it saves.
- Chat and Claude Code share one usage limit on Pro / Max plans. The saving comes from smaller contexts, tight specs and commands the user runs himself, not from changing tool.

## Task briefs for Claude Code
For medium or large work, the chat session writes `tasks/NNN-name.md` (goal, files, acceptance numbers, what not to touch, how to test), pushes it, and gives one line to paste:
`Pull main, read CLAUDE.md and tasks/NNN-name.md, do it, write tasks/NNN-result.md (under 20 lines), commit and push.`
Back in chat: "check task NNN". Read the result file and the diff, not the whole repository.

## Session length
Suggest a new session, at once and without being asked, when any of these happens:
- the conversation has been summarised / compacted;
- a feature has shipped and the next request is a different topic;
- two or more features have shipped in this session.
Before suggesting it: update `HANDOFF.md`, push, and give this paste-ready opener:
`Glass & Iron. Read HANDOFF.md, CLAUDE.md and project doc claude/10-workflow.md. Task: <one line>.`
Then do what the user decides; do not insist.

Old, long session: the user pastes
`Read claude/10-workflow.md, write HANDOFF.md, push it, and give me the opener for a new session.`

## Economy
- Agree on acceptance criteria before coding anything that searches or tunes.
- Read the part of a file that is needed (grep, line ranges); never print whole docs or UI dumps.
- Screenshot only what changed, one or two images.
- Batch several changes into one full test run and one publish. While developing, run only the affected checks.
- Wait for long runs with the fewest possible wake-ups; no running commentary.
- Copy back to the PC only when the user wants it, or at the end of a session.
- Replies short: result, what to check, one next step.
