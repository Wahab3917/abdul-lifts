-- Reviews: Abdul sees when a review is new. seen_at is set when he opens the
-- lift; the coach clears it again when they change the review. Abdul still
-- can't edit reviews, so marking them seen goes through a narrow function.

alter table public.reviews add column seen_at timestamptz;

create function public.mark_reviews_seen(ids uuid[])
returns void
language sql
security definer
set search_path = ''
as $$
  update public.reviews
  set seen_at = now()
  where id = any (ids)
    and seen_at is null
    and public.app_role() = 'lifter';
$$;
revoke all on function public.mark_reviews_seen(uuid[]) from public, anon;
grant execute on function public.mark_reviews_seen(uuid[]) to authenticated;
