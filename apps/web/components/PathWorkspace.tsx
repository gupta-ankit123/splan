'use client';

import { useCallback, useState } from 'react';
import { Resources } from './Resources';
import { RoadmapPanel } from './RoadmapPanel';
import { PlanPanel } from './PlanPanel';

/**
 * Client shell that coordinates the three sections of a path. A shared `tick`
 * lets one section (e.g. a resource finishing ingestion, or a roadmap edit)
 * tell the others to refetch.
 */
export function PathWorkspace({ pathId }: { pathId: string }) {
  const [tick, setTick] = useState(0);
  const onChanged = useCallback(() => setTick((t) => t + 1), []);

  return (
    <div className="stack" style={{ marginTop: 18 }}>
      <Resources pathId={pathId} onChanged={onChanged} />
      <RoadmapPanel pathId={pathId} tick={tick} onChanged={onChanged} />
      <PlanPanel pathId={pathId} tick={tick} />
    </div>
  );
}
