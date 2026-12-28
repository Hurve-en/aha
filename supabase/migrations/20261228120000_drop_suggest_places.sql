-- The app now uses suggest_outings. private.fail stays, because check_outing_input uses it.
drop function public.suggest_places(text[], text, int);
drop function private.check_request_input(text[], text, int);
drop function private.rank_places(text[], text, int);
drop function private.suggested_place(text, text[]);
