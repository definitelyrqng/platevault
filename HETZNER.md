# Moving PlateVault from Vercel to a Hetzner server

1. **Server**: Hetzner Cloud, CX22 (2 vCPU / 4 GB), Ubuntu 24.04, add your SSH key.
2. **Coolify**: on the server run `curl -fsSL https://cdn.coollabs.io/coolify/install.sh | sudo bash`, then open `http://SERVER_IP:8000` and create the admin account.
3. **App**: in Coolify add a project, then a resource from the GitHub repo (branch `main`), build pack **Dockerfile**, port **3000**.
4. **Environment variables** (copy from Vercel, Settings, Environment Variables):
   `DATABASE_URL`, `UPLOADTHING_TOKEN`, `RESEND_API_KEY`, `EMAIL_FROM`, `CRON_SECRET`,
   `NEXT_PUBLIC_APP_URL`, `NEXT_PUBLIC_BASE_URL`, `DISCORD_WEBHOOK_*`, `GEO_ALERT_COUNTRIES`, and any others you have.
5. **Domain**: in Coolify set the domain on the app (HTTPS is automatic). In Cloudflare point the domain's A record at the server IP, proxy on (orange cloud), SSL mode "Full (strict)".
6. **Cache rule** (Cloudflare, Rules, Cache Rules): if URI path starts with `/api/plate` then Eligible for cache, Edge TTL 1 year. Plate images never change per URL.
7. **Weekly email digest** (Vercel cron is gone): in Coolify add a Scheduled Task on the app, `0 8 * * 1`:
   `sh -c 'wget -qO- --post-data="" --header="Authorization: Bearer $CRON_SECRET" http://localhost:3000/api/email/digest'`
8. **Backups**: Coolify can back up the database if you host Postgres there; if it stays at its current host, keep that host's backups on.
