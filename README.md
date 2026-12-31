# Kirtan Map / Trouve Kirtan — setup guide

One website, two addresses: **kirtanmap.com** opens in English, **trouvekirtan.com** opens in French. Visitors can switch language with the FR/EN button.

## What's in the folder

| File | What it is |
|---|---|
| `index.html`, `styles.css`, `app.js`, `i18n.js` | The website. No need to edit. |
| `config.js` | Your settings. You'll paste two values here. |
| `supabase-setup.sql` | Creates the database. You run it once. |

Open `index.html` in a browser right now to try it in **demo mode** (example kirtans, nothing saved).

## Step 1 — Create the database (about 15 minutes)

1. Go to **supabase.com**, sign up (free), and click **New project**.
   Name: `kirtanmap`. Region: **Canada (Central)**. Save the database password somewhere safe.
2. When the project is ready, open **SQL Editor → New query**.
3. Open `supabase-setup.sql`, change `your-email@example.com` on the last line to **your email**, paste the whole file into the editor and click **Run**. You should see "Success".
4. Go to **Authentication → URL Configuration**:
   - Site URL: `https://kirtanmap.com`
   - Redirect URLs, add each of these:
     `https://kirtanmap.com/**`, `https://www.kirtanmap.com/**`, `https://trouvekirtan.com/**`, `https://www.trouvekirtan.com/**`
5. Go to **Project Settings → API** (or **Data API**). Copy the **Project URL** and the **anon public** key.
6. Open `config.js` and paste them between the quotes:
   ```js
   SUPABASE_URL: "https://xxxx.supabase.co",
   SUPABASE_ANON_KEY: "eyJ...",
   ```
   The anon key is meant to be public. The database rules decide what visitors can do.

## Step 2 — Put the site online

Any normal web hosting works, since these are plain files. On HostGator:

1. In cPanel → **Domains**, add `kirtanmap.com`. Then add `trouvekirtan.com` and set its document root to the **same folder** as kirtanmap.com.
   (If the domains were bought elsewhere, first point their nameservers to HostGator.)
2. In **File Manager**, upload all the files into that folder.
3. In **SSL/TLS Status**, run **AutoSSL** so both domains get https. The "Use my location" button only works on https.

## Step 3 — Test it

1. Open `https://kirtanmap.com`. The yellow "demo mode" bar should be gone.
2. Click **Host a kirtan**, fill in the form, click **Find on map**, then **Send for review**.
3. Open `https://kirtanmap.com/?admin`, enter your email, and click the link you receive.
4. The **Review** tab shows the submission. Click **Approve**, and it appears on the map.

Kirtans you add while signed in go live right away.

## Good to know

- **Add another organizer:** in Supabase SQL Editor run
  `insert into admins (email) values ('their@email.com');`
- **Home kirtans:** the street address is never saved. The map shows a circle of about 500 m around the area, and people contact the host.
- **Free limits:** Supabase's free plan pauses a project after about a week with **no visits at all**. Normal use keeps it awake; if it pauses, click Restore in Supabase.
- **Map and address search** use OpenStreetMap's free services, which are fine for a community site. If traffic grows a lot, switch to a free MapTiler key (a one-line change in `app.js`).
- **Spam:** submissions never go live without your approval, and the form has a hidden spam trap.

## Mridanga lessons and harmonium rental (added Dec 2026)
- Two new tabs. Direct links: `kirtanmap.com/#mridanga` and `kirtanmap.com/#harmonium`.
- Prices, links, photos and the fallback email are in `config.js`.
- Run `inquiries-setup.sql` once in Supabase > SQL Editor. Requests then appear at the top of the Review tab (`?admin`).
- Harmonium photos: add a `photos/` folder and list the files in `HARMONIUM_PHOTOS`.
