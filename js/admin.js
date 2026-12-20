/* Portfolio admin panel.
   Edits the in-memory content object, saves a browser draft to
   localStorage, and publishes by committing content.json (and uploaded
   images) to GitHub via the Contents API. The token is session-only
   (sessionStorage) and sent only to api.github.com, so visitors without
   it can only ever preview drafts in their own browser. */
(function () {
  "use strict";

  var PRESETS = {
    studio:   { label: "Playful (default)", bg: "#ECEEF1", surface: "#FFFFFF", surface2: "#DCE1E8", text: "#15171C", muted: "#525B68", accent: "#2B50E0", accent2: "#15171C", line: "#C6CEDA" },
    midnight: { label: "Midnight (dark)", bg: "#101418", surface: "#171D24", surface2: "#1E2731", text: "#ECEFF2", muted: "#9AA6B2", accent: "#D98E4A", accent2: "#7FB3A3", line: "#28313C" },
    forest:   { label: "Forest", bg: "#F2F5EF", surface: "#FFFFFF", surface2: "#E3EBDD", text: "#16211A", muted: "#5D6C60", accent: "#1D5C4D", accent2: "#2B50E0", line: "#D8E0D2" },
    ocean:    { label: "Ocean", bg: "#F4F7F9", surface: "#FFFFFF", surface2: "#DFE9EF", text: "#13202A", muted: "#5A6B77", accent: "#1F618D", accent2: "#C26A2D", line: "#D6E1E8" },
    mono:     { label: "Minimal mono", bg: "#FFFFFF", surface: "#F6F6F6", surface2: "#EDEDED", text: "#111111", muted: "#666666", accent: "#111111", accent2: "#5A5A5A", line: "#E2E2E2" },
    rosewood: { label: "Rosewood", bg: "#FBF4F1", surface: "#FFFFFF", surface2: "#F5E4DC", text: "#2A1712", muted: "#7A5E55", accent: "#9C3B2E", accent2: "#5F6F52", line: "#EBD8D0" }
  };

  var DRAFT_KEY = "portfolio_draft_v1";
  var GH_KEYS = { owner: "pf_gh_owner", repo: "pf_gh_repo", branch: "pf_gh_branch", token: "pf_gh_token" };

  var content = null;
  var source = "sample";

  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function esc(v) {
    return String(v == null ? "" : v).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function getPath(obj, path) {
    return path.split(".").reduce(function (o, k) { return o == null ? undefined : o[k]; }, obj);
  }
  function setPath(obj, path, val) {
    var parts = path.split("."), o = obj;
    for (var i = 0; i < parts.length - 1; i++) { if (o[parts[i]] == null) o[parts[i]] = {}; o = o[parts[i]]; }
    o[parts[parts.length - 1]] = val;
  }
  function uid(p) { return p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
  function $(id) { return document.getElementById(id); }

  /* ---------- status ---------- */
  function setStatus(msg, kind) {
    var box = $("statusBox");
    box.className = "status show " + (kind || "info");
    box.innerHTML = msg;
  }
  function setPublishStatus(msg, kind) {
    var box = $("publishStatus");
    box.className = "status show " + (kind || "info");
    box.innerHTML = msg;
  }
  function markDirty(note) {
    $("saveState").textContent = note || "Unsaved changes - Save draft (browser) or Publish (live site).";
  }

  /* ---------- tabs ---------- */
  document.querySelectorAll("#tabs .tab").forEach(function (btn) {
    btn.addEventListener("click", function () {
      document.querySelectorAll("#tabs .tab").forEach(function (b) { b.classList.remove("active"); });
      document.querySelectorAll(".panel").forEach(function (p) { p.classList.remove("active"); });
      btn.classList.add("active");
      $("panel-" + btn.getAttribute("data-tab")).classList.add("active");
      window.scrollTo({ top: 0 });
    });
  });

  /* ---------- scalar bindings (data-bind) ---------- */
  function bindScalars() {
    document.querySelectorAll("[data-bind]").forEach(function (el) {
      var path = el.getAttribute("data-bind");
      el.addEventListener("input", function () {
        var val;
        if (el.type === "checkbox") val = el.checked;
        else if (el.type === "range" || el.type === "number") val = Number(el.value);
        else val = el.value;
        setPath(content, path, val);
        if (path === "theme.accent") $("accentPicker").value = val;
        if (path === "theme.radius") $("radiusVal").textContent = val;
        if (path === "theme.preset") { selectPreset(path, val, false); }
        markDirty();
        updateOverviewSideInfo();
      });
    });
  }

  function fillScalars() {
    document.querySelectorAll("[data-bind]").forEach(function (el) {
      var v = getPath(content, el.getAttribute("data-bind"));
      if (el.type === "checkbox") el.checked = !!v;
      else if (v !== undefined && v !== null) el.value = v;
    });
    $("accentPicker").value = content.theme.accent || "#2B50E0";
    $("radiusVal").textContent = content.theme.radius;
    document.getElementById("aboutParagraphs").value = (content.about.paragraphs || []).join("\n\n");
    document.getElementById("skillsArea").value = (content.skills.items || []).join("\n");
    document.getElementById("aboutParagraphs").addEventListener("input", function (e) {
      content.about.paragraphs = e.target.value.split(/\n\s*\n/).map(function (s) { return s.trim(); }).filter(Boolean);
      markDirty();
    });
    document.getElementById("skillsArea").addEventListener("input", function (e) {
      content.skills.items = e.target.value.split("\n").map(function (s) { return s.trim(); }).filter(Boolean);
      markDirty();
    });
  }

  /* ---------- theme swatches ---------- */
  function renderSwatches() {
    $("swatchGrid").innerHTML = Object.keys(PRESETS).map(function (key) {
      var p = PRESETS[key];
      var sel = content.theme.preset === key ? " selected" : "";
      return '<button type="button" class="swatch' + sel + '" data-preset="' + key + '">' +
        '<span class="sw-colors"><span style="background:' + p.bg + '"></span><span style="background:' + p.surface + '"></span>' +
        '<span style="background:' + p.accent + '"></span><span style="background:' + p.accent2 + '"></span><span style="background:' + p.text + '"></span></span>' +
        '<span class="sw-name">' + esc(p.label) + "</span></button>";
    }).join("");
    document.querySelectorAll(".swatch").forEach(function (b) {
      b.addEventListener("click", function () { selectPreset("theme.preset", b.getAttribute("data-preset"), true); });
    });
  }
  function selectPreset(path, key, fromSwatch) {
    if (!PRESETS[key]) return;
    content.theme.preset = key;
    content.theme.accent = PRESETS[key].accent;
    if (!fromSwatch) { /* preset changed via swatch click */ }
    var sel = document.querySelector('[data-bind="theme.preset"]');
    if (sel) sel.value = key;
    var accentText = document.querySelector('[data-bind="theme.accent"]');
    if (accentText) accentText.value = content.theme.accent;
    $("accentPicker").value = content.theme.accent;
    renderSwatches();
    markDirty();
  }
  $("accentPicker").addEventListener("input", function (e) {
    content.theme.accent = e.target.value;
    var t = document.querySelector('[data-bind="theme.accent"]');
    if (t) t.value = e.target.value;
    markDirty();
  });

  /* ---------- dynamic lists ---------- */
  function field(label, inner) {
    return '<div class="field"><label>' + label + "</label>" + inner + "</div>";
  }
  function itemButtons(list, i, extra) {
    return '<div class="item-actions">' +
      '<button type="button" class="btn small" data-action="up" data-list="' + list + '" data-index="' + i + '">↑ Move up</button>' +
      '<button type="button" class="btn small" data-action="down" data-list="' + list + '" data-index="' + i + '">↓ Move down</button>' +
      (extra || "") +
      '<button type="button" class="btn small danger" data-action="delete" data-list="' + list + '" data-index="' + i + '">Delete</button></div>';
  }

  function renderStats() {
    $("statsList").innerHTML = (content.about.stats || []).map(function (s, i) {
      return '<div class="item-card"><p class="item-title">Number ' + (i + 1) + "</p><div class=\"mini\">" +
        '<div class="grid2">' +
        field("Value", '<input type="text" data-list="stats" data-index="' + i + '" data-field="value" value="' + esc(s.value) + '">') +
        field("Label", '<input type="text" data-list="stats" data-index="' + i + '" data-field="label" value="' + esc(s.label) + '">') +
        "</div>" + itemButtons("stats", i) + "</div></div>";
    }).join("") || '<p style="color:var(--muted)">No numbers yet.</p>';
  }

  function renderProjects() {
    $("projectsList").innerHTML = (content.projects.items || []).map(function (p, i) {
      return '<div class="item-card"><p class="item-title"><span>Project ' + (i + 1) + " - " + esc(p.title || "(untitled)") + "</span>" +
        (p.featured ? '<span style="color:var(--accent);font-size:13px">FEATURED</span>' : "") + "</p><div class=\"mini\">" +
        field("Project title", '<input type="text" data-list="projects" data-index="' + i + '" data-field="title" value="' + esc(p.title) + '">') +
        field("Description", '<textarea rows="3" data-list="projects" data-index="' + i + '" data-field="description">' + esc(p.description) + "</textarea>") +
        field("Technologies used <span class=\"hint\">(comma separated)</span>", '<input type="text" data-list="projects" data-index="' + i + '" data-field="tech" value="' + esc((p.tech || []).join(", ")) + '">') +
        field("Photo / cover image URL <span class=\"hint\">(optional - leave empty for an initials cover)</span>", '<input type="url" data-list="projects" data-index="' + i + '" data-field="imageUrl" value="' + esc(p.imageUrl) + '" placeholder="https://…">') +
        field("…or upload a photo to GitHub", '<input type="file" accept="image/*" data-upload-list="projects" data-index="' + i + '" data-field="imageUrl">') +
        '<div class="grid2">' +
        field("Live site link", '<input type="url" data-list="projects" data-index="' + i + '" data-field="liveLink" value="' + esc(p.liveLink) + '" placeholder="https://…">') +
        field("Project / case-study link", '<input type="url" data-list="projects" data-index="' + i + '" data-field="link" value="' + esc(p.link) + '" placeholder="https://…">') +
        "</div>" +
        '<label class="check" style="margin:0"><input type="checkbox" data-list="projects" data-index="' + i + '" data-field="featured"' + (p.featured ? " checked" : "") + "> Featured project (shown large)</label>" +
        itemButtons("projects", i) + "</div></div>";
    }).join("") || '<p style="color:var(--muted)">No projects yet - add your first one below.</p>';
  }

  function renderServices() {
    $("servicesList").innerHTML = (content.services.items || []).map(function (s, i) {
      return '<div class="item-card"><p class="item-title">Service ' + (i + 1) + "</p><div class=\"mini\">" +
        field("Service name", '<input type="text" data-list="services" data-index="' + i + '" data-field="title" value="' + esc(s.title) + '">') +
        field("Description", '<textarea rows="3" data-list="services" data-index="' + i + '" data-field="description">' + esc(s.description) + "</textarea>") +
        itemButtons("services", i) + "</div></div>";
    }).join("") || '<p style="color:var(--muted)">No services yet.</p>';
  }

  function renderExperience() {
    $("experienceList").innerHTML = (content.experience.items || []).map(function (e, i) {
      return '<div class="item-card"><p class="item-title">Experience ' + (i + 1) + "</p><div class=\"mini\">" +
        '<div class="grid2">' +
        field("Job title / role", '<input type="text" data-list="experience" data-index="' + i + '" data-field="role" value="' + esc(e.role) + '">') +
        field("Company / place", '<input type="text" data-list="experience" data-index="' + i + '" data-field="company" value="' + esc(e.company) + '">') +
        "</div>" +
        field("Period", '<input type="text" data-list="experience" data-index="' + i + '" data-field="period" value="' + esc(e.period) + '" placeholder="2023 - Present">') +
        field("What you did", '<textarea rows="3" data-list="experience" data-index="' + i + '" data-field="description">' + esc(e.description) + "</textarea>") +
        itemButtons("experience", i) + "</div></div>";
    }).join("") || '<p style="color:var(--muted)">No experience entries yet.</p>';
  }

  function renderBlocks() {
    $("blocksList").innerHTML = (content.blocks || []).map(function (b, i) {
      return '<div class="item-card"><p class="item-title">Block ' + (i + 1) + " - " + esc(b.type) + "</p><div class=\"mini\">" +
        '<label class="check" style="margin:0"><input type="checkbox" data-list="blocks" data-index="' + i + '" data-field="visible"' + (b.visible ? " checked" : "") + "> Visible on site</label>" +
        field("Block type", '<select data-list="blocks" data-index="' + i + '" data-field="type">' +
          ["text", "image", "button"].map(function (t) {
            var labels = { text: "Text", image: "Photo with caption", button: "Text + button" };
            return '<option value="' + t + '"' + (b.type === t ? " selected" : "") + ">" + labels[t] + "</option>";
          }).join("") + "</select>") +
        field("Heading", '<input type="text" data-list="blocks" data-index="' + i + '" data-field="heading" value="' + esc(b.heading) + '">') +
        field("Text", '<textarea rows="4" data-list="blocks" data-index="' + i + '" data-field="text">' + esc(b.text) + "</textarea>") +
        field("Photo URL <span class=\"hint\">(photo blocks)</span>", '<input type="url" data-list="blocks" data-index="' + i + '" data-field="imageUrl" value="' + esc(b.imageUrl) + '" placeholder="https://…">') +
        field("…or upload a photo to GitHub", '<input type="file" accept="image/*" data-upload-list="blocks" data-index="' + i + '" data-field="imageUrl">') +
        field("Caption <span class=\"hint\">(photo blocks)</span>", '<input type="text" data-list="blocks" data-index="' + i + '" data-field="caption" value="' + esc(b.caption) + '">') +
        '<div class="grid2">' +
        field("Button text <span class=\"hint\">(button blocks)</span>", '<input type="text" data-list="blocks" data-index="' + i + '" data-field="buttonText" value="' + esc(b.buttonText) + '">') +
        field("Button link", '<input type="text" data-list="blocks" data-index="' + i + '" data-field="buttonLink" value="' + esc(b.buttonLink) + '" placeholder="#contact or https://…">') +
        "</div>" +
        itemButtons("blocks", i) + "</div></div>";
    }).join("") || '<p style="color:var(--muted)">No custom blocks yet - add one below.</p>';
  }

  function renderSocials() {
    $("socialsList").innerHTML = (content.contact.socials || []).map(function (s, i) {
      return '<div class="item-card"><p class="item-title">Link ' + (i + 1) + "</p><div class=\"mini\">" +
        '<div class="grid2">' +
        field("Label", '<input type="text" data-list="socials" data-index="' + i + '" data-field="label" value="' + esc(s.label) + '" placeholder="GitHub">') +
        field("URL", '<input type="url" data-list="socials" data-index="' + i + '" data-field="url" value="' + esc(s.url) + '" placeholder="https://…">') +
        "</div>" + itemButtons("socials", i) + "</div></div>";
    }).join("") || '<p style="color:var(--muted)">No social links yet.</p>';
  }

  function listFor(name) {
    if (name === "stats") return content.about.stats;
    if (name === "projects") return content.projects.items;
    if (name === "services") return content.services.items;
    if (name === "experience") return content.experience.items;
    if (name === "blocks") return content.blocks;
    if (name === "socials") return content.contact.socials;
    return null;
  }
  function rerender(name) {
    if (name === "stats") renderStats();
    else if (name === "projects") renderProjects();
    else if (name === "services") renderServices();
    else if (name === "experience") renderExperience();
    else if (name === "blocks") renderBlocks();
    else if (name === "socials") renderSocials();
  }

  /* Delegated editing for dynamic-list inputs (no re-render while typing). */
  document.addEventListener("input", function (e) {
    var el = e.target;
    if (!el.getAttribute || !el.getAttribute("data-list")) return;
    var list = listFor(el.getAttribute("data-list"));
    var idx = Number(el.getAttribute("data-index"));
    var fieldName = el.getAttribute("data-field");
    if (!list || !list[idx]) return;
    if (fieldName === "tech") list[idx].tech = el.value.split(",").map(function (s) { return s.trim(); }).filter(Boolean);
    else if (el.type === "checkbox") list[idx][fieldName] = el.checked;
    else list[idx][fieldName] = el.value;
    if (fieldName === "title" && el.getAttribute("data-list") === "projects") {
      var titleEl = el.closest(".item-card").querySelector(".item-title");
      if (titleEl) titleEl.firstChild.textContent = "Project " + (idx + 1) + " - " + (el.value || "(untitled)") + " ";
    }
    markDirty();
  });

  document.addEventListener("click", function (e) {
    var btn = e.target.closest ? e.target.closest("[data-action]") : null;
    if (!btn) return;
    var listName = btn.getAttribute("data-list");
    var list = listFor(listName);
    var idx = Number(btn.getAttribute("data-index"));
    var action = btn.getAttribute("data-action");
    if (!list) return;
    if (action === "delete") { list.splice(idx, 1); }
    else if (action === "up" && idx > 0) { var t = list[idx - 1]; list[idx - 1] = list[idx]; list[idx] = t; }
    else if (action === "down" && idx < list.length - 1) { var t2 = list[idx + 1]; list[idx + 1] = list[idx]; list[idx] = t2; }
    else return;
    rerender(listName);
    markDirty();
  });

  $("btnAddStat").addEventListener("click", function () { content.about.stats.push({ value: "", label: "" }); renderStats(); markDirty(); });
  $("btnAddProject").addEventListener("click", function () {
    content.projects.items.push({ id: uid("p"), title: "New Project", description: "Describe this project: what it is, who it was for, and what you built.", tech: [], imageUrl: "", link: "", liveLink: "", featured: false });
    renderProjects(); markDirty();
  });
  $("btnAddService").addEventListener("click", function () { content.services.items.push({ title: "New service", description: "" }); renderServices(); markDirty(); });
  $("btnAddExperience").addEventListener("click", function () { content.experience.items.push({ role: "New role", company: "", period: "", description: "" }); renderExperience(); markDirty(); });
  $("btnAddSocial").addEventListener("click", function () { content.contact.socials.push({ label: "", url: "" }); renderSocials(); markDirty(); });

  function newBlock(type) {
    return { id: uid("b"), type: type, visible: true, heading: "", text: "", imageUrl: "", caption: "", buttonText: "", buttonLink: "" };
  }
  $("btnAddTextBlock").addEventListener("click", function () { content.blocks.push(newBlock("text")); renderBlocks(); markDirty(); });
  $("btnAddImageBlock").addEventListener("click", function () { content.blocks.push(newBlock("image")); renderBlocks(); markDirty(); });
  $("btnAddButtonBlock").addEventListener("click", function () { content.blocks.push(newBlock("button")); renderBlocks(); markDirty(); });

  /* ---------- draft / preview / export / import ---------- */
  function saveDraft(silent) {
    try {
      localStorage.setItem(DRAFT_KEY, JSON.stringify(content));
      $("saveState").textContent = "Draft saved in this browser at " + new Date().toLocaleTimeString() + ". Not live yet - use Publish.";
      if (!silent) setStatus("Draft saved in this browser. Use <b>Preview draft</b> to check it, then <b>Publish to GitHub</b> to make it live.", "ok");
    } catch (err) {
      setStatus("Could not save draft (browser storage full or blocked): " + esc(err.message), "err");
    }
  }
  function previewDraft() {
    saveDraft(true);
    window.open("index.html?draft=1", "_blank");
  }
  function exportJson() {
    var blob = new Blob([JSON.stringify(content, null, 2)], { type: "application/json" });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "content.json";
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
    setStatus("Downloaded <code>content.json</code>. Upload it to your repo (replace the existing file) to publish by hand - or paste your token in the Publish tab for one-click publishing.", "info");
  }
  $("btnImport").addEventListener("click", function () { $("importFile").click(); });
  $("importFile").addEventListener("change", function (e) {
    var f = e.target.files[0];
    if (!f) return;
    f.text().then(function (text) {
      try {
        var parsed = JSON.parse(text);
        if (!parsed.site || !parsed.hero) throw new Error("This file does not look like a portfolio content.json");
        content = parsed; source = "imported file";
        refreshAll();
        setStatus("Imported successfully. Review, then Save draft or Publish.", "ok");
      } catch (err) {
        setStatus("Import failed: " + esc(err.message), "err");
      }
    });
  });
  $("btnReset").addEventListener("click", function () {
    if (!confirm("Reset all content to the sample defaults? Your edits will be lost (publish an export first if unsure).")) return;
    content = clone(window.DEFAULT_CONTENT); source = "sample defaults";
    localStorage.removeItem(DRAFT_KEY);
    refreshAll();
    setStatus("Reset to sample content. Replace the sample name, projects and links with your own.", "warn");
  });

  ["btnSaveDraftTop", "btnSaveDraft2", "btnSaveDraft3"].forEach(function (id) {
    $(id).addEventListener("click", function () { saveDraft(false); });
  });
  ["btnPreviewTop", "btnPreview2", "btnPreview3"].forEach(function (id) {
    $(id).addEventListener("click", previewDraft);
  });
  $("btnExport").addEventListener("click", exportJson);

  /* ---------- GitHub publishing ---------- */
  function ghConfig() {
    var owner = $("ghOwner").value.trim(), repo = $("ghRepo").value.trim();
    var branch = $("ghBranch").value.trim() || "main";
    var token = $("ghToken").value.trim();
    return { owner: owner, repo: repo, branch: branch, token: token };
  }
  function persistGh() {
    localStorage.setItem(GH_KEYS.owner, $("ghOwner").value.trim());
    localStorage.setItem(GH_KEYS.repo, $("ghRepo").value.trim());
    localStorage.setItem(GH_KEYS.branch, $("ghBranch").value.trim() || "main");
    /* Token is session-only: kept in sessionStorage so it is never
       persisted on this device beyond the current browser session.
       Settings above are harmless public values and may persist. */
    var tok = $("ghToken").value.trim();
    if (tok) sessionStorage.setItem(GH_KEYS.token, tok);
    else sessionStorage.removeItem(GH_KEYS.token);
  }
  function restoreGh() {
    $("ghOwner").value = localStorage.getItem(GH_KEYS.owner) || "";
    $("ghRepo").value = localStorage.getItem(GH_KEYS.repo) || "";
    $("ghBranch").value = localStorage.getItem(GH_KEYS.branch) || "main";
    /* Migrate any legacy permanently-stored token into the session,
       then delete the permanent copy. */
    var legacy = localStorage.getItem(GH_KEYS.token);
    if (legacy) {
      sessionStorage.setItem(GH_KEYS.token, legacy);
      localStorage.removeItem(GH_KEYS.token);
    }
    $("ghToken").value = sessionStorage.getItem(GH_KEYS.token) || "";
    updateOverviewSideInfo();
  }
  ["ghOwner", "ghRepo", "ghBranch", "ghToken"].forEach(function (id) {
    $(id).addEventListener("input", function () { persistGh(); updateOverviewSideInfo(); });
  });
  $("btnForgetGh").addEventListener("click", function () {
    Object.keys(GH_KEYS).forEach(function (k) {
      localStorage.removeItem(GH_KEYS[k]);
      sessionStorage.removeItem(GH_KEYS[k]);
    });
    restoreGh();
    setPublishStatus("Token and repository settings removed from this browser session.", "info");
  });

  function ghFetch(cfg, path, opts) {
    opts = opts || {};
    return fetch("https://api.github.com" + path, {
      method: opts.method || "GET",
      headers: {
        "Authorization": "Bearer " + cfg.token,
        "Accept": "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28"
      },
      body: opts.body ? JSON.stringify(opts.body) : undefined
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (data) {
        if (!r.ok) {
          var msg = (data && data.message) || ("HTTP " + r.status);
          if (r.status === 401) msg = "Token rejected (401) - check it is valid, not expired, and has Contents read/write on this repo.";
          if (r.status === 404) msg = "Repository or file not found (404) - check username/repository spelling, and that the token can access this repo.";
          if (r.status === 403) msg = "Forbidden (403) - the token likely lacks Contents permission on this repo: " + msg;
          throw new Error(msg);
        }
        return data;
      });
    });
  }

  function toBase64Utf8(str) {
    var bytes = new TextEncoder().encode(str);
    var bin = "";
    var chunk = 0x8000;
    for (var i = 0; i < bytes.length; i += chunk) {
      bin += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
    }
    return btoa(bin);
  }
  function fileToBase64(file) {
    return file.arrayBuffer().then(function (buf) {
      var bytes = new Uint8Array(buf), bin = "";
      var chunk = 0x8000;
      for (var i = 0; i < bytes.length; i += chunk) {
        bin += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
      }
      return btoa(bin);
    });
  }

  function putFile(cfg, path, base64, message) {
    var url = "/repos/" + encodeURIComponent(cfg.owner) + "/" + encodeURIComponent(cfg.repo) + "/contents/" + path.split("/").map(encodeURIComponent).join("/") + "?ref=" + encodeURIComponent(cfg.branch);
    return ghFetch(cfg, url).then(function (existing) {
      var body = { message: message, content: base64, branch: cfg.branch };
      if (existing && existing.sha) body.sha = existing.sha;
      return ghFetch(cfg, url.split("?")[0], { method: "PUT", body: body });
    }).catch(function (err) {
      if (/404/.test(err.message) && !/Repository/.test(err.message)) {
        /* File does not exist yet - create it without sha */
        return ghFetch(cfg, url.split("?")[0], { method: "PUT", body: { message: message, content: base64, branch: cfg.branch } });
      }
      throw err;
    });
  }

  function publishedFileUrl(cfg, path) {
    var base = "https://" + cfg.owner + ".github.io";
    if (cfg.repo.toLowerCase() === (cfg.owner + ".github.io").toLowerCase()) return base + "/" + path;
    return base + "/" + cfg.repo + "/" + path;
  }

  function publish() {
    var cfg = ghConfig();
    if (!cfg.owner || !cfg.repo || !cfg.token) {
      setPublishStatus("Add your GitHub username, repository name and token first (see steps below), or use <b>Export content.json</b> and upload it by hand on github.com.", "warn");
      document.querySelector('[data-tab="publish"]').click();
      return Promise.resolve();
    }
    persistGh();
    setPublishStatus("Publishing content.json to " + esc(cfg.owner + "/" + cfg.repo) + " (" + esc(cfg.branch) + ")…", "info");
    return putFile(cfg, "content.json", toBase64Utf8(JSON.stringify(content, null, 2)), "Update portfolio content from admin panel")
      .then(function (res) {
        var commitUrl = res && res.commit && res.commit.html_url;
        setPublishStatus("Published. GitHub Pages will rebuild in 1-2 minutes, then refresh your site." +
          (commitUrl ? ' <a href="' + esc(commitUrl) + '" target="_blank" rel="noopener">View commit ↗</a>' : "") +
          '<br><a href="' + esc(publishedFileUrl(cfg, "")) + '" target="_blank" rel="noopener">' + esc(publishedFileUrl(cfg, "")) + "</a>", "ok");
        $("saveState").textContent = "Published to GitHub at " + new Date().toLocaleTimeString() + ". Refresh your live site in a minute or two.";
        saveDraft(true);
      })
      .catch(function (err) {
        setPublishStatus("Publish failed: " + esc(err.message) + " Your draft is still saved in this browser - fix the settings above and try again.", "err");
      });
  }
  $("btnPublish").addEventListener("click", publish);
  $("btnPublishTop").addEventListener("click", function () {
    document.querySelector('[data-tab="publish"]').click();
    publish();
  });
  $("btnPublish2").addEventListener("click", publish);

  $("btnTestGh").addEventListener("click", function () {
    var cfg = ghConfig();
    if (!cfg.owner || !cfg.repo || !cfg.token) {
      setPublishStatus("Fill in username, repository and token first.", "warn");
      return;
    }
    persistGh();
    setPublishStatus("Testing connection…", "info");
    ghFetch(cfg, "/repos/" + encodeURIComponent(cfg.owner) + "/" + encodeURIComponent(cfg.repo))
      .then(function (repo) {
        setPublishStatus("Connected to <b>" + esc(repo.full_name) + "</b>. Default branch: " + esc(repo.default_branch || cfg.branch) + ". You can publish now.", "ok");
      })
      .catch(function (err) {
        setPublishStatus("Connection failed: " + esc(err.message), "err");
      });
  });

  /* ---------- image uploads ---------- */
  function sanitizeFilename(name) {
    return name.toLowerCase().replace(/[^a-z0-9._-]+/g, "-").replace(/^-+|-+$/g, "") || "image.png";
  }
  function handleImageFile(file, applyUrl) {
    var cfg = ghConfig();
    if (!cfg.owner || !cfg.repo || !cfg.token) {
      var reader = new FileReader();
      reader.onload = function () {
        applyUrl(String(reader.result));
        setStatus("No GitHub settings yet, so the photo is embedded as a <b>preview only</b> in your draft. Add username/repo/token in the Publish tab and upload again to commit the actual file - embedded photos make content.json very large.", "warn");
        markDirty();
      };
      reader.readAsDataURL(file);
      return;
    }
    persistGh();
    var path = "assets/" + Date.now().toString(36) + "-" + sanitizeFilename(file.name);
    setPublishStatus("Uploading " + esc(file.name) + " to your repo…", "info");
    fileToBase64(file).then(function (b64) {
      return putFile(cfg, path, b64, "Add portfolio image " + path);
    }).then(function () {
      var url = publishedFileUrl(cfg, path);
      applyUrl(url);
      setPublishStatus("Photo uploaded. It will appear once GitHub Pages rebuilds (1-2 minutes): <code>" + esc(path) + "</code>", "ok");
      markDirty();
    }).catch(function (err) {
      setPublishStatus("Photo upload failed: " + esc(err.message), "err");
    });
  }

  document.addEventListener("change", function (e) {
    var el = e.target;
    if (!el.getAttribute) return;
    if (el.hasAttribute("data-upload")) {
      var path = el.getAttribute("data-upload");
      if (!el.files || !el.files[0]) return;
      handleImageFile(el.files[0], function (url) {
        setPath(content, path, url);
        var input = document.querySelector('[data-bind="' + path + '"]');
        if (input) input.value = url;
        markDirty();
      });
      el.value = "";
    } else if (el.hasAttribute("data-upload-list")) {
      var list = listFor(el.getAttribute("data-upload-list"));
      var idx = Number(el.getAttribute("data-index"));
      var fname = el.getAttribute("data-field");
      if (!list || !list[idx] || !el.files || !el.files[0]) return;
      handleImageFile(el.files[0], function (url) {
        list[idx][fname] = url;
        rerender(el.getAttribute("data-upload-list"));
        markDirty();
      });
      el.value = "";
    }
  });

  /* ---------- overview side info ---------- */
  function updateOverviewSideInfo() {
    if (!content) return;
    var cfg = { owner: localStorage.getItem(GH_KEYS.owner) || "", repo: localStorage.getItem(GH_KEYS.repo) || "" };
    $("kvSource").textContent = source;
    $("kvUrl").textContent = (cfg.owner && cfg.repo) ? publishedFileUrl(cfg, "") : "Set this up in the Publish tab";
    var vis = [];
    [["Hero", content.hero.visible], ["About", content.about.visible], ["Skills", content.skills.visible],
     ["Work", content.projects.visible], ["Services", content.services.visible], ["Experience", content.experience.visible],
     ["Contact", content.contact.visible]].forEach(function (pair) { if (pair[1]) vis.push(pair[0]); });
    $("kvSections").textContent = vis.length ? vis.join(", ") : "None visible";
  }

  /* ---------- load ---------- */
  function refreshAll() {
    fillScalars();
    renderSwatches();
    renderStats(); renderProjects(); renderServices(); renderExperience(); renderBlocks(); renderSocials();
    $("sourceBadge").textContent = "Editing: " + source;
    updateOverviewSideInfo();
    markDirty("Loaded from " + source + ". Unsaved changes go to draft (browser) or Publish (live).");
  }

  function init() {
    bindScalars();
    restoreGh();

    var draft = null;
    try { draft = JSON.parse(localStorage.getItem(DRAFT_KEY) || "null"); } catch (e) { draft = null; }

    if (draft && draft.site && draft.hero) {
      content = draft; source = "saved draft in this browser";
      refreshAll();
      setStatus("You have a saved draft in this browser. It is <b>not live</b> until you Publish. Use “Reset to sample content” in the Publish tab to discard it.", "warn");
      return;
    }

    fetch("content.json", { cache: "no-cache" })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (c) { content = c; source = "content.json (published)"; refreshAll(); })
      .catch(function () {
        content = clone(window.DEFAULT_CONTENT || {});
        source = "built-in sample content";
        refreshAll();
        setStatus("Could not load content.json (normal when opening files locally). You are editing the built-in sample - Publish will create content.json in your repo, or use Export and upload it by hand.", "warn");
      });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
