# Free deployment

How to put the whole project online for free, with no credit card: the API, the SQL Server database, the ERP web app
and the Panel web app. No code changes are needed; everything is set through environment variables.

Good for a demo, a portfolio or a small pilot. Not for real business data: free plans have no backups or uptime promise.

## Where each part goes

| Part                  | Host                         | Address                              | Card |
| --------------------- | ---------------------------- | ------------------------------------ | ---- |
| API (.NET 10)         | MonsterASP.NET free plan     | `https://<your-site>.runasp.net`     | No   |
| Database (SQL Server) | MonsterASP.NET free database | Host name shown in the control panel | No   |
| ERP web (`erp-web`)   | Cloudflare Pages             | `https://myerp-web.pages.dev`        | No   |
| Panel (`panel-web`)   | Cloudflare Pages             | `https://myerp-panel.pages.dev`      | No   |

Free plan limits (check the sites, they change):

- MonsterASP.NET: 1 website, 256 MB RAM, 5 GB storage, 1 SQL Server database of 1 GB, no automatic backups, no
  outgoing email. Windows (IIS) hosting.
- Cloudflare Pages: unlimited static traffic, 500 builds a month.

## Step 0: check the build locally

```powershell
pnpm install
pnpm build
dotnet build backend/Erp.sln
```

If anything fails here it will fail online too.

## Step 1: MonsterASP.NET account, website and database

1. Sign up at [monsterasp.net](https://www.monsterasp.net/ASP.NET-Freehosting/) with the free plan.
2. In the control panel create a **website** on a free subdomain, for example `myerp-api.runasp.net`. Pick
   **.NET 10** if it asks for a framework.
3. In the control panel create a **MSSQL database**. Copy its connection string and password.
4. Make sure the connection string also has these parts (add any that are missing):

   ```
   TrustServerCertificate=True;MultipleActiveResultSets=True;Connect Timeout=60;
   ```

## Step 2: API settings

Make a JWT signing key in Git Bash:

```bash
openssl rand -base64 48
```

In the MonsterASP control panel open the website's **environment variables** and add:

| Name                         | Value                                  |
| ---------------------------- | -------------------------------------- |
| `ASPNETCORE_ENVIRONMENT`     | `Production`                           |
| `ConnectionStrings__Erp`     | connection string from step 1          |
| `Jwt__SigningKey`            | the key from above                     |
| `Database__MigrateOnStartup` | `true`                                 |
| `Database__SeedDemoData`     | `true`                                 |
| `Seed__PanelAdmin__Email`    | Panel super admin email                |
| `Seed__PanelAdmin__FullName` | `Super Admin`                          |
| `Seed__PanelAdmin__Password` | strong password                        |
| `Seed__ErpAdmin__Email`      | ERP admin email                        |
| `Seed__ErpAdmin__Username`   | `demo.admin`                           |
| `Seed__ErpAdmin__FullName`   | `Demo Admin`                           |
| `Seed__ErpAdmin__Password`   | strong password                        |
| `Cors__AllowedOrigins__0`    | ERP web address (fill in after step 4) |
| `Cors__AllowedOrigins__1`    | Panel address (fill in after step 5)   |

Why the seed values: the Panel super admin is only created by the demo seeder, so the first start needs
`SeedDemoData=true`. It also creates the `DEMO-PHARMA` demo account. Migrations run on start because of
`MigrateOnStartup=true`.

## Step 3: deploy the API

Option A, Visual Studio (Web Deploy):

1. In the control panel turn on **WebDeploy** for the website and download the **publish profile**
   (`.publishSettings`).
2. Open `backend/Erp.sln` in Visual Studio, right-click `Erp.Api` → **Publish** → **Import profile** → pick the file.
3. Click **Publish**.

Option B, FTP:

1. Publish locally:

   ```powershell
   dotnet publish backend/src/Erp.Api -c Release -o "$env:TEMP\erp-api"
   ```

2. Connect with an FTP client (for example FileZilla) using the FTP login from the control panel.
3. Upload an empty file named `app_offline.htm` to the site root. This stops the app so files are not locked.
4. Upload everything from `%TEMP%\erp-api` to the site root.
5. Delete `app_offline.htm`.

Check it:

- `https://<your-site>.runasp.net/health` shows healthy (this also checks the database).
- `https://<your-site>.runasp.net/docs` opens the API docs.

If the site shows an error, open the logs in the control panel. A wrong connection string or a missing
`Jwt__SigningKey` is the usual cause.

## Step 4: ERP web on Cloudflare Pages

1. Sign up at [dash.cloudflare.com](https://dash.cloudflare.com) (email only).
2. **Workers & Pages** → **Create** → **Pages** → **Connect to Git** → choose this GitHub repository.
3. Build settings:
   - Project name: `myerp-web`
   - Production branch: `main`
   - Framework preset: **None**
   - Build command: `pnpm --filter @erp/erp-web build`
   - Build output directory: `apps/erp-web/dist`
   - Root directory: leave empty
4. Environment variables:

   | Name                | Value                                              |
   | ------------------- | -------------------------------------------------- |
   | `NODE_VERSION`      | `22`                                               |
   | `PNPM_VERSION`      | `10.34.9`                                          |
   | `VITE_API_BASE_URL` | `https://<your-site>.runasp.net` (no slash at end) |
   | `VITE_APP_NAME`     | `myErp`                                            |

5. **Save and Deploy**.
6. **Settings** → **Builds & deployments** → **Build watch paths** → **Include paths**:

   ```
   apps/erp-web/*
   packages/*
   package.json
   pnpm-lock.yaml
   ```

   Now a push builds this app only when one of these paths changed, so backend-only pushes do not use up the 500
   builds a month.

Refreshing a deep link does not give a 404: Cloudflare Pages serves `index.html` when the build has no `404.html`.

## Step 5: Panel on Cloudflare Pages

Repeat step 4 with:

- Project name: `myerp-panel`
- Build command: `pnpm --filter @erp/panel-web build`
- Build output directory: `apps/panel-web/dist`
- `VITE_APP_NAME`: `myErp Panel`
- Build watch paths: `apps/panel-web/*`, `packages/*`, `package.json`, `pnpm-lock.yaml`

## Step 6: CORS and first login

1. Put the two real Pages addresses into `Cors__AllowedOrigins__0` and `Cors__AllowedOrigins__1` on MonsterASP. Use
   `https`, no slash at the end. Restart the website.
2. Panel: open the Panel address and log in with the `Seed__PanelAdmin` email and password.
3. ERP: open the ERP web address and log in with the `Seed__ErpAdmin` email and password.
4. When both work, set `Database__SeedDemoData` to `false` and remove the `Seed__*` passwords.

## Updating later

- Web and Panel: a push to `main` rebuilds and deploys an app on Cloudflare when its watch paths changed.
- API: publish again (step 3). New migrations run on start.

## Good to know

- The first request after a quiet spell can be slow while the app starts.
- 256 MB RAM is enough for a demo. If the site keeps restarting, the plan is too small.
- The free plan cannot send email, so any feature that sends mail will not deliver it.
- Take a database backup (`.bak`) from the control panel now and then; the free plan does not do it for you.
