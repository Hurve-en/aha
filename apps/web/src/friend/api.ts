import type { CategoryId, DeleteFriendDataRequest, FriendErrorCode, RespondRequest, SharedPlan, SharedPlanRequest, SharedStop } from '@aha/api';

const TIMEOUT_MS = 10_000;

/** `offline`: never sent. `unsure`: no answer that the page understands, so it may have worked. */
export type Failure = FriendErrorCode | 'offline' | 'unsure';
export type Result<T> = { ok: true; data: T } | { ok: false; why: Failure };

type Settings = { url: string; key: string; fetch: typeof fetch; isOnline: () => boolean };
export type FriendApi = ReturnType<typeof createFriendApi>;

/** The only three functions this page may call. The token is sent in the body, because addresses end up in logs. */
export function createFriendApi({ url, key, fetch, isOnline }: Settings) {
  async function call<T>(name: string, body: SharedPlanRequest, read: (response: Response) => Promise<T>): Promise<Result<T>> {
    if (!isOnline()) return { ok: false, why: 'offline' };
    try {
      const response = await fetch(`${url}/rest/v1/rpc/${name}`, {
        method: 'POST',
        headers: { apikey: key, 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(TIMEOUT_MS),
        // A tap still arrives when the page is closed right after it.
        keepalive: true,
      });
      if (response.ok) return { ok: true, data: await read(response) };
      return { ok: false, why: refusal(response.status, await response.json()) };
    } catch {
      return { ok: false, why: 'unsure' };
    }
  }
  const readPlanFrom = async (response: Response) => readPlan(await response.json());
  return {
    load: (request: SharedPlanRequest) => call('get_shared_plan', request, readPlanFrom),
    respond: (request: RespondRequest) => call('respond', request, readPlanFrom),
    deleteData: (request: DeleteFriendDataRequest) => call('delete_friend_data', request, async () => null),
  };
}

const REFUSALS: Record<FriendErrorCode, true> = { link_expired: true, responses_closed: true, invalid_answer: true, rate_limited: true };

function refusal(status: number, error: unknown): Failure {
  const code = status === 429 ? 'rate_limited' : (error as { code?: unknown } | null)?.code;
  return typeof code === 'string' && Object.hasOwn(REFUSALS, code) ? (code as FriendErrorCode) : 'unsure';
}

const CATEGORIES: Record<CategoryId, true> = { mall: true, restaurant: true, cafe: true, games: true, beach: true, attraction: true };

/** Copies only the fields of the contract, so a field that should never have been sent can't be shown. Throws for anything else. */
function readPlan(json: unknown): SharedPlan {
  const plan = json as SharedPlan;
  if ((plan.status !== 'open' && plan.status !== 'closed') || Number.isNaN(Date.parse(plan.starts_at))) throw new TypeError('Not a plan');
  return {
    status: plan.status,
    organizer_name: text(plan.organizer_name),
    starts_at: plan.starts_at,
    friends: plan.friends.map(({ id, name }) => ({ id: text(id), name: text(name) })),
    outings: plan.outings.map(({ stops }) => ({ stops: stops.map(readStop) })),
    final_stops: plan.final_stops === null ? null : plan.final_stops.map(readStop),
  };
}

function readStop({ id, name, category, kind, municipality, price_pesos }: SharedStop): SharedStop {
  if (!Object.hasOwn(CATEGORIES, category) || !(price_pesos === null || typeof price_pesos === 'number')) throw new TypeError('Not a place');
  return { id: text(id), name: text(name), category, kind, municipality: text(municipality), price_pesos };
}

function text(value: unknown): string {
  if (typeof value !== 'string') throw new TypeError('Not text');
  return value;
}
