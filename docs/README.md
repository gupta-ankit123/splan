# StudyPath — Project Bible

This is the canonical documentation for StudyPath. It is the single source of
truth for **what** we are building, **how** it is designed, and **why** each
decision was made. When code and docs disagree, that is a bug: fix one of them.

> The original product brief is [`StudyPath PRD.docx`](../StudyPath%20PRD.docx)
> at the repo root. These docs refine and operationalise it. Where the MVP
> deliberately deviates from the PRD (e.g. auth, storage), the deviation is
> recorded as an [ADR](./adr/) and flagged in [traceability](./11-roadmap-traceability.md).

## How to read these docs

| # | Document | Read it when you want to… |
| - | -------- | ------------------------- |
| 00 | [Overview](./00-overview.md) | Understand the product, users, scope and phases |
| 01 | [Architecture](./01-architecture.md) | See the big picture: processes, modules, data flow |
| 02 | [Data model](./02-data-model.md) | Know the entities and how they relate |
| 03 | [API](./03-api.md) | Call or build an endpoint |
| 04 | [Domain modules](./04-domain-modules.md) | Work inside a module or cross a boundary |
| 05 | [AI pipeline](./05-ai-pipeline.md) | Touch ingestion, extraction, prompts or caching |
| 06 | [Scheduler](./06-scheduler.md) | Change how plans are generated |
| 07 | [Dev setup](./07-dev-setup.md) | Run the stack on your machine |
| 08 | [Testing strategy](./08-testing.md) | Write or run tests |
| 09 | [Security & privacy](./09-security-privacy.md) | Handle user data, URLs, uploads, secrets |
| 10 | [Observability](./10-observability.md) | Add metrics, logs, traces or alerts |
| 11 | [Roadmap & traceability](./11-roadmap-traceability.md) | Check a requirement's status |
| 12 | [Glossary](./12-glossary.md) | Look up a term |

**Decision records:** [`adr/`](./adr/) — one file per significant choice.

## Conventions used throughout

- **Requirement IDs** (`FR-3.1`, `NFR`, `G1`) refer to the PRD. They are traced
  in [doc 11](./11-roadmap-traceability.md).
- **Priorities:** `P0` = MVP, `P1` = Phase 2, `P2` = Phase 3.
- **Module boundaries** are hard: modules talk through published interfaces and
  events, never by reaching into each other's tables. See [doc 04](./04-domain-modules.md).
- **Derived data is never stored** (progress, streaks, minutes). It is computed
  from tasks and tracked time. See [doc 02](./02-data-model.md#derived-data).

## Document status

| Doc | State |
| --- | ----- |
| 00–12 | Drafted for MVP; updated as code lands |
| ADRs | 0001–0008 accepted |

_Last substantive update: see git history for this directory._
