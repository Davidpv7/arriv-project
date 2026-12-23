-- Which crews someone has joined is private. Only members of a crew see who else is on
-- board; outsiders see its member count, not names. You always see your own memberships
-- (your crews on your profile), and app admins can see memberships for moderation.
-- Before this, anyone signed in could list the members of every public crew, so they
-- could work out all the crews a person belongs to.
drop policy "community_members: read" on public.community_members;

create policy "community_members: read, own rows or crews you're in"
  on public.community_members for select to authenticated
  using (
    user_id = (select auth.uid())
    or private.is_community_member(community_id)
    or private.is_admin()
  );
