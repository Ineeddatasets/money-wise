# Deploying Money Wise (Vercel + Supabase, free tiers)

The code is ready. These steps are the ones only you can do: create the accounts and copy the secrets. Budget about 30 minutes the first time.

You'll make **two Supabase projects**: one for trying things on your computer (`moneywise-dev`) and one for the live site (`moneywise-prod`). Supabase's free plan allows two. Keeping them apart means the demo account and your test data never end up on the live site.

## 1. Create the databases (Supabase)

1. Sign up at [supabase.com](https://supabase.com) (signing in with GitHub is easiest).
2. Click **New project**. Name it `moneywise-dev`, pick the **Southeast Asia (Singapore)** region, and set a database password. Save the password somewhere safe; you'll need it in the next step.
3. When the project is ready, click **Connect** at the top, open the **ORMs** tab and choose **Prisma**. You'll see two lines:
   - `DATABASE_URL` (port **6543**, ends with `?pgbouncer=true`)
   - `DIRECT_URL` (port **5432**)
4. Replace `[YOUR-PASSWORD]` in both with the password from step 2. If the password contains symbols like `@`, `#` or `/`, it's easier to reset it to one with only letters and numbers.
5. Repeat steps 2 to 4 for a second project called `moneywise-prod`. Keep its two URLs separate; they go into Vercel, not your computer.

## 2. Run it on your computer

1. Open `.env` in the project folder and paste the **dev** project's URLs over the `PASTE_SUPABASE_..._HERE` placeholders.
2. Run:

   ```bash
   npm run setup
   ```

   This creates the tables and the demo account in your dev database.
3. Run `npm run dev` and open http://localhost:3000. Your old local accounts were in the previous SQLite file, so sign up again or use the demo login from the README.

## 3. Put the code on GitHub

The project is already a git repository with a first commit.

1. On [github.com/new](https://github.com/new), create a repository named `money-wise`. Leave "Add a README" unticked.
2. In the project folder, run the two commands GitHub shows under "push an existing repository". They look like this, with your username:

   ```bash
   git remote add origin https://github.com/YOUR-USERNAME/money-wise.git
   ```

   ```bash
   git push -u origin main
   ```

`.env` is never uploaded (it's in `.gitignore`), so your secrets stay on your computer.

## 4. Deploy (Vercel)

1. Sign up at [vercel.com](https://vercel.com) with your GitHub account.
2. Click **Add New → Project**, find `money-wise` and click **Import**.
3. Open **Environment Variables** and add:

   | Name | Value |
   |---|---|
   | `DATABASE_URL` | the **prod** project's pooled URL (port 6543) |
   | `DIRECT_URL` | the **prod** project's direct URL (port 5432) |
   | `SESSION_SECRET` | a new random value (see below), not the one in your `.env` |
   | `ANTHROPIC_API_KEY` | leave it out for free mode |

   To make a `SESSION_SECRET`, run this and copy what it prints:

   ```bash
   node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"
   ```

4. Click **Deploy**. Vercel runs `npm run vercel-build`, which creates the tables in your prod database and then builds the site. It takes 1 to 3 minutes.
5. After it finishes, go to **Settings → Functions** and set the **Function Region** to **Singapore (sin1)**, then redeploy from the **Deployments** tab. Putting the app next to the database makes every page noticeably faster.

## 5. Check it

Open your `https://money-wise-....vercel.app` address, sign up with a new account, add a transaction with quick add, and upload a profile picture. If all three work, you're live.

## Updating the site later

- **Code changes:** commit and run `git push`. Vercel redeploys automatically.
- **Database changes** (editing `prisma/schema.prisma`): run `npm run db:migrate` on your computer, give the migration a name, then commit and push the new folder in `prisma/migrations`. Vercel applies it on the next deploy.

## If something goes wrong

| Message | Fix |
|---|---|
| `Can't reach database server` / `P1001` | A URL or password is wrong. Copy the URLs again and check the password replaced `[YOUR-PASSWORD]`. |
| `prepared statement "s0" already exists` | `DATABASE_URL` is missing `?pgbouncer=true` at the end. |
| `Environment variable not found: DIRECT_URL` | Add `DIRECT_URL` in Vercel's Environment Variables, then redeploy. |
| `SESSION_SECRET must be set` | Add `SESSION_SECRET` in Vercel, then redeploy. |
| The live site shows the demo account | It shouldn't: the seed refuses to run in production. Only run `npm run db:seed` with your dev URLs in `.env`. |
