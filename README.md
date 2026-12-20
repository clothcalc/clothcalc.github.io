# My Portfolio Website

A free portfolio site hosted on **GitHub Pages**, with an **admin panel**
(`/admin.html`) that edits every section of the site and publishes changes
by committing `content.json` to this repository. No server, no database,
no monthly cost.

## Hosting decision: GitHub Pages vs Cloudflare

| | GitHub Pages (chosen) | Cloudflare Pages |
|---|---|---|
| Cost | Free, HTTPS included | Free, HTTPS included |
| Free address | `your-username.github.io` | `your-site.pages.dev` |
| Custom domain | Supported (you buy the domain) | Supported |
| Backend / database | No - static files only | No (Workers needed) |

A static host cannot save admin edits by itself, so the admin panel
commits changes to `content.json` in this repo via the GitHub API.
GitHub Pages then re-publishes automatically (1-2 minutes).

Add Cloudflare later only if you want: a custom domain with DNS managed
there, or Workers for a hosted contact form. It is **not** required to launch.

## Files

| File | Purpose |
|---|---|
| `index.html` | The public portfolio site |
| `admin.html` | Admin panel - edit every section here |
| `content.json` | All site content (text, projects, theme). Edited by the admin panel; this is the published source of truth |
| `js/app.js` | Renders the public site from `content.json` |
| `js/admin.js` | Admin panel logic + GitHub publishing |
| `js/default-content.js` | Fallback sample content if `content.json` can't be loaded (e.g. opening files locally) |
| `css/style.css`, `css/admin.css` | Site and admin styling |
| `assets/` | Photos uploaded through the admin panel land here |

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

## Step 4 - Allow the admin panel to publish (once, 2 minutes)

1. Open your live site → **Admin** (top-right), or `<your-site>/admin.html`.
2. Go to the **Publish to GitHub** tab.
3. Create a token on GitHub: **Settings → Developer settings →
   Personal access tokens → Fine-grained tokens → Generate new token**
   - Repository access: only this portfolio repo
   - Permissions → Contents: **Read and write** (nothing else)
   - Set an expiry date
4. Paste username, repository name and the token, click **Test connection**,
   then **Publish to GitHub now**.

The token is kept only in your browser session (`sessionStorage`, cleared
when the session ends) and is sent only to `api.github.com`. Visitors who
open the admin panel without the token can only preview edits in their own
browser; they cannot publish to this repo or change the live site. Never
share the token or commit it to the repo. Revoke/replace it on GitHub any
time.

> No token handy? In the admin panel click **Export content.json**, then
> on github.com open `content.json` → pencil (edit) → replace all → Commit.
> Uploaded photos can be added by hand under `assets/` the same way.

## Editing your site

Open `/admin.html` and use the tabs:

- **Overview** - site title, description, your name, footer line
- **Theme & design** - colour schemes, accent colour, heading font,
  corner roundness, and show/hide whole sections
- **Hero / Home** - name, role, intro, buttons, your photo
- **About** - paragraphs, side photo, “numbers” (stats)
- **Skills** - one skill per line
- **Projects / My work** - add projects one by one: title, description,
  technologies, photo (URL or upload), live link, “featured” flag,
  move up/down, delete
- **Services / Experience** - add, edit, reorder entries
- **Custom blocks** - add text, photo or button blocks anywhere
  (rendered between Experience and Contact)
- **Contact & socials** - email, phone, location, social profile buttons
- **Publish to GitHub** - draft preview, export/import, publish

Workflow: edit → **Save draft** (browser only) → **Preview draft** →
**Publish to GitHub** → wait 1-2 minutes → refresh the live site.

Every section also has a **Show this section** switch at the top of its
tab, so you can hide a section without deleting its content.

## Notes

- **Contact form:** the on-page form composes an email in the visitor's
  mail app addressed to you (static sites have no mail server). For a
  form that submits without opening a mail app, connect a free service
  such as Formspree later - it needs no hosting change.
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
- **Admin "Publish" fails with 404:** check username/repository
  spelling and that the token is scoped to this repo.
- **401/403 on publish:** the token expired or lacks Contents
  read/write - create a new fine-grained token.
- **Changes not visible after publishing:** wait 2 minutes and hard-refresh
  (Ctrl+F5); CDN caching can lag briefly.
