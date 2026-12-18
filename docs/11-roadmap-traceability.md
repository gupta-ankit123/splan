# 11 — Roadmap & requirement traceability

Live status of every PRD functional requirement. This is the contract between
the PRD and the code — update the **Status** column as work lands.

**Legend:** ✅ done & tested · 🟡 in progress · ⬜ planned (design done) ·
⏸ deferred to later phase · 🔭 future phase (out of MVP scope).

## Milestones (PRD §18)

| Milestone | Weeks | Outcome | Status |
| --------- | ----- | ------- | ------ |
| M0 Foundations | 1–2 | Repo, env, migrations, auth, paths CRUD | 🟡 |
| M1 Ingestion & analysis | 3–4 | YouTube + pasted text ingestion, topic extraction, live status | 🟡 |
| M2 Roadmap & schedule | 5–7 | Editable roadmap, scheduler + feasibility, regeneration | 🟡 |
| M3 Study experience | 8–9 | Today, study screen, notes, time tracking, progress | ⬜ |
| M4 Completeness & beta | 10–12 | Articles + PDFs, security hardening, observability, beta | ⬜ |
| Phase 2 | after beta | Merging, adaptive re-plan, quizzes, SR | 🔭 |

## P0 (MVP) functional requirements

| FR | Requirement | Status |
| -- | ----------- | ------ |
| 1.1 | Email/OIDC sign-up & sign-in | 🟡 (dev provider; OIDC ⏸ — [ADR-0005](./adr/0005-auth-devprovider.md)) |
| 1.2 | Store timezone; defines "today" | ⬜ |
| 2.1 | Create multiple paths w/ attributes | 🟡 |
| 2.2 | Weekly availability per weekday | 🟡 |
| 2.3 | Dashboard: paths + derived progress + next task | 🟡 |
| 2.4 | Pause / resume / archive | ⬜ |
| 3.1 | Add YouTube by URL/playlist | ⬜ |
| 3.2 | Add article/blog by URL | ⬜ |
| 3.3 | Upload PDF (≤ 25 MB) | ⬜ |
| 3.4 | Paste text / syllabus | 🟡 |
| 3.5 | Live ingestion status | 🟡 |
| 3.6 | Readable failure + paste fallback | ⬜ |
| 3.7 | Dedupe by URL + content | ⬜ |
| 3.8 | Reject unsafe URLs; size/rate limits (SSRF) | ⬜ ([doc 09](./09-security-privacy.md)) |
| 4.1 | Extract topics/subtopics/difficulty/prereqs/estimates/ranges | 🟡 |
| 4.2 | Validate AI output, retry once, fail visibly | 🟡 |
| 4.3 | Cache analysis by content hash | ⬜ |
| 4.4 | Roadmap as topic tree + source segments | 🟡 |
| 4.5 | Edit roadmap (rename/add/delete/reorder/reparent/known/skip) | ⬜ |
| 4.6 | Edit prerequisites; cycles rejected | ⬜ (`cycle.ts`) |
| 4.7 | Label AI topics; regenerate | ⬜ |
| 5.1 | Day-by-day schedule respecting prereqs/availability/session/start | 🟡 (`planner.ts`) |
| 5.2 | Split long segments into session-sized tasks | 🟡 |
| 5.3 | Feasibility report (overflow, extend/trim/add) | 🟡 |
| 5.4 | Regenerate without touching completed tasks/notes | ⬜ |
| 5.5 | Move a task to another date | ⬜ |
| 6.1 | Today view, overdue first, across paths | ⬜ |
| 6.2 | Study screen: YouTube range embed, PDF viewer, article panel | ⬜ |
| 6.3 | Notes per topic, autosave, anchor, survive re-plans | ⬜ |
| 6.4 | Time tracking via heartbeats | ⬜ |
| 6.5 | Complete/skip + difficulty rating | ⬜ |
| 6.6 | On return from article, ask if finished | ⬜ |
| 6.7 | Reopen a completed task | ⬜ |
| 7.1 | Per-path progress, streak, weekly minutes (derived) | ⬜ |

## P1 (Phase 2) — design only

| FR | Requirement | Status |
| -- | ----------- | ------ |
| 1.3 | Export all data; delete account | ⏸ |
| 2.5 | Split time across paths by weight | ⏸ |
| 3.9 | Mark main/supplementary/completed | ⏸ |
| 4.8 | Depth/level trim/expand roadmap | ⏸ |
| 4.9 | Merge topics, overlap, best source | ⏸ (pgvector reserved) |
| 4.10 | Gap detection + prompt to add resource | ⏸ |
| 5.6 | Adaptive re-plan when behind | ⏸ (planner hook present) |
| 5.7 | Correct estimates from pace | ⏸ (`paceFactor` param present) |
| 7.2 | History & pace charts | ⏸ |
| 8.1–8.4 | Quizzes, revisit tasks, flashcards/SR, diagnostic | 🔭 |

## P2 (Phase 3) — future

| FR | Requirement | Status |
| -- | ----------- | ------ |
| 9.1–9.6 | Browser extension, recommendations, export, reminders, sharing, mobile | 🔭 |

## How to update this doc

When you finish a requirement: flip its status to ✅, ensure a test from
[doc 08](./08-testing.md) covers it, and note the commit in git history. When you
start one, set 🟡. Keep this file honest — it is how anyone sees real progress.
