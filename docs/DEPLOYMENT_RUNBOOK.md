# Deployment runbook (not executed)

1. Provision isolated managed Supabase staging; apply reviewed migrations and seed only test users.
2. Configure verified email, Google consent, exact web/native redirects and PKCE app links.
3. Configure Coolify web/API services, HTTPS, allowlisted origins, secret store and health checks.
4. Build with lockfile (`npm ci`); frontend receives public URL/key only; API owns private secrets.
5. Run staging ownership/command/Auth tests, capture migration version and build revision.
6. Verify encrypted backup and restore drill before production migration. Prefer additive changes.
7. Publish only after explicit deployment authorization/configuration; verify SPA routing, CORS,
   readiness, privacy policy, telemetry redaction and representative load. Roll back app artifact
   only if schema compatibility is maintained; destructive schema rollback requires restore plan.
8. Capacitor bundles web dist, release signing lives outside repo. Test physical Android device,
   microphone permission and system-browser OAuth; record signed artifact checksum.

No deployment target, remote Git repository, signing material or service credentials supplied.
