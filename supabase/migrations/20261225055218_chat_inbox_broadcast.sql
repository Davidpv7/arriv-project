-- Chat inbox: one private signal per member instead of every app hearing every message
-- (25 Dec 2026). Until now each open app listened to all inserts on public.messages and
-- Realtime checked each one against every listener's RLS: with 300 people online, one
-- message meant 300 checks. Now a new message sends a small broadcast to each member's
-- own topic, inbox:{user_id}, and the app listens only to that.
--
-- The signal carries the conversation id and nothing else; the app refetches the inbox
-- through get_inbox(), so what people see is still decided by RLS. Members who block, or
-- are blocked by, the sender get no signal (their inbox wouldn't change anyway).
-- Old app versions keep the postgres_changes listener until they update; messages stays
-- in the Realtime publication for open conversations, so they keep working.

create function private.messages_signal_inbox()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- realtime.send never raises: a failed signal can't stop a message being sent.
  perform realtime.send(
    jsonb_build_object('conversation_id', new.conversation_id),
    'message',
    'inbox:' || m.user_id::text,
    true
  )
  from public.conversation_members m
  where m.conversation_id = new.conversation_id
    and not private.is_blocked(m.user_id, new.sender_id);
  return null;
end;
$$;

revoke all on function private.messages_signal_inbox() from public;

create trigger messages_signal_inbox
  after insert on public.messages
  for each row execute function private.messages_signal_inbox();

-- Private channels: you can join only your own inbox topic. Nobody can send on it from
-- the app (no insert policy); only the trigger above, as the database owner, sends.
create policy "inbox: hear only your own"
  on realtime.messages for select to authenticated
  using (
    realtime.messages.extension = 'broadcast'
    and (select realtime.topic()) = 'inbox:' || (select auth.uid())::text
    -- and only signals on that topic, so the table never shows another inbox's rows
    and realtime.messages.topic = (select realtime.topic())
  );
