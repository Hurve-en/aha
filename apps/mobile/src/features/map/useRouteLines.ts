import type { Outing, RouteLinesRequest } from '@aha/api';
import { useEffect, useRef, useState } from 'react';

import { loadRouteLines } from '../../api';
import type { Person } from '../../outing';
import { readRouteLines, type RouteLines } from './routeLines';

/**
 * The lines of the opened outing. Null until they arrive, and when they can't: the map then shows only its pins.
 * Each outing keeps its own answer, so a late one is never drawn for another. After a failure, opening it again asks again.
 */
export function useRouteLines(people: Person[], opened: Outing | null): RouteLines | null {
  const [answers, setAnswers] = useState<Record<string, RouteLines>>({});
  const asked = useRef(new Set<string>());
  const outing = opened && keyOf(people, opened);

  useEffect(() => {
    if (!outing || asked.current.has(outing)) return;
    asked.current.add(outing);
    loadRouteLines(JSON.parse(outing) as RouteLinesRequest).then((result) => {
      if (result.ok) setAnswers((before) => ({ ...before, [outing]: readRouteLines(result.data) }));
      else asked.current.delete(outing);
    });
  }, [outing]);

  return outing ? (answers[outing] ?? null) : null;
}

const keyOf = (people: Person[], { stops }: Outing) =>
  JSON.stringify({
    p_area_ids: people.map(({ origin }) => origin.area_id),
    p_place_ids: stops.map(({ id }) => id),
  } satisfies RouteLinesRequest);
