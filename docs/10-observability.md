# 10 — Observability

Target state (PRD §12): OpenTelemetry for traces, Prometheus + Grafana for
metrics, Loki for logs, Tempo for traces storage, GlitchTip for errors; alerts
on job failures, queue depth and error rates. Introduced **in phases** so the
MVP stays light (PRD risk: "self-hosting burden grows").

## Phase plan

| Phase | Added |
| ----- | ----- |
| MVP | Structured JSON logs (pino) with request/job/user/trace ids; health endpoints; basic in-app counters |
| Beta | OpenTelemetry SDK → traces + metrics; Prometheus scrape; Grafana dashboards; GlitchTip error capture |
| Later | Loki/Tempo for log/trace storage; alerting rules |

## Logging (MVP, now)

- `pino` structured logs; one logger per process, child loggers per request/job
  carry `{ requestId, userId, jobId }`.
- **Never log source content, note bodies, PII or secrets.** Log IDs and enums.
- Log every ingestion state transition and every AI run outcome (with
  `analysis_runs.id`), so a failed roadmap is diagnosable without the content.

## Metrics we will care about

| Metric | Why |
| ------ | --- |
| `ingest_duration_seconds` (by kind, outcome) | 2-min roadmap SLA |
| `ai_validation_pass_total` / `_fail_total` | ≥ 95% first-pass target |
| `ai_cost_estimate` (by model) + cache hit ratio | Cost per resource |
| `queue_depth`, `job_retries_total`, `job_failed_total` | Reliability / alerts |
| `today_api_duration_seconds` p95 | < 300 ms NFR |
| `page_load` p75 | < 2 s NFR |

## Alerts (beta+)

Job failure rate, queue depth sustained high, AI validation failure spike,
error-rate spike, Today API p95 breach.

## Audit log (governance, PRD §12)

An append-only `platform.audit_log` (planned) records security-relevant and
AI-governance events (sign-in, export, delete, prompt-version change). Distinct
from analytics; never purged on the content retention schedule.

## Health

- `GET /api/health` (web) and a worker heartbeat — liveness + datastore
  reachability, for the gateway and uptime checks (99% availability target).
