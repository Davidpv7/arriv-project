-- Crew admins (decided 9 Dec 2026). "Admin" in the app is the existing 'moderator' role.
-- Only the owner makes or removes admins. Admins (and the owner) already can: edit the
-- crew's details, delete posts and comments, remove members. Only the owner deletes
-- the crew or hands it over. Chat room roles follow via community_members_mirror.

-- Make a member an admin, or an admin a member again. Owner only.
create function public.set_community_role(
  p_community uuid,
  p_user uuid,
  p_role public.member_role
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.is_community_owner(p_community) then
    raise exception 'Only the owner can choose admins' using errcode = '42501';
  end if;
  if p_role is null or p_role = 'owner' then
    raise exception 'Use transfer_community_ownership to hand over a community'
      using errcode = '22023';
  end if;

  update public.community_members set role = p_role
  where community_id = p_community and user_id = p_user and role <> 'owner';
  if not found then
    raise exception 'Not a member of this community' using errcode = '22023';
  end if;
end;
$$;

revoke all on function public.set_community_role(uuid, uuid, public.member_role) from public, anon;
grant execute on function public.set_community_role(uuid, uuid, public.member_role) to authenticated;

-- Removing people: anyone leaves (except the owner); admins remove members; the owner
-- also removes admins.
drop policy "community_members: leave, or moderators remove members" on public.community_members;
create policy "community_members: leave, admins remove members, owner removes admins"
  on public.community_members for delete to authenticated
  using (
    (user_id = (select auth.uid()) and role <> 'owner')
    or (role = 'member' and private.is_community_mod(community_id))
    or (role = 'moderator' and private.is_community_owner(community_id))
  );
