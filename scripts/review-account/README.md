# App store reviewer account

Creates the login that Apple and Google reviewers use, with sample content. It was run on production on 3 Dec 2026.

- **Reviewer login:** `review@arrivsocial.com` ("Arriv Review", @arriv_review). The password isn't stored in the repo; keep it in a password manager.
- **Chat partner:** `team@arrivsocial.com` ("Arriv Team", @arriv_team). Nobody needs to sign in as this account.

All sample content lives in a **private** community, "Arriv Review Space", whose only members are these two accounts, so real members never see it. The reviewer also has a direct chat, four Journey stamps (none counted in visa stats) and two Backpack PDFs marked "SAMPLE, not a real document". Only the two profiles are visible to other people, in Find people.

## Run it again (for example on a fresh project)

1. Copy `review-account.sql`, replace `__REVIEW_PW__` and `__TEAM_PW__` with strong passwords, and run it:
   `npx supabase db query --remote -f <your copy>` (add `--yes` after checking the target).
2. Upload the Backpack samples as the reviewer:
   `python3 -I scripts/review-account/backpack.py https://<ref>.supabase.co <publishable key> review@arrivsocial.com <password>`

Don't commit the copy with the passwords in it.

## Remove it

```sql
delete from auth.users where id in (
  'a11ce000-0000-4000-8000-00000000a001', 'a11ce000-0000-4000-8000-00000000a002');
```

This cascades to everything above except the two Backpack files in storage; delete those from the `backpack` bucket (folder `a11ce000-0000-4000-8000-00000000a001`) in the dashboard.
