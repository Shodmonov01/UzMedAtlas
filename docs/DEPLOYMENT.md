# Production deployment

The Deploy production workflow deploys pushes to main. It can also be run
manually from the Actions tab. GitHub Actions tests and builds the React client
and Fastify API and sends one release archive over SSH.

The server keeps releases under /root/landing/uzmedguide/releases. SQLite and
uploads are under shared, and deploy snapshots are under backups. Deployment
checks the database schema against the previous release, creates an online
SQLite backup, tests the candidate, and switches Nginx to the healthy container.
If a check fails after the switch, Nginx returns to the previous container.
Database backups are restored only as a deliberate recovery operation.
Changes to the Prisma schema require a reviewed migration before deployment.
The currently deployed commit is visible at https://uzmedguide.uz/version.json.

The workflow uses these GitHub Actions secrets:

- DEPLOY_HOST, DEPLOY_USER, DEPLOY_SSH_KEY, DEPLOY_KNOWN_HOSTS for SSH.
- ADMIN_PASSWORD, ADMIN_SESSION_SECRET and CLINIC_PASSWORD for production auth.
- TELEGRAM_BOT_TOKEN, TELEGRAM_BOT_USERNAME and TELEGRAM_WEBHOOK_SECRET if
  Telegram is enabled. Use https://uzmedguide.uz/api/telegram/webhook for the
  webhook and connect notification recipients through the cabinet.
- OPENAI_API_KEY, OPENAI_MODEL and OPENAI_BASE_URL for the optional checker
  provider. The checker uses local matching without a configured provider.
- GROQ_API_KEY and GROQ_MODEL for optional clinic brief extraction.
- GOOGLE_SITE_VERIFICATION, YANDEX_VERIFICATION and VITE_YANDEX_MAPS_API_KEY
  when the corresponding integration is needed.

Run Deploy production after changing a secret. A production admin password
change takes effect on the next release. The database retains the separate
password hashes for clinic accounts.
