export type Area = { id: string; name: string; municipality: string; island: string | null; lat: number; lon: number };
export type Category = { category: string; place_count: number };

/** Safe to show anyone. */
export type PublicPlace = {
  id: string; name: string; category: string; tags: string[];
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
export type SuggestRequest = { p_area_ids: string[]; p_category: string; p_budget_pesos?: number | null };
export type SuggestResponse = {
  places: SuggestedPlace[];        // 0 to 3, best first
  origins: Origin[];               // one per p_area_ids item, same order
  more_count: number;              // matches after the first 3
  left_out_unknown_price: number;  // 0 when there is no budget
};

// list_categories takes {} and returns Category[]

// create_plan returns PlanView
export type CreatePlanRequest = {
  p_id: string; // UUID made by the app, reused when retrying
  p_title: string; p_category: string;
  p_travellers: { name: string; area_id: string; is_organizer?: boolean }[]; // 2 to 10, exactly one organizer
  p_budget_pesos?: number | null; p_starts_at?: string | null; // ISO 8601 with time zone
};
export type Answer = "coming" | "cannot_come";
export type PlanView = {
  id: string; title: string; category: string; budget_pesos: number | null;
  starts_at: string | null; final_place_id: string | null;
  travellers: {
    id: string; name: string; is_organizer: boolean; area: Origin;
    answer: Answer | null; answer_changed: boolean; disliked_place_ids: string[]; // null means "no response"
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
  title: string; starts_at: string; is_open: boolean; final_place_id: string | null;
  friends: { id: string; name: string }[]; // not the organizer
  places: PublicPlace[];                   // by id, not by fairness. Only the final place once final
};
export type GetSharedPlanRequest = { p_token: string };                             // returns SharedPlan
export type RespondRequest = {
  p_token: string; p_friend_id: string; p_answer: Answer; p_disliked_place_ids?: string[];
}; // returns SharedPlan. "I don't like this place" is "coming" plus the place id
export type DeleteFriendDataRequest = { p_token: string; p_friend_id: string };     // returns nothing, status 204

export type ApiError = { code: string; message: string };
