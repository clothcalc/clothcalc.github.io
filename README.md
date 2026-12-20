# My Portfolio Website

A free portfolio site hosted on **GitHub Pages**, with an **admin panel**
(`/admin.html`) that edits every section of the site locally in the browser
and exports `content.json` for the owner to upload to this repository by
hand while logged in on GitHub. No server, no database, no monthly cost,
and the panel holds no GitHub credentials.

## Hosting decision: GitHub Pages vs Cloudflare

| | GitHub Pages (chosen) | Cloudflare Pages |
|---|---|---|
| Cost | Free, HTTPS included | Free, HTTPS included |
| Free address | `your-username.github.io` | `your-site.pages.dev` |
| Custom domain | Supported (you buy the domain) | Supported |
| Backend / database | No - static files only | No (Workers needed) |

A static host cannot save admin edits by itself, so the owner exports
`content.json` from the panel and commits it to this repo manually on
github.com. GitHub Pages then re-publishes automatically (1-2 minutes).
Visitors using the panel can only preview drafts in their own browser;
they cannot change the repo or the live site.

Add Cloudflare later only if you want: a custom domain with DNS managed
there, or Workers for a hosted contact form. It is **not** required to launch.

## Files

| File | Purpose |
|---|---|
| `index.html` | The public portfolio site |
| `admin.html` | Admin panel - edit every section here |
| `content.json` | All site content (text, projects, theme). Edited by the admin panel; this is the published source of truth |
| `js/app.js` | Renders the public site from `content.json` |
| `js/admin.js` | Admin panel logic (local drafts, preview, export/import; no GitHub connection, no credentials) |
| `js/default-content.js` | Fallback sample content if `content.json` can't be loaded (e.g. opening files locally) |
| `css/style.css`, `css/admin.css` | Site and admin styling |
| `assets/` | Photos you upload to the repo yourself on GitHub (referenced by path from the admin panel) |

## Step 1 - Create the GitHub repository

1. On github.com: **New repository**
2. Name it **`clothcalc.github.io`** - your site then lives at
   `https://clothcalc.github.io/`. (The previous calculator site's repo
   was renamed to `ClothCalc`, so this name is free again; the calculators
   keep serving at `https://clothcalc.github.io/ClothCalc/` untouched.
   A safety branch `backup/calculator-site-2024` was also pushed there.)
3. Choose **Public**, and create it **empty** - do not tick “Add a README”
   or any other init files (the files are pushed from this folder).

## Step 2 - Push these files

The local repo in this folder is already set up with
`origin = https://github.com/clothcalc/clothcalc.github.io.git` and one
commit (`Portfolio website with admin panel`). After creating the empty
repo in Step 1, publish from this folder (Windows PowerShell):

```powershell
git push -u origin main
```

Create the new repo **before** pushing: until it exists, that URL still
redirects to the old `ClothCalc` repo. If you created the repo with init
files ticked, use `git push --force-with-lease -u origin main` instead.

## Step 3 - Turn on GitHub Pages (once)

In your repo: **Settings → Pages → Build and deployment →
Deploy from a branch → Branch: `main`, Folder: `/ (root)` → Save.**
This is a new repository, so Pages starts disabled - enable it as above
after pushing. (No workflow file is needed; branch deployment is enough.)

Wait 1-2 minutes, then open `https://clothcalc.github.io/`.

## Step 4 - Update the site manually via GitHub (your workflow)

The admin panel stores no GitHub credentials and never connects to GitHub.
Anyone can open it, but their edits stay as a local draft in their own
browser only. Only you, logged in on github.com, can change the live site:

1. Open your live site → **Admin** (top-right), or `<your-site>/admin.html`.
2. Edit, **Save draft**, **Preview draft**, then **Export content.json**.
3. On github.com (logged in as you): open the `clothcalc.github.io` repo,
   open `content.json`, click the pencil, replace all with the exported
   file, and commit to `main`.
