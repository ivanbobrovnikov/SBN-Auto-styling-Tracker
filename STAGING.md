# Test site (staging)

Same code as the real tracker, but safe to break.

- Branch: `staging`. Railway test service deploys from this branch. Production deploys from `main` only.
- Env vars on the TEST service: `STAGING=1`, `DATA_DIR=/data` (its own volume), `SHOP_LOCATION_LABEL=TEST SHOP`, `WEBHOOK_SECRET`, `CROSS_LOCATION_SECRET`, `SESSION_SECRET` (anything, NOT the real ones). Do NOT set GHL, GitHub backup or text-webhook variables.
- With `STAGING=1` the app blocks all calls to GHL/GitHub/hooks, shows a red TEST SITE bar, and on an empty volume makes fake staff and jobs.
- Test logins: owner PIN 1234, manager 2222, techs 3000 / 3010 / 3020, sales rep 4444.
- Ship: after testing, merge `staging` into `main`.
