/* Portfolio admin panel.
   Edits the in-memory content object locally, saves a browser draft to
   localStorage, and exports content.json for the owner to upload manually
   on GitHub while logged in. This panel never connects to GitHub and
   stores no credentials, so visitors can only preview their own drafts. */
(function () {
  "use strict";

  var PRESETS = {
    studio:   { label: "Dark tech (default)", bg: "#0B0E13", surface: "#12161E", surface2: "#1A2130", text: "#E8ECF1", muted: "#9AA5B5", accent: "#6C86E8", accent2: "#1A2130", line: "#232B38" },
    cyberdeck:{ label: "Cyberdeck Hardware (preview)", bg: "#17181C", surface: "#1F2126", surface2: "#26282E", text: "#E8E6DF", muted: "#8B8FA3", accent: "#FFB000", accent2: "#26282E", line: "#33363F" },
    terminal: { label: "Terminal Mono (preview)", bg: "#0A0A0A", surface: "#121212", surface2: "#1A1A1A", text: "#FFB000", muted: "#B07D10", accent: "#FFB000", accent2: "#1A1A1A", line: "#463300" },
    midnight: { label: "Midnight (dark)", bg: "#101418", surface: "#171D24", surface2: "#1E2731", text: "#ECEFF2", muted: "#9AA6B2", accent: "#D98E4A", accent2: "#7FB3A3", line: "#28313C" },
    forest:   { label: "Forest", bg: "#F2F5EF", surface: "#FFFFFF", surface2: "#E3EBDD", text: "#16211A", muted: "#5D6C60", accent: "#1D5C4D", accent2: "#6C86E8", line: "#D8E0D2" },
    ocean:    { label: "Ocean", bg: "#F4F7F9", surface: "#FFFFFF", surface2: "#DFE9EF", text: "#13202A", muted: "#5A6B77", accent: "#1F618D", accent2: "#C26A2D", line: "#D6E1E8" },
    mono:     { label: "Minimal mono", bg: "#FFFFFF", surface: "#F6F6F6", surface2: "#EDEDED", text: "#111111", muted: "#666666", accent: "#111111", accent2: "#5A5A5A", line: "#E2E2E2" },
    rosewood: { label: "Rosewood", bg: "#FBF4F1", surface: "#FFFFFF", surface2: "#F5E4DC", text: "#2A1712", muted: "#7A5E55", accent: "#9C3B2E", accent2: "#5F6F52", line: "#EBD8D0" }
  };

  var DRAFT_KEY = "portfolio_draft_v1";
  var DRAFT_AT_KEY = "portfolio_draft_at_v1";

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
  /* Status messages use setStatus above; there is no publish status
     any more because this panel never writes to GitHub. */
  function markDirty(note) {
    $("saveState").textContent = note || "Unsaved changes - Save draft (browser), then Export and upload on GitHub to go live.";
    scheduleAutoSave();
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

  /* ---------- owner lock / unlock ----------
     Default mode is visitor draft mode: anyone may edit fields, but
     changes auto-save only as a local draft in their own browser and
     the plain public page always shows the published design. The owner
     password (verified as a salted SHA-256 hash, session-only flag)
     unlocks Export for publish preparation. Publishing itself still
     requires the owner to upload content.json while logged in on
     GitHub, and this panel stores no GitHub credentials, so no visitor
     action can change the live site or anyone else's view. This gate
     is a deterrent for a static public page, not encryption. To change
     the password, replace ADMIN_PASS_HASH with
     sha256(ADMIN_SALT + ":" + newPassword). */
  var ADMIN_SALT = "clothcalc-portfolio-admin-v1";
  var ADMIN_PASS_HASH = "b7de51406e878572ee9b256bab97e4ba5ecf71a699b21192951a626bd6b837a6";
  var UNLOCK_KEY = "pf_admin_unlocked";

  function sha256Hex(str) {
    if (!window.crypto || !crypto.subtle) return Promise.reject(new Error("secure context required"));
    return crypto.subtle.digest("SHA-256", new TextEncoder().encode(str)).then(function (buf) {
      return Array.prototype.map.call(new Uint8Array(buf), function (b) { return b.toString(16).padStart(2, "0"); }).join("");
    });
  }

  /* Locked (default visitor) mode: editing fields stay enabled so a
     visitor can try changes as a local draft in their own browser, but
     every Export control is disabled/hidden and exportJson() itself
     refuses to run. Only the owner password unlocks Export, and even
     then publishing means the owner uploads the file on GitHub while
     logged in. The plain public page always shows the published design
     in every browser, so visitor drafts can never change the live site
     or anyone else's view. */
  function setLocked(locked) {
    document.body.classList.toggle("locked", locked);
    ["btnExport", "btnExportTop", "btnExportToolbar"].forEach(function (id) {
      var el = $(id);
      if (el) el.disabled = locked;
    });
    var exportTab = document.querySelector('[data-tab="publish"]');
    if (exportTab) exportTab.style.display = locked ? "none" : "";
    $("btnLock").style.display = locked ? "none" : "";
    $("unlockForm").style.display = locked ? "" : "none";
    $("lockStateText").textContent = locked ? "Visitor draft mode" : "Owner unlocked (this session)";
    if (locked) {
      var ov = document.querySelector('[data-tab="overview"]');
      if (ov) ov.click();
    }
  }
  function applyLockState() {
    setLocked(sessionStorage.getItem(UNLOCK_KEY) !== "1");
  }

  $("unlockForm").addEventListener("submit", function (ev) {
    ev.preventDefault();
    var v = $("adminPassword").value;
    sha256Hex(ADMIN_SALT + ":" + v).then(function (h) {
      if (h === ADMIN_PASS_HASH) {
        sessionStorage.setItem(UNLOCK_KEY, "1");
        $("adminPassword").value = "";
        $("lockMsg").textContent = "";
        setLocked(false);
        setStatus("Unlocked for this browser session. Edits stay local until you export and upload on GitHub.", "ok");
      } else {
        $("lockMsg").textContent = "Incorrect password.";
        $("adminPassword").value = "";
      }
    }).catch(function () {
      $("lockMsg").textContent = "Password check needs HTTPS or localhost. Please open the published site.";
    });
  });
  $("btnLock").addEventListener("click", function () {
    sessionStorage.removeItem(UNLOCK_KEY);
    setLocked(true);
    setStatus("Panel locked. View-only mode is on.", "info");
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
    $("accentPicker").value = content.theme.accent || "#6C86E8";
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
        field("Photo / cover image URL <span class=\"hint\">(optional - upload the photo to assets/ on GitHub first, then paste its path; leave empty for an initials cover)</span>", '<input type="url" data-list="projects" data-index="' + i + '" data-field="imageUrl" value="' + esc(p.imageUrl) + '" placeholder="assets/my-photo.jpg or https://…">') +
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
        field("Photo URL <span class=\"hint\">(photo blocks - upload to assets/ on GitHub first, then paste its path)</span>", '<input type="url" data-list="blocks" data-index="' + i + '" data-field="imageUrl" value="' + esc(b.imageUrl) + '" placeholder="assets/my-photo.jpg or https://…">') +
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
  var autoSaveTimer = null;
  var autoSaveEnabled = false;
  function writeDraft() {
    localStorage.setItem(DRAFT_KEY, JSON.stringify(content));
    localStorage.setItem(DRAFT_AT_KEY, String(Date.now()));
  }
  function scheduleAutoSave() {
    if (!autoSaveEnabled) return;
    clearTimeout(autoSaveTimer);
    autoSaveTimer = setTimeout(function () {
      try {
        writeDraft();
        $("saveState").textContent = "Draft auto-saved in this browser at " + new Date().toLocaleTimeString() + ". Not live yet - export and upload it on GitHub to go live.";
      } catch (e) { /* storage unavailable: manual Save draft still works */ }
    }, 400);
  }
  function saveDraft(silent) {
    try {
      writeDraft();
      $("saveState").textContent = "Draft saved in this browser at " + new Date().toLocaleTimeString() + ". Not live yet - export and upload it on GitHub to go live.";
      if (!silent) setStatus("Draft saved in this browser. Use <b>Preview draft</b> to check it, then <b>Export content.json</b> and upload it on github.com to make it live.", "ok");
    } catch (err) {
      setStatus("Could not save draft (browser storage full or blocked): " + esc(err.message), "err");
    }
  }
  function previewDraft() {
    saveDraft(true);
    window.open("index.html?draft=1", "_blank");
  }
  function exportJson() {
    if (sessionStorage.getItem(UNLOCK_KEY) !== "1") {
      setStatus("Export is owner-only. Unlock with the owner password first - visitor edits can only preview locally in this browser and cannot be published.", "warn");
      return;
    }
    var blob = new Blob([JSON.stringify(content, null, 2)], { type: "application/json" });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "content.json";
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
    setStatus("Downloaded <code>content.json</code>. On github.com (logged in as you), replace content.json in your repo with this file and commit. That manual upload is the only way changes go live.", "info");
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
        setStatus("Imported successfully. Review, then Save draft, Preview, and Export when ready.", "ok");
      } catch (err) {
        setStatus("Import failed: " + esc(err.message), "err");
      }
    });
  });
  $("btnReset").addEventListener("click", function () {
    if (!confirm("Reset all content to the sample defaults? Your edits will be lost (export first if unsure).")) return;
    content = clone(window.DEFAULT_CONTENT); source = "sample defaults";
    localStorage.removeItem(DRAFT_KEY);
    localStorage.removeItem(DRAFT_AT_KEY);
    autoSaveEnabled = false;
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

  /* ---------- export shortcuts (the owner uploads manually on GitHub) ---------- */
  ["btnExportTop", "btnExportToolbar"].forEach(function (id) {
    var el = $(id);
    if (el) el.addEventListener("click", exportJson);
  });

  /* View site opens the draft preview when an unpublished local draft
     exists in this browser, and the published site otherwise. */
  var viewSiteBtn = $("btnViewSite");
  if (viewSiteBtn) {
    viewSiteBtn.addEventListener("click", function () {
      var hasDraft = false;
      try { hasDraft = !!localStorage.getItem(DRAFT_KEY); } catch (e) { hasDraft = false; }
      viewSiteBtn.href = hasDraft ? "index.html?draft=1" : "index.html";
    });
  }

  /* ---------- overview side info ---------- */
  function updateOverviewSideInfo() {
    if (!content) return;
    $("kvSource").textContent = source;
    $("kvUrl").textContent = (location.protocol.indexOf("http") === 0) ? (location.origin + location.pathname.replace(/[^/]*$/, "")) : "https://clothcalc.github.io/";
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
    applyLockState();
    markDirty("Loaded from " + source + ". Unsaved changes stay as a browser draft until you export and upload them.");
    autoSaveEnabled = true;
  }

  function init() {
    bindScalars();
    applyLockState();

    var draft = null;
    try { draft = JSON.parse(localStorage.getItem(DRAFT_KEY) || "null"); } catch (e) { draft = null; }

    if (draft && draft.site && draft.hero) {
      content = draft; source = "saved draft in this browser";
      refreshAll();
      setStatus("You have a saved draft in this browser. It is <b>not live</b> until you export and upload it on GitHub. Use “Reset to sample content” in the Export tab to discard it.", "warn");
      /* If a newer published content.json is already live (the owner
         uploaded an export after this draft was saved), discard the
         stale draft instead of silently overriding the live design. */
      var draftAt = 0;
      try { draftAt = parseInt(localStorage.getItem(DRAFT_AT_KEY) || "0", 10) || 0; } catch (e) { draftAt = 0; }
      fetch("content.json", { cache: "no-cache" }).then(function (r) {
        var lm = r.headers && r.headers.get("last-modified");
        if (lm && draftAt > 0 && draftAt + 120000 < Date.parse(lm)) {
          try {
            localStorage.removeItem(DRAFT_KEY);
            localStorage.removeItem(DRAFT_AT_KEY);
          } catch (e) {}
          return r.json();
        }
        return null;
      }).then(function (c) {
        if (c && c.site && c.hero) {
          content = c; source = "content.json (published)";
          autoSaveEnabled = false;
          refreshAll();
          setStatus("A newer published version is live, so your older local draft was discarded. Edit again to start a fresh draft.", "info");
        }
      }).catch(function () { /* offline or local files: keep the draft */ });
      return;
    }

    fetch("content.json", { cache: "no-cache" })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (c) { content = c; source = "content.json (published)"; refreshAll(); })
      .catch(function () {
        content = clone(window.DEFAULT_CONTENT || {});
        source = "built-in sample content";
        refreshAll();
        setStatus("Could not load content.json (normal when opening files locally). You are editing the built-in sample - Export and upload it by hand on github.com to create content.json in your repo.", "warn");
      });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
