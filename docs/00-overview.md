# 00 — Overview

## What StudyPath is

StudyPath turns the scattered resources a person learns from into one organised,
adaptive study plan. The user adds YouTube videos, articles, PDFs, course
syllabi or pasted text, states a goal, a deadline and the time they have, and
receives an editable roadmap and a day-by-day schedule built from their own
materials. They study inside the app — embedded videos, notes and progress
tracking — and the plan re-balances when life gets in the way.

The first release is a **web app for self-directed learners**, built as a
modular monolith on free and open-source infrastructure, with the Claude API as
the only paid dependency.

## The problem

People start learning from whatever they find — a YouTube series, a few blog
posts, a half-finished course — and the result is unstructured:

- No clear order, so prerequisites are skipped or learned twice.
- Sources overlap (wasted time) and gaps go unnoticed.
- No sense of how much is left or whether the deadline is realistic.
- Progress scattered across tabs, playlists, bookmarks and notes; motivation
  fades and the effort is abandoned.

Existing tools each solve one slice (notes store, flashcards retain, course
platforms plan only their own course). **The gap is a cross-source roadmap that
adapts to the learner.**

## Vision, goals, non-goals

**Vision:** anyone who starts learning something from many sources can turn it
into a clear path and finish it.

**Goals**

| ID | Goal |
| -- | ---- |
| G1 | Sign-up to usable roadmap in **under three minutes** |
| G2 | Daily study is frictionless: open app, see today's tasks, start |
| G3 | Keep learners on track by re-planning when they fall behind |
| G4 | Keep the plan transparent and editable so users trust it |
| G5 | Run on free/OSS infra with low, predictable operating cost |

**Non-goals (first release):** hosting/reselling/copying third-party content;
replacing course platforms; social/community features; gamification beyond a
streak; native mobile apps; ingesting paywalled courses beyond a pasted
syllabus; certificates; real-time collaboration.

## Target users

- **Primary (working assumption):** self-directed learners — especially working
  professionals upskilling in technical topics, studying 3–10 h/week from free
  online resources.
- **Secondary:** exam students; hobby learners.
- **Representative user — Riya:** preparing for system-design interviews in eight
  weeks from 3 YouTube videos, 2 blog posts and a half-finished course. Wants a
  plan that fits evenings/weekends and tells her what to do today.

## Product principles

1. **Your sources, not ours.** The plan is built from what the user chose.
2. **The plan is a suggestion.** Everything the AI produces can be edited.
3. **Small daily steps beat perfect plans.** The daily view matters most.
4. **Explain the why.** Surface overlaps and gaps.
5. **Respect creators.** Embed and link to originals; never republish.
6. **Be honest about uncertainty.** Time estimates are labelled as estimates.

## Scope & phases

Priority key: **P0** = MVP, **P1** = Phase 2, **P2** = Phase 3.

| Phase | Theme | Headline capabilities |
| ----- | ----- | --------------------- |
| **1: MVP** | Prove the core loop | Multiple paths; add YouTube/article/PDF/pasted text; AI topic extraction; editable roadmap; schedule + feasibility report; Today view; study screen with notes & time tracking; progress & streak |
| **2: Smart planning** | Make the plan adapt | Multi-source merge (overlap/gap detection); adaptive re-planning; quizzes, flashcards, spaced repetition; diagnostic quiz; time split across paths |
| **3: Growth** | Reach & retention | Browser extension; resource recommendations; export (Markdown/Obsidian/Notion); reminders; analytics; mobile; roadmap sharing |

**MVP hypothesis:** an auto-generated, editable roadmap built from the user's own
resources keeps people learning.

## Core user journey

1. Sign in, choose **Start a new path**.
2. Name the path, add resources (links, files, pasted text), watch each one read.
3. Set goal, deadline, weekly availability, current level.
4. Review the generated roadmap (topics in order, assigned sources, overlap &
   gap notes). Edit freely.
5. Accept the schedule, or follow feasibility suggestions if it doesn't fit.
6. Each day, open **Today**, start a task, study with notes alongside, mark done
   and rate difficulty.
7. (Phase 2) When behind, accept a re-plan.
8. (Phase 2) Finish, export notes, keep reviewing via spaced repetition.

## Success metrics (initial hypotheses)

| Category | Metric | Target |
| -------- | ------ | ------ |
| North star | Study minutes completed / active user / week | Track, then set |
| Activation | New users receiving a roadmap in first session | 70% |
| Activation | Median sign-up → first roadmap | < 3 min |
| Engagement | Completed ÷ scheduled tasks | ≥ 60% |
| Retention | Users active in week 4 | 30% |
| Quality | Resources ingested successfully | ≥ 90% |
| Quality | AI outputs passing validation first try | ≥ 95% |
| Cost | LLM cost per analysed resource; cache hit rate | Set after beta |

## Open questions

These are unresolved in the PRD (§17) and affect the build. Tracked here; each
should become an ADR when answered.

1. Which segment first — professionals, exam students, or general self-learners?
2. Is web-only confirmed for v1?
3. Business model: free / freemium / paid, and free-tier limits?
4. Which embedding model for Phase-2 topic merging? (Claude has no embeddings.)
5. Privacy regime at launch (e.g. GDPR) and data-hosting location?
6. Team size and target launch date?
7. Final product name? ("StudyPath" is a working title.)

> **Engineering stance on the open questions:** none of them block the MVP core
> loop. We build P0 behind interfaces so answers (hosting region, auth provider,
> embedding model) can be slotted in without rework.
