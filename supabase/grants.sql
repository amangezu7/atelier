-- Table access for signed-in users. Newer Supabase projects don't grant this
-- automatically. Row-level security still limits every user to their own rows.
-- Anonymous (signed-out) visitors get nothing.
grant usage on schema public to authenticated;
grant select, insert, update, delete on
  public.profiles, public.clothing_items, public.outfits, public.outfit_components,
  public.wear_events, public.wear_event_items, public.wishlist_items, public.styling_preferences
  to authenticated;

revoke execute on function public.adjust_wear_count(uuid[], int) from public, anon;
grant execute on function public.adjust_wear_count(uuid[], int) to authenticated;
