drop policy if exists "user titles are user owned" on public.user_titles;

create policy "user titles are user owned" on public.user_titles
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
