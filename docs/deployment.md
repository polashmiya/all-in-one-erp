# Free deployment

How to put the whole project online for free, with no credit card: the API, the SQL Server database, the ERP web app
and the Panel web app. No code changes are needed; everything is set in the hosting dashboards.

Good for a demo, a portfolio or a small pilot. Not for real business data: free plans have no backups or uptime promise.

## Current deployment

| Part                  | Host                         | Address                              |
| --------------------- | ---------------------------- | ------------------------------------ |
| API (.NET 10)         | MonsterASP.NET free website  | `https://polash-erp-api.runasp.net`  |
| Database (SQL Server) | MonsterASP.NET free database | internal host shown in the dashboard |
| ERP web (`erp-web`)   | Cloudflare Pages             | `https://polash-erp.pages.dev`       |
| Panel (`panel-web`)   | Cloudflare Pages             | `https://polash-erp-panel.pages.dev` |

Free plan limits (check the sites, they change):

- MonsterASP.NET: up to 5 free websites and 5 free databases. Each website has 256 MB RAM and 5 GB disk, each database
  1 GB. Europe datacenter only, no automatic backups, no outgoing email, free HTTPS only through a support ticket (step 5). Windows (IIS)
  hosting, 32-bit app pool by default.
- Cloudflare Pages: unlimited static traffic, 500 builds a month.

## Step 0: check the build locally

```powershell
pnpm install
pnpm build
dotnet build backend/Erp.sln
```

If anything fails here it will fail online too. Push the code to `main` on GitHub.

## Step 1: MonsterASP.NET website

