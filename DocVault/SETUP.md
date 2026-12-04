# DocVault – Account setup (about 10 minutes)

## 1. Make the Supabase account
- Go to **supabase.com** → **Start your project**
- Sign up with **GitHub** (easiest) or email
- Turn on 2-step login for this account too: profile picture → **Account preferences** → **Multi-factor authentication**

## 2. Make the project
- Click **New project**
- **Name:** `DocVault`
- **Database password:** click **Generate**, then save it in your password manager
- **Region:** pick the one nearest you (e.g. *West EU (London)*)
- Plan: **Free**
- Click **Create** and wait about 2 minutes

## 3. Run the setup script
- Left menu → **SQL Editor** → **New query**
- Open `supabase-setup.sql` from this folder, copy all of it, and paste it in
- Click **Run**. It should say *Success. No rows returned*
- This one script creates:
  - The document list
  - A private file store
  - Lock rules, so only you can see your own files

## 4. Make your login
- Left menu → **Authentication** → **Users** → **Add user** → **Create new user**
- Enter your email and a strong password
- Tick **Auto confirm user**

## 5. Stop strangers from signing up
- **Authentication** → **Sign In / Providers**
- Turn **OFF** "Allow new users to sign up"
- From then on, only the accounts you add yourself can log in

## 6. Send me two values (both are safe to share)
- Left menu → **Project Settings** → **Data API** / **API Keys**
- Copy the **Project URL** (looks like `https://abcd1234.supabase.co`)
- Copy the **anon / publishable key** (it starts with `eyJ` or `sb_publishable_`)
- **Never** share the **service_role / secret** key, the database password, or your login password
