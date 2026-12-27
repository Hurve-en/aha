export type Area = { id: string; name: string; municipality: string; island: string | null; lat: number; lon: number };
export type CategoryId = "restaurant" | "cafe" | "games" | "beach" | "attraction";
export type Category = { category: CategoryId; place_count: number };

/** Safe to show anyone. */
export type PublicPlace = {
  id: string; name: string; category: CategoryId; tags: string[];
  kind: CategoryId | "karting" | "karaoke";
  lat: number; lon: number; municipality: string; island: string | null;
  price_level: 1 | 2 | 3 | 4 | null; price_note: string | null; price_checked_on: string | null; // YYYY-MM-DD
};

/** ORGANIZER ONLY from here to PlanView. */
export type Trip = { minutes: number; needs_ferry: boolean };
export type SuggestedPlace = PublicPlace & {
  longest_trip_minutes: number; total_trip_minutes: number; needs_ferry: boolean;
  trips: Trip[]; // same order as origins, or as trip_traveller_ids in a saved plan
};
export type Origin = { area_id: string; name: string; lat: number; lon: number }; // the area's point, never an address

// suggest_places
export type SuggestRequest = { p_area_ids: string[]; p_category: CategoryId; p_budget_pesos?: number | null };
export type SuggestResponse = {
  places: SuggestedPlace[];        // 0 to 3, best first
  origins: Origin[];               // one per p_area_ids item, same order
  left_out_unknown_price: number;  // 0 when there is no budget
};

// list_categories takes {} and returns Category[]

// ---- Change 1B: a typed price, and 1 to 3 stops ----
// The names above stay until the app has moved to these. Then CategoryId gains "mall", PublicPlace gains
// price_pesos, and SuggestedPlace, SuggestRequest and SuggestResponse go, together with suggest_places.
export type StopCategory = CategoryId | "mall";
export type StopCategoryCount = { category: StopCategory; place_count: number }; // what list_categories returns from 1B on

/** Safe to show anyone. */
export type StopPlace = Omit<PublicPlace, "category" | "kind"> & {
  category: StopCategory; kind: PublicPlace["kind"] | "mall";
  price_pesos: number | null; // typical spend per person, whole pesos. 0 is free, null is unknown
};

/** ORGANIZER ONLY from here to SuggestOutingsResponse. */
export type OutingStop = StopPlace & {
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
  p_categories: StopCategory[];   // 1 to 3 different ones, in visiting order
  p_budget_pesos?: number | null; // per person for the whole outing. Whole pesos, 0 to 99999. null is any price, 0 is free only
};
export type BlockedStop = {
  category: StopCategory;
  reason: "no_match" | "no_known_price"; // no places at all, or a budget was typed and none of its places has a price
};
export type SuggestOutingsResponse = {
  outings: Outing[];              // 0 to 5, best first. Fewer than 5 is common. Keep this order, never sort again
  origins: Origin[];              // one per p_area_ids item, same order
  left_out_unknown_price: number; // places in the chosen categories without a price. 0 when there is no budget
  cheapest_pesos: number | null;  // only when the budget is too low for any outing: what the cheapest one costs
  blocked_stops: BlockedStop[];   // the chosen categories that made an outing impossible, in the picked order
};

// create_plan returns PlanView
export type CreatePlanRequest = {
  p_id: string; // UUID made by the app, reused when retrying
  p_title: string; p_category: CategoryId;
  p_travellers: { name: string; area_id: string; is_organizer?: boolean }[]; // 2 to 10, exactly one organizer, with their real name instead of "You"
  p_budget_pesos?: number | null; p_starts_at?: string | null; // ISO 8601 with time zone
};
export type Answer = "coming" | "cannot_come";
export type PlaceAnswer = { place_id: string; works_for_me: boolean }; // false means "Not this place"
export type PlanView = {
  id: string; title: string; category: CategoryId; budget_pesos: number | null;
  starts_at: string | null; final_place_id: string | null;
  travellers: {
    id: string; name: string; is_organizer: boolean; area: Origin;
    answer: Answer | null; answer_changed: boolean; place_answers: PlaceAnswer[]; // answer null means "no response"
  }[];
  trip_traveller_ids: string[]; // who is counted, in the same order as trips
  places: SuggestedPlace[];     // the shown places, best first
  has_more: boolean;
};

export type GetPlanRequest = { p_plan_id: string };                                 // returns PlanView
export type DeclineRequest = { p_plan_id: string; p_place_ids: string[] };
export type DeclineResponse = { plan: PlanView; kept_place_ids: string[] };         // kept: nothing left to replace them
export type FinalizeRequest = { p_plan_id: string; p_place_id: string };            // returns PlanView
export type SetAttendanceRequest = { p_plan_id: string; p_traveller_id: string; p_coming: boolean }; // returns PlanView
export type ShareLinkRequest = { p_plan_id: string; p_replace?: boolean };          // true cancels the old link
export type ShareLinkResponse = { token: string; expires_at: string };

/** PUBLIC. Everything a friend's browser ever receives. */
export type SharedPlan = {
  title: string; organizer_name: string; category: CategoryId; starts_at: string; is_open: boolean; final_place_id: string | null;
  friends: { id: string; name: string }[]; // not the organizer
  places: PublicPlace[];                   // A to Z by name, then id. Never in fair order. Only the final place once final
};
export type GetSharedPlanRequest = { p_token: string };                             // returns SharedPlan
export type RespondRequest = {
  p_token: string; p_friend_id: string; p_answer: Answer; p_place_answers?: PlaceAnswer[]; // the full list every time; it replaces the old one
}; // returns SharedPlan. Any place answer goes with "coming". "cannot_come" clears the place answers
export type DeleteFriendDataRequest = { p_token: string; p_friend_id: string };     // returns nothing, status 204

export type ApiError = { code: string; message: string };
