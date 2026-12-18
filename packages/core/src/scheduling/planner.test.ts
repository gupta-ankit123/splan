import { describe, expect, it } from 'vitest';
import type { Weekday } from '@studypath/contracts';
import { plan, type PlannerInput, type PlannerTopic } from './planner.js';
import { startOfWeek } from '../shared/dates.js';

const MON_2026_01_05 = '2026-01-05'; // a Monday (UTC)

function mondayToFriday(minutes: number): Record<Weekday, number> {
  return { 0: 0, 1: minutes, 2: minutes, 3: minutes, 4: minutes, 5: minutes, 6: 0 };
}

function topics(count: number, minutesEach: number): PlannerTopic[] {
  return Array.from({ length: count }, (_, i) => ({
    id: `topic-${i + 1}`,
    title: `Topic ${i + 1}`,
    estimateMinutes: minutesEach,
    orderKey: String(i).padStart(3, '0'),
  }));
}

describe('planner — acceptance criteria (PRD §8.10)', () => {
  it('5h/week availability + 20h of tasks spans at least four weeks', () => {
    const input: PlannerInput = {
      startDate: MON_2026_01_05,
      availability: mondayToFriday(60), // 5 × 60 = 300 min/week = 5h
      sessionMinutes: 60,
      topics: topics(20, 60), // 20 × 60 = 1200 min = 20h
      prerequisites: [],
    };
    const result = plan(input);

    expect(result.tasks).toHaveLength(20);
    expect(result.feasible).toBe(true); // no deadline
    // Spans at least four distinct calendar weeks (PRD §8.10).
    const weeks = new Set(result.tasks.map((t) => startOfWeek(t.scheduledDate)));
    expect(weeks.size).toBeGreaterThanOrEqual(4);
    // No tasks on weekends (0 availability).
    for (const t of result.tasks) {
      const wd = new Date(`${t.scheduledDate}T12:00:00Z`).getUTCDay();
      expect(wd).toBeGreaterThanOrEqual(1);
      expect(wd).toBeLessThanOrEqual(5);
    }
  });

  it('reports overflow when the deadline is earlier than the finish', () => {
    const input: PlannerInput = {
      startDate: MON_2026_01_05,
      deadline: '2026-01-16', // end of week 2
      availability: mondayToFriday(60),
      sessionMinutes: 60,
      topics: topics(20, 60),
      prerequisites: [],
    };
    const result = plan(input);

    expect(result.feasible).toBe(false);
    expect(result.overflowMinutes).toBeGreaterThan(0);
    expect(result.report.map((r) => r.kind)).toEqual([
      'extend_deadline',
      'trim_topics',
      'add_time',
    ]);
  });
});

describe('planner — behaviour', () => {
  it('splits a long topic into session-sized tasks (FR-5.2)', () => {
    const result = plan({
      startDate: MON_2026_01_05,
      availability: mondayToFriday(600),
      sessionMinutes: 45,
      topics: [
        {
          id: 't1',
          title: 'Big topic',
          estimateMinutes: 120,
          orderKey: '000',
          sourceRange: { unit: 'seconds', start: 0, end: 1200 },
        },
      ],
      prerequisites: [],
    });
    expect(result.tasks.length).toBe(3); // 120 / 45 → 3 parts
    expect(result.tasks.every((t) => t.estimateMinutes <= 45)).toBe(true);
    // Source ranges partition the original span.
    expect(result.tasks[0]!.sourceRange!.start).toBe(0);
    expect(result.tasks[2]!.sourceRange!.end).toBe(1200);
  });

  it('orders by prerequisites, not just roadmap order', () => {
    // t1 requires t3; roadmap order is t1,t2,t3. t3 must schedule before t1.
    const result = plan({
      startDate: MON_2026_01_05,
      availability: mondayToFriday(600),
      sessionMinutes: 60,
      topics: [
        { id: 't1', title: 'A', estimateMinutes: 30, orderKey: '000' },
        { id: 't2', title: 'B', estimateMinutes: 30, orderKey: '001' },
        { id: 't3', title: 'C', estimateMinutes: 30, orderKey: '002' },
      ],
      prerequisites: [{ from: 't1', to: 't3' }],
    });
    const seqOf = (id: string) => result.tasks.find((t) => t.topicId === id)!.seq;
    expect(seqOf('t3')).toBeLessThan(seqOf('t1'));
  });

  it('is deterministic — same input, same plan', () => {
    const input: PlannerInput = {
      startDate: MON_2026_01_05,
      availability: mondayToFriday(120),
      sessionMinutes: 60,
      topics: topics(6, 60),
      prerequisites: [],
    };
    expect(plan(input)).toEqual(plan(input));
  });
});