1. Sign up at [monsterasp.net](https://www.monsterasp.net/ASP.NET-Freehosting/). No card is needed.
2. Dashboard → **Create website**:
   - Plan: **Free**
   - Domain: **Free subdomain**, for example `polash-erp-api` on `.runasp.net`
   - Datacenter: **Europe** (the only free option)
   - Example application: **My own application** (empty website)

## Step 2: MonsterASP.NET database

Dashboard → **Create database** → **Free** → **SQL Server 2025** → keep the default collation → **Europe**.

Open the database and look at **Local access**. Copy the connection string with the password shown, then add
`Connect Timeout=60;` at the end. It looks like this:

```
Server=<db>.databaseasp.net; Database=<db>; User Id=<db>; Password=<password>; Encrypt=False; MultipleActiveResultSets=True; Connect Timeout=60;
```

`Encrypt=False` is fine here: the website and the database talk inside the MonsterASP network.

## Step 3: deploy the API from GitHub

Website → **Git deploy**:

1. Repository URL: `<owner>/all-in-one-erp.git`. A public repository needs no token.
2. Branch: **Load** → `main`.
3. Deployment type: **Build .NET app** → **Enable Git deploy**.
4. In **Build & Publish** the project is `backend\src\Erp.Api\Erp.Api.csproj` → **Build & publish**.

MonsterASP runs `dotnet publish` on its own server, so nothing is built locally.

## Step 4: API settings

Website → **Scripting** → **Environment variables**. These live on the app pool, so later deploys do not remove them.

Make a JWT signing key in Git Bash:

```bash
openssl rand -base64 48
```

Add:

| Name                         | Value                         |
| ---------------------------- | ----------------------------- |
| `ASPNETCORE_ENVIRONMENT`     | `Production`                  |
| `ConnectionStrings__Erp`     | connection string from step 2 |
| `Jwt__SigningKey`            | the key from above            |
| `Database__MigrateOnStartup` | `true`                        |
| `Database__SeedDemoData`     | `true`                        |
| `Seed__PanelAdmin__Email`    | Panel super admin login email |
| `Seed__PanelAdmin__FullName` | `Super Admin`                 |
| `Seed__PanelAdmin__Password` | strong password               |
| `Seed__ErpAdmin__Email`      | ERP admin login email         |
| `Seed__ErpAdmin__Username`   | `demo.admin`                  |
| `Seed__ErpAdmin__FullName`   | `Demo Admin`                  |
| `Seed__ErpAdmin__Password`   | strong password               |
| `Cors__AllowedOrigins__0`    | ERP web address, from step 6  |
| `Cors__AllowedOrigins__1`    | Panel address, from step 7    |

Then **Restart application**.

Why the seed values: the Panel super admin is only created by the demo seeder, so the first start needs
`SeedDemoData=true`. It also creates the `DEMO-PHARMA` demo account. The seeder stops the app when an email or password
is missing. Admin users are created once: changing these values later does not change an existing user.

Check `http://<your-site>.runasp.net/health`. It shows `Healthy` with the database check. If the site shows
`HTTP Error 500.30`, a setting is missing or wrong, usually the connection string, the JWT key or a seed password.

## Step 5: HTTPS and the Cloudflare proxy

The free plan does not turn on HTTPS by itself. Dashboard → **New ticket** → related service: the website → ask to
activate free HTTPS (Let's Encrypt). It is free; support turned it on within a few hours. Then
`https://<your-site>.runasp.net/health` works.

The web apps do not call the API address directly. They call `/api` on their own address, and
[functions/api/[[path]].ts](../functions/api/[[path]].ts), a Cloudflare Pages Function, forwards every `/api/...`
request to `API_ORIGIN` without the `/api` prefix. Both Pages projects build from the repository root, so both pick it
up. The API routes themselves start with `/api`, so the browser calls `/api/api/erp/...`; that is expected.

`API_ORIGIN` is `https://<your-site>.runasp.net`. Before HTTPS is on, `http://` works too, but then the hop from
Cloudflare to MonsterASP is unencrypted.

## Step 6: ERP web on Cloudflare Pages

1. Sign up at [dash.cloudflare.com](https://dash.cloudflare.com) (email only).
2. Open `https://dash.cloudflare.com/<account-id>/pages/new/provider/github`. The **Create application** button on
   Workers & Pages makes a Worker, not a Pages project.
3. **Connect GitHub** → authorize **Cloudflare Workers and Pages** → install it on your personal account with
   **Only select repositories** → `all-in-one-erp`. GitHub may ask for an email code to confirm.
4. Select the repository → **Begin setup**:
   - Project name: `polash-erp`
   - Production branch: `main`
   - Framework preset: **None**
   - Build command: `pnpm --filter @erp/erp-web build`
   - Build output directory: `apps/erp-web/dist`
   - Root directory: leave empty
5. Environment variables:

   | Name                | Value                                              |
   | ------------------- | -------------------------------------------------- |
   | `NODE_VERSION`      | `22`                                               |
   | `PNPM_VERSION`      | `10.34.9`                                          |
   | `VITE_API_BASE_URL` | `/api`                                             |
   | `VITE_APP_NAME`     | `Polash ERP`                                       |
   | `API_ORIGIN`        | `https://<your-site>.runasp.net` (no slash at end) |

6. **Save and Deploy**.
7. Project → **Settings** → **Build watch paths** → **Include paths** (remove `*` first):

   ```
   apps/erp-web/*
   packages/*
   functions/*
   package.json
   pnpm-lock.yaml
   ```

   Now a push builds this app only when one of these paths changed, so backend-only pushes do not use up the 500
   builds a month.

Refreshing a deep link does not give a 404: Cloudflare Pages serves `index.html` when the build has no `404.html`.

## Step 7: Panel on Cloudflare Pages

Repeat step 6 from point 4. The repository shows **In use**; it can still be selected. Use:

- Project name: `polash-erp-panel`
- Build command: `pnpm --filter @erp/panel-web build`
- Build output directory: `apps/panel-web/dist`
- `VITE_APP_NAME`: `Polash ERP Panel`
- Build watch paths: `apps/panel-web/*`, `packages/*`, `functions/*`, `package.json`, `pnpm-lock.yaml`

## Step 8: first login and clean up

1. Check `https://<pages-address>/api/health` on both apps. It shows `Healthy`.
2. Panel: log in with the `Seed__PanelAdmin` email and password.
3. ERP: log in with the `Seed__ErpAdmin` email and password.
4. When both work, set `Database__SeedDemoData` to `false`, delete the two `Seed__*__Password` variables and restart.

## Updating later

- Web and Panel: a push to `main` rebuilds and deploys an app on Cloudflare when its watch paths changed.
- API: website → **Git deploy** → **Pull latest** → **Build & publish**. Automatic deploy on push is a paid feature.
  New migrations run on start.

## Good to know

- A changed Cloudflare variable applies only to the next build: project → **Deployments** → latest → **⋯** →
  **Retry deployment**.
- All API calls arrive from Cloudflare addresses, so the login rate limit (`RateLimiting__LoginPerMinute`, 10 a
  minute) is shared by everyone.
- The first request after a quiet spell can be slow while the app starts.
- 256 MB RAM is enough for a demo. If the site keeps restarting, the plan is too small.
- The free plan cannot send email, so any feature that sends mail will not deliver it.
- Take a database backup (`.bak`) from the database page now and then; the free plan does not do it for you.
