export type Area = { id: string; name: string; municipality: string; island: string | null; lat: number; lon: number };
export type CategoryId = "mall" | "restaurant" | "cafe" | "games" | "beach" | "attraction";
export type Category = { category: CategoryId; place_count: number }; // what list_categories returns

/** Safe to show anyone. */
export type PublicPlace = {
  id: string; name: string; category: CategoryId; tags: string[];
  kind: CategoryId | "karting" | "karaoke";
  lat: number; lon: number; municipality: string; island: string | null;
  price_level: 1 | 2 | 3 | 4 | null; price_note: string | null; price_checked_on: string | null; // YYYY-MM-DD
  price_pesos: number | null; // typical spend per person, whole pesos. 0 is free, null is unknown
};

/** ORGANIZER ONLY from here on. Never send any of it to a friend's page. */
export type Trip = { minutes: number; needs_ferry: boolean };
export type Origin = { area_id: string; name: string; lat: number; lon: number }; // the area's point, never an address

// list_categories takes {} and returns Category[]

export type OutingStop = PublicPlace & {
  from_previous_stop: Trip | null; // the same for everyone. null for the first stop
};
export type OutingTrip = {
  to_first_stop: Trip;
  total_minutes: number; // to_first_stop plus the travel between stops. The trip home isn't counted
};
export type Outing = {
  stops: OutingStop[];           // in the order they were picked. stops[0].id is different in every outing, so use it as the key
  trips: OutingTrip[];           // trips[i] belongs to origins[i], so to p_area_ids[i]
  longest_total_minutes: number; // the biggest total_minutes. The lowest comes first, except for moved_down
  group_total_minutes: number;   // everyone's total_minutes added up. Breaks ties, and decides moved_down
  moved_down: boolean;           // true: put below others because it is much more travel for the group as a whole.
                                 // Its longest_total_minutes can then be lower than that of outings above it
  needs_ferry: boolean;          // someone's trip, or any leg between stops
  price_pesos: number | null;    // the stops' prices added up. null if any of them is unknown
};

// suggest_outings
export type SuggestOutingsRequest = {
  p_area_ids: string[];           // 1 to 10
  p_categories: CategoryId[] | ["anything"]; // 1 to 3 different ones, in visiting order. "anything" is always alone
  p_budget_pesos?: number | null; // per person for the whole outing. Whole pesos, 0 to 99999. null is any price, 0 is free only
};
export type BlockedStop = {
  category: CategoryId | "anything";
  reason: "no_match" | "no_known_price"; // no places at all, or a budget was typed and none of its places has a price
};
export type SuggestOutingsResponse = {
  outings: Outing[];              // 0 to 5, best first. Fewer than 5 is common. Keep this order, never sort again
  origins: Origin[];              // one per p_area_ids item, same order
  left_out_unknown_price: number; // places in the chosen categories without a price. 0 when there is no budget
  cheapest_pesos: number | null;  // only when the budget is too low for any outing: what the cheapest one costs
  blocked_stops: BlockedStop[];   // the chosen categories that made an outing impossible, in the picked order
};

// route_lines, asked for when an outing is opened. The lists and the times work without it
export type RouteLinesRequest = {
  p_area_ids: string[];  // 1 to 10, as in the search
  p_place_ids: string[]; // the outing's stops in order, 1 to 3
};
/** Only a road line may look like a route. A ferry or walk line goes straight from end to end: draw it dashed. */
export type RoutePart = {
  kind: "road" | "ferry" | "walk";
  line: string;          // points as an encoded polyline with 4 decimals, not the usual 5. decodeLine in tools/route-lines.test.ts reads it
};
export type RouteLinesResponse = {
  to_first_stop: (RoutePart[] | null)[]; // one per p_area_ids item, same order. null: no line is known, so draw nothing
  between_stops: (RoutePart[] | null)[]; // from each stop to the next. [] with one stop
};

// ---- Slice 2: saved plans. Signed in only, and only the organizer's own ----

// create_plan returns PlanView
export type CreatePlanRequest = SuggestOutingsRequest & {
  p_id: string;      // UUID made by the app. Same id for every retry, a new one as soon as anything in the request changes
  p_title: string;   // 1 to 80 characters, none of them invisible
  p_names: string[]; // p_names[i] belongs to p_area_ids[i]. The organizer first, with their real name. 1 to 40 characters, none invisible, all different
};

