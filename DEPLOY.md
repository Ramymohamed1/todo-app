# Deploy

Free tiers only: MongoDB Atlas for the database, Render for the API, Vercel or Netlify for the client. Do them in this order, because the client needs the API URL and the API needs the client URL for CORS.

## 1. Database: MongoDB Atlas

1. Create a free account at https://www.mongodb.com/cloud/atlas/register and a free M0 cluster.
2. Database Access: add a user with a password. Save the password.
3. Network Access: allow `0.0.0.0/0`. Render's free tier does not publish fixed outbound IPs, so a narrower allowlist will block it.
4. Connect, choose "Drivers", and copy the connection string. Add the database name:

```
mongodb+srv://<user>:<password>@cluster0.xxxxx.mongodb.net/todo_app?retryWrites=true&w=majority
```

If the password contains `@`, `:`, `/` or `#`, URL encode it first.

## 2. API: Render

1. New, then Web Service, and connect the GitHub repo.
2. Settings:
   - Runtime: Node
   - Root Directory: leave empty (the repo root)
   - Build Command: `npm install && npm run build`
   - Start Command: `npm run start`
   - Health Check Path: `/health`
   - Instance type: Free
3. Environment variables:

| Key | Value |
| --- | --- |
| `NODE_ENV` | `production` |
| `MONGODB_URI` | the Atlas string from step 1 |
| `JWT_ACCESS_SECRET` | a long random string, for example from `openssl rand -hex 32` |
| `JWT_REFRESH_SECRET` | a different long random string |
| `JWT_ACCESS_TTL_SECONDS` | `900` |
| `JWT_REFRESH_TTL_DAYS` | `30` |
| `CORS_ORIGIN` | the client URL, for example `https://todo-app.vercel.app` |

Do not set `PORT`. Render provides it and the API reads it.

4. Deploy, then check `https://<service>.onrender.com/health` returns `{"status":"ok"}`.
5. Free web services sleep after 15 minutes without traffic and take about 50 seconds to wake. The first request after a quiet period is slow, not broken.

## 3. Client: Vercel

1. New Project, import the repo.
2. Root Directory: `apps/web`. Framework preset: Vite.
3. Build Command: `npm run build`. Output Directory: `dist`.
4. Environment variable:

| Key | Value |
| --- | --- |
| `VITE_API_URL` | `https://<service>.onrender.com/api` |

The `/api` suffix matters. Without it the client calls `/auth/login` on the Vercel domain and gets a 404.

5. Deploy, then go back to Render and set `CORS_ORIGIN` to the Vercel URL if you guessed it before the first deploy. Redeploy or restart the service after changing it.

### Netlify instead of Vercel

- Base directory: `apps/web`
- Build command: `npm run build`
- Publish directory: `apps/web/dist`
- Environment variable: `VITE_API_URL` as above
- Add a rewrite so client side routes survive a refresh: `/* /index.html 200`

## 4. Seed the deployed database

Run the seed once from your machine against Atlas:

```bash
cd apps/api
MONGODB_URI="mongodb+srv://..." npm run seed
```

Then sign in at the deployed URL with `demo@todoapp.dev` / `demo12345`. Change or remove the demo account before sharing the link widely.

## Environment variables, all in one place

| Service | Key | Example |
| --- | --- | --- |
| Render | `NODE_ENV` | `production` |
| Render | `MONGODB_URI` | `mongodb+srv://user:pass@cluster0.xxxxx.mongodb.net/todo_app` |
| Render | `JWT_ACCESS_SECRET` | random 64 hex characters |
| Render | `JWT_REFRESH_SECRET` | a different random 64 hex characters |
| Render | `JWT_ACCESS_TTL_SECONDS` | `900` |
| Render | `JWT_REFRESH_TTL_DAYS` | `30` |
| Render | `CORS_ORIGIN` | `https://todo-app.vercel.app` |
| Vercel or Netlify | `VITE_API_URL` | `https://todo-app-api.onrender.com/api` |

## Common problems

- 401 on every request after deploy: the access token secret changed. Sign in again, or keep the secret stable.
- CORS error in the browser console: `CORS_ORIGIN` does not match the client origin exactly, including `https://` and no trailing slash.
- 500 on start: `MONGODB_URI` is missing or Atlas network access still blocks Render.
- Client calls the wrong host: `VITE_API_URL` was set after the build. Vite inlines it at build time, so redeploy the client.