4. Photos: upload them to the repo’s `assets/` folder on github.com first
   (Add file → Upload files), then paste their path (for example
   `assets/my-photo.jpg`) into the admin image fields and re-export.
5. Wait 1-2 minutes and hard-refresh (Ctrl+F5) the live site.

Draft previews are one-time views in that browser with no banner message:
reloading a preview, or visiting the plain site, resets to the published
design and clears the local draft.

## Admin lock and visitor drafts

The admin panel opens in **visitor draft mode**: anyone may edit fields,
and changes auto-save only as a local draft in that person's own browser
(preview it with Preview draft / `?draft=1`). The plain public page always
shows the published design, in every browser, so a visitor's draft can
never change the live site or anyone else's view. Export controls are
disabled and the Export tab is hidden until the **owner password** unlocks
them for that browser session only. Even unlocked, nothing goes live until
the owner exports and uploads `content.json` on GitHub while logged in, so
publishing security ultimately rests on the owner’s GitHub account, not
on this lock. On a public static page any lock is a deterrent screen, not
encryption.

To change the owner password: compute a new salted hash and replace
`ADMIN_PASS_HASH` at the top of the lock section in `js/admin.js`, then
commit/push that one file change:

```powershell
node -e "console.log(require('crypto').createHash('sha256').update('clothcalc-portfolio-admin-v1:YOUR_NEW_PASSWORD').digest('hex'))"
```

Never commit the actual password itself anywhere, and do not reuse a
password you use for other accounts.

## Editing your site

Open `/admin.html` and use the tabs:

- **Overview** - site title, description, your name, footer line
- **Theme & design** - colour schemes, accent colour, heading font,
  corner roundness, and show/hide whole sections
- **Hero / Home** - name, role, intro, buttons, your photo
- **About** - paragraphs, side photo, “numbers” (stats)
- **Skills** - one skill per line
- **Projects / My work** - add projects one by one: title, description,
  technologies, photo (paste a URL or an `assets/` path you uploaded), live link, “featured” flag,
  move up/down, delete
- **Services / Experience** - add, edit, reorder entries
- **Custom blocks** - add text, photo or button blocks anywhere
  (rendered between Experience and Contact)
- **Contact & socials** - email, phone, location, social profile buttons
- **Export & upload** - draft preview, export/import, manual GitHub upload steps

Workflow: edit → **Save draft** (browser only) → **Preview draft** →
**Export content.json** → upload it on github.com while logged in →
wait 1-2 minutes → refresh the live site.

Every section also has a **Show this section** switch at the top of its
tab, so you can hide a section without deleting its content.

## Notes

- **Contact form:** the on-page form submits directly to Formspree
  (endpoint `https://formspree.io/f/xyejnkrg`), which emails each message
  to the Formspree account owner. Messages are delivered even though
  GitHub Pages is static; no server is needed. Submissions made through
  the form go to the Formspree account, not to the email shown in the
  Contact details (update that email in the admin panel to your real one).
- **Custom domain (optional, paid domain):** buy a domain, then in
  repo Settings → Pages → Custom domain, and point your domain's DNS
  to GitHub Pages per GitHub's instructions. Cloudflare DNS is a good
  free DNS provider for this - Pages hosting and Cloudflare DNS can be
  combined; Cloudflare Pages hosting itself is optional.
- **Photos uploaded** in the admin panel are committed to `assets/` in
  the repo, so they are served by GitHub Pages like everything else.
- Keep photos reasonably sized (aim for under ~500 KB each) so the
  repo stays light.

## Troubleshooting

- **Site shows sample content:** Pages may still be building, or
  `content.json` in the repo root is missing - check the repo contents.
- **Changes not visible after uploading:** confirm you committed
  `content.json` to `main` in `clothcalc/clothcalc.github.io` while logged
  in, wait 2 minutes, then hard-refresh (Ctrl+F5); CDN and browser caching
  can lag briefly.
- **Admin edits seem to vanish:** drafts live only in that browser. Export
  and upload the file to make changes permanent and visible to everyone.