/** The search answer for a saved plan, calculated again each time, plus the plan itself. */
export type PlanView = SuggestOutingsResponse & {
  id: string; title: string;
  names: string[];             // names[i] belongs to origins[i] and to trips[i]. names[0] is the organizer. Only people who can come
  friends: PlanFriend[];       // everyone but the organizer, also those who can't come. In the order they were typed
  starts_at: string | null;    // ISO 8601. null: not shared yet. Set: hide "Keep 30 more days"
  categories: CategoryId[] | ["anything"]; // in visiting order
  budget_pesos: number | null;
  declined_count: number;      // declined places. Above 0: offer "Start again from the fairest"
  final_outing: Outing | null; // null: still open. Its moved_down is always false
  closed_place_ids: string[];  // stops of final_outing that closed since
  deletes_at: string;          // ISO 8601. From this moment the plan is gone. 30 days after the last change, or after starts_at
};
export type PlanSummary = Pick<PlanView, "id" | "title" | "categories" | "budget_pesos" | "deletes_at"> & { is_final: boolean };

// list_plans takes {} and returns PlanSummary[], last changed first
// get_plan and undo_final return PlanView. keep_plan returns PlanSummary. delete_plan returns nothing, also when there was no such plan
export type PlanRequest = { p_plan_id: string };
// decline_places returns PlanView. "See more" sends the first place of every shown outing
export type DeclinePlacesRequest = PlanRequest & { p_place_ids: string[] }; // 1 to 15
// restore_places returns PlanView. To undo the last decline, send the places it declined. Without a list, everything comes back
export type RestorePlacesRequest = PlanRequest & { p_place_ids?: string[] };
// finalize_plan returns PlanView
export type FinalizePlanRequest = PlanRequest & { p_place_ids: string[] };  // every stop of one shown outing, in order
// delete_account takes {} and returns nothing

// ---- Slice 3: the friend link ----

export type PlaceAnswer = { place_id: string; works_for_me: boolean }; // false: "Not this place"
/** ORGANIZER ONLY, like all of PlanView. */
export type PlanFriend = {
  id: string; name: string;
  cannot_come: boolean;
  answer_changed: boolean; // a saved answer was changed or taken back
  answers: PlaceAnswer[];  // also for places that aren't shown now. Empty, and cannot_come false: "no response"
};

// create_share_link
export type ShareLinkRequest = PlanRequest & {
  p_starts_at?: string; // ISO 8601 with time zone, at most 90 days ahead. Needed the first time. Leave it out to get the same link again
  p_replace?: boolean;  // true: a new link, and the old one stops working
};
export type ShareLink = { token: string; starts_at: string; deletes_at: string };
// set_attendance returns PlanView
export type SetAttendanceRequest = PlanRequest & { p_friend_id: string; p_cannot_come: boolean };

/** PUBLIC: SharedPlan is everything a friend's browser ever receives. ARCHITECTURE.md, "What a friend sees", before adding a field. */
export type SharedStop = Pick<PublicPlace, "id" | "name" | "category" | "kind" | "municipality" | "price_pesos">;
export type SharedPlan = {
  status: "open" | "closed";
  organizer_name: string;
  starts_at: string;                       // ISO 8601. Show it in Philippine time
  friends: { id: string; name: string }[]; // A to Z, without the organizer. Also those who can't come
  outings: { stops: SharedStop[] }[];      // A to Z by the first stop, never the fair order. Stops in visiting order. [] when closed
  final_stops: SharedStop[] | null;        // null: nothing is final
};
// get_shared_plan returns SharedPlan
export type SharedPlanRequest = { p_token: string };
// respond returns SharedPlan. One change for each request. What isn't sent stays as it was
export type RespondRequest = SharedPlanRequest & { p_friend_id: string } & (
  | { p_answer: "works" | "not_this" | "clear"; p_place_id: string }
  | { p_answer: "cannot_come" | "can_come" }
);
// delete_friend_data returns nothing, also when the friend was already gone
export type DeleteFriendDataRequest = SharedPlanRequest & { p_friend_id: string };

export type ShareErrorCode = "friend_required" | "start_time_required" | "link_expired" | "invalid_answer"; // for the organizer
export type FriendErrorCode = "link_expired" | "responses_closed" | "invalid_answer" | "rate_limited";      // for the friend's page

/** What the slice 2 functions add to suggest_outings' errors. ARCHITECTURE.md says what the app does with each. */
export type PlanErrorCode =
  | "signed_out" | "not_found" | "invalid_title" | "invalid_names" | "id_already_used"
  | "too_many_plans" | "unknown_place" | "nothing_left" | "outing_not_suggested" | "plan_final" | "rate_limited";

export type ApiError = { code: string; message: string };
