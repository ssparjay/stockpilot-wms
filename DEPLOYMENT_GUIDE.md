# StockPilot WMS - Complete Deployment Guide

This guide walks you through uploading your project to GitHub and deploying it to Vercel so it works fully (no more 404 errors).

---

## Step 1: Create a Free Hosted Database (MOST IMPORTANT)

Vercel does **not** provide a database. You must use a free hosted PostgreSQL service.

### Recommended: Neon (Easiest & Fastest)

1. Go to: https://neon.tech
2. Click **"Sign Up"** (free, use GitHub)
3. After logging in, click **"Create a Project"**
4. Give it a name like `stockpilot-wms`
5. Click **Create Project**
6. On the next screen, you will see **Connection Details**
7. Copy the full connection string that looks like this:

```
postgresql://username:password@ep-xxx.region.aws.neon.tech/neondb?sslmode=require
```

**Save this string** — you will need it later.

> ⚠️ Do **NOT** close this tab yet. Keep the connection string ready.

---

## Step 2: Prepare Your Project Locally

Open your terminal and go to your project folder:

```bash
cd path/to/your/stockpilot-project
```

### A. Make sure these files exist (they should already be there):

- `vercel.json`
- `.env.example`
- `.gitignore`

### B. Create your local `.env` file (for local testing only)

```bash
cp .env.example .env
```

Open the new `.env` file and replace the line with your Neon connection string if you want to test locally.

### C. Install dependencies (if not done)

```bash
npm install
```

### D. Test that it builds successfully

```bash
npm run build
```

If this command succeeds without errors, you are good to proceed.

---

## Step 3: Upload to GitHub

### 1. Initialize Git (if not already done)

```bash
git init
```

### 2. Add all files

```bash
git add .
```

### 3. Commit the code

```bash
git commit -m "Initial commit - StockPilot WMS ready for production"
```

### 4. Create a GitHub Repository

1. Go to: https://github.com/new
2. Repository name: `stockpilot-wms` (or any name you like)
3. Make it **Public** or **Private** (your choice)
4. **Do NOT** check "Add a README" (we already have files)
5. Click **Create repository**

### 5. Connect and Push

Copy the commands GitHub shows you. It will look similar to this:

```bash
git remote add origin https://github.com/YOUR_USERNAME/stockpilot-wms.git
git branch -M main
git push -u origin main
```

Replace `YOUR_USERNAME` with your actual GitHub username.

After this step, your code should be visible on GitHub.

---

## Step 4: Deploy to Vercel

1. Go to: https://vercel.com
2. Sign in with your **GitHub** account
3. Click the big **"Add New Project"** button
4. Find your repository (`stockpilot-wms`) in the list
5. Click **Import**

### Do NOT click Deploy yet!

---

## Step 5: Add the Database URL on Vercel (Fixes the 404)

This is the most important step.

1. On the Vercel deployment screen, scroll down to **"Environment Variables"**
2. Click **"Add"**
3. Fill in exactly like this:

   - **Name**: `DATABASE_URL`
   - **Value**: Paste the full connection string from Neon (the one you copied in Step 1)
   - **Environment**: Check **Production**, **Preview**, and **Development**

4. Click **"Add"**

5. Now click the big **"Deploy"** button at the bottom.

Wait for the deployment to finish (usually 1-2 minutes).

---

## Step 6: Verify Your Deployment

After deployment completes:

1. Click the link to your live site (it will look like `https://your-project.vercel.app`)
2. You should **NOT** see a 404 error anymore
3. You should see the **Login page**

### Test Login

Use these credentials:

- **Admin**: `admin@wms.dev` / `password123`
- **Staff**: `staff@wms.dev` / `password123`

After logging in, you should see the Dashboard with stats and charts.

---

## Step 7: (Optional but Recommended) Redeploy After First Visit

The first time you visit the site, the app automatically creates the database tables and seeds demo data.

If you still see errors after the first visit:

1. Go back to your Vercel project
2. Go to **Deployments** tab
3. Click the three dots `...` on the latest deployment
4. Click **"Redeploy"**

---

## Common Problems & Solutions

| Problem | Cause | Solution |
|---------|-------|----------|
| Still getting 404 | `DATABASE_URL` not set | Add it in Vercel → Settings → Environment Variables, then Redeploy |
| Login says "Invalid email or password" | Database not seeded yet | Wait 30 seconds after first visit, or manually redeploy |
| App crashes on load | Wrong database URL | Double-check your Neon connection string has `?sslmode=require` |
| Changes not showing | Forgot to push | Run `git push` after editing files locally |

---

## How to Make Future Changes

Every time you want to update the app:

1. Edit your files on your computer
2. Run:
   ```bash
   git add .
   git commit -m "Your description of changes"
   git push
   ```
3. Vercel will automatically rebuild and deploy the new version

---

## Final Checklist

- [ ] Created Neon (or Supabase) database
- [ ] Copied the `DATABASE_URL`
- [ ] Pushed code to GitHub
- [ ] Deployed on Vercel
- [ ] Added `DATABASE_URL` in Vercel Environment Variables
- [ ] Redeployed
- [ ] Successfully logged in with `admin@wms.dev`

---

You are done! Your app should now be fully working at your Vercel URL.

If you still have issues after following these exact steps, copy the exact error message you see and share it.
