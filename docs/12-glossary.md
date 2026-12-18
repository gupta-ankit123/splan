# 12 — Glossary

| Term | Meaning |
| ---- | ------- |
| **Path** | A learning journey for one topic, with its own goal, schedule and progress. |
| **Resource** | Anything the user learns from: a video, article, PDF or pasted text. |
| **Topic** | A unit of knowledge in the roadmap, linked to the resource segments that teach it. |
| **Roadmap** | The ordered topic tree for a path. |
| **Task** | One scheduled study session on a topic (a session-sized slice). |
| **Source segment / range** | The portion of a resource (timestamp range for video; page/char range for text) that teaches a topic. |
| **Feasibility report** | The explanation shown when the plan cannot fit before the deadline, with options: extend, trim, add time. |
| **Overlap** | Two sources covering the same topic. |
| **Gap** | A needed topic (prerequisite or goal) that no source covers. |
| **Ingestion** | Fetching + extracting + analysing a resource into chunks and an outline. |
| **Outline** | The validated AI output for one resource: topics, prereqs, estimates, ranges. |
| **Chunk** | An extracted text segment used only as analysis input, with its source range. |
| **Plan run** | One schedule generation, recording feasibility and overflow. |
| **Heartbeat** | A periodic ping from the study screen that accrues tracked time. |
| **Streak** | Consecutive days (user timezone) with study activity. |
| **Module** | A domain slice of `core` owning its tables and exposing a public interface. |
| **BFF** | Backend-for-Frontend: the thin route-handler layer in `apps/web`. |
| **Outbox** | A table that stores domain events in the same transaction as the state change, relayed to the queue (no lost events). |
| **Content hash** | SHA-256 of normalised extracted text; dedupe + analysis cache key. |
| **Prompt version** | The identifier of the prompt that produced an AI output, recorded for traceability. |
| **P0 / P1 / P2** | MVP / Phase 2 / Phase 3 priority. |
| **FR / NFR / G** | Functional requirement / non-functional requirement / goal (PRD IDs). |
