/* Public site renderer: loads content.json, applies the theme from the
   admin panel, and renders every section. Falls back to DEFAULT_CONTENT
   when content.json cannot be fetched (e.g. opening files locally). */
(function () {
  "use strict";

  var PRESETS = {
    studio:   { bg: "#FAF7F2", surface: "#FFFFFF", surface2: "#F1EBE0", text: "#1A1712", muted: "#6B6459", accent: "#B5501E", accent2: "#315C4D", line: "#E5DCCB" },
    midnight: { bg: "#101418", surface: "#171D24", surface2: "#1E2731", text: "#ECEFF2", muted: "#9AA6B2", accent: "#D98E4A", accent2: "#7FB3A3", line: "#28313C" },
    forest:   { bg: "#F2F5EF", surface: "#FFFFFF", surface2: "#E3EBDD", text: "#16211A", muted: "#5D6C60", accent: "#1D5C4D", accent2: "#B5501E", line: "#D8E0D2" },
    ocean:    { bg: "#F4F7F9", surface: "#FFFFFF", surface2: "#DFE9EF", text: "#13202A", muted: "#5A6B77", accent: "#1F618D", accent2: "#C26A2D", line: "#D6E1E8" },
    mono:     { bg: "#FFFFFF", surface: "#F6F6F6", surface2: "#EDEDED", text: "#111111", muted: "#666666", accent: "#111111", accent2: "#5A5A5A", line: "#E2E2E2" },
    rosewood: { bg: "#FBF4F1", surface: "#FFFFFF", surface2: "#F5E4DC", text: "#2A1712", muted: "#7A5E55", accent: "#9C3B2E", accent2: "#5F6F52", line: "#EBD8D0" }
  };

  var FONTS = {
    sans:  { body: '"Inter",system-ui,-apple-system,"Segoe UI",sans-serif', head: '"Inter",system-ui,-apple-system,"Segoe UI",sans-serif' },
    serif: { body: '"Inter",system-ui,-apple-system,"Segoe UI",sans-serif', head: '"Fraunces",Georgia,"Times New Roman",serif' },
    mono:  { body: '"Inter",system-ui,-apple-system,"Segoe UI",sans-serif', head: '"IBM Plex Mono",ui-monospace,SFMono-Regular,Consolas,monospace' }
  };

  function esc(v) {
    return String(v == null ? "" : v).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function initials(name) {
    var parts = String(name || "?").trim().split(/\s+/).filter(Boolean);
    return ((parts[0] || "?")[0] + ((parts[1] || "")[0] || "")).toUpperCase();
  }
  function isPlaceholderLink(url) { return !url || url === "#"; }

  function applyTheme(theme) {
    var t = theme || {};
    var p = PRESETS[t.preset] || PRESETS.studio;
    var root = document.documentElement.style;
    Object.keys(p).forEach(function (k) { root.setProperty("--" + k, p[k]); });
    if (t.accent && /^#[0-9a-fA-F]{6}$/.test(t.accent)) root.setProperty("--accent", t.accent);
    var f = FONTS[t.font] || FONTS.sans;
    root.setProperty("--font-body", f.body);
    root.setProperty("--font-head", f.head);
    var r = parseInt(t.radius, 10);
    if (!isNaN(r)) root.setProperty("--radius", Math.max(0, Math.min(32, r)) + "px");
  }

  function navLinks(c) {
    var links = [];
    if (c.hero && c.hero.visible) links.push(["Home", "#home"]);
    if (c.about && c.about.visible) links.push(["About", "#about"]);
    if (c.skills && c.skills.visible) links.push(["Skills", "#skills"]);
    if (c.projects && c.projects.visible && c.projects.items && c.projects.items.length) links.push(["Work", "#work"]);
    if (c.services && c.services.visible) links.push(["Services", "#services"]);
    if (c.experience && c.experience.visible) links.push(["Experience", "#experience"]);
    if (c.contact && c.contact.visible) links.push(["Contact", "#contact"]);
    return links;
  }

  function sectionHead(heading, intro) {
    return '<div class="section-head"><h2>' + esc(heading) + "</h2>" +
      (intro ? '<p class="section-intro">' + esc(intro) + "</p>" : "") + "</div>";
  }

  function render(c) {
    document.title = (c.site && c.site.title) || "Portfolio";
    var meta = document.querySelector('meta[name="description"]');
    if (meta && c.site) meta.setAttribute("content", c.site.description || "");
    document.getElementById("logo").textContent = (c.site && c.site.navName) || "Portfolio";

    var nav = document.getElementById("navLinks");
    nav.innerHTML = navLinks(c).map(function (l) {
      return '<a href="' + esc(l[1]) + '">' + esc(l[0]) + "</a>";
    }).join("") + '<a class="nav-admin" href="admin.html">Admin</a>';

    var html = "";

    /* Hero */
    if (c.hero && c.hero.visible) {
      var h = c.hero;
      var avatar = h.avatarUrl
        ? '<div class="avatar"><img src="' + esc(h.avatarUrl) + '" alt="' + esc(h.name) + '"></div>'
        : '<div class="avatar" aria-hidden="true">' + esc(initials(h.name)) + "</div>";
      html += '<section class="hero" id="home"><div class="wrap hero-grid"><div>' +
        (h.eyebrow ? '<span class="hero-eyebrow">' + esc(h.eyebrow) + "</span>" : "") +
        "<h1>" + esc(h.name) + "</h1>" +
        (h.role ? '<p class="hero-role">' + esc(h.role) + "</p>" : "") +
        (h.tagline ? '<p class="hero-tagline">' + esc(h.tagline) + "</p>" : "") +
        '<div class="hero-ctas">' +
        (h.primaryCtaText && h.primaryCtaLink ? '<a class="btn btn-primary" href="' + esc(h.primaryCtaLink) + '">' + esc(h.primaryCtaText) + "</a>" : "") +
        (h.secondaryCtaText && h.secondaryCtaLink ? '<a class="btn btn-ghost" href="' + esc(h.secondaryCtaLink) + '">' + esc(h.secondaryCtaText) + "</a>" : "") +
        "</div></div><div>" + avatar + "</div></div></section>";
    }

    /* About */
    if (c.about && c.about.visible) {
      var a = c.about;
      var paras = (a.paragraphs || []).map(function (p) { return "<p>" + esc(p) + "</p>"; }).join("");
      var stats = (a.stats || []).map(function (s) {
        return '<div class="stat"><b>' + esc(s.value) + "</b><span>" + esc(s.label) + "</span></div>";
      }).join("");
      var img = a.imageUrl ? '<div class="about-img"><img src="' + esc(a.imageUrl) + '" alt=""></div>' : "";
      html += '<section id="about"><div class="wrap">' + sectionHead(a.heading, "") +
        '<div class="about-grid"><div class="about-text">' + paras +
        (stats ? '<div class="stats">' + stats + "</div>" : "") +
        "</div>" + img + "</div></div></section>";
    }

    /* Skills */
    if (c.skills && c.skills.visible && (c.skills.items || []).length) {
      html += '<section id="skills"><div class="wrap">' + sectionHead(c.skills.heading, c.skills.intro) +
        '<div class="skill-list">' + c.skills.items.map(function (s) { return '<span class="skill">' + esc(s) + "</span>"; }).join("") +
        "</div></div></section>";
    }

    /* Projects */
    if (c.projects && c.projects.visible && (c.projects.items || []).length) {
      var cards = c.projects.items.map(function (p) {
        var cover = p.imageUrl
          ? '<div class="project-cover"><img src="' + esc(p.imageUrl) + '" alt="' + esc(p.title) + '"></div>'
          : '<div class="project-cover"><span class="cover-initials">' + esc(initials(p.title)) + "</span></div>";
        var tags = (p.tech || []).map(function (t) { return "<span>" + esc(t) + "</span>"; }).join("");
        var links = "";
        if (p.liveLink && !isPlaceholderLink(p.liveLink)) links += '<a class="live" href="' + esc(p.liveLink) + '" target="_blank" rel="noopener">Live site</a>';
        if (p.link && !isPlaceholderLink(p.link)) links += '<a href="' + esc(p.link) + '" target="_blank" rel="noopener">Project details</a>';
        return '<article class="project' + (p.featured ? " featured" : "") + '">' + cover +
          '<div class="project-body"><h3>' + esc(p.title) + "</h3>" +
          '<p class="project-desc">' + esc(p.description) + "</p>" +
          (tags ? '<div class="tech-tags">' + tags + "</div>" : "") +
          (links ? '<div class="project-links">' + links + "</div>" : '<p class="sample-note">Sample project — add your links in the admin panel.</p>') +
          "</div></article>";
      }).join("");
      html += '<section id="work"><div class="wrap">' + sectionHead(c.projects.heading, c.projects.intro) +
        '<div class="project-grid">' + cards + "</div></div></section>";
    }

    /* Services */
    if (c.services && c.services.visible && (c.services.items || []).length) {
      html += '<section id="services"><div class="wrap">' + sectionHead(c.services.heading, c.services.intro) +
        '<div class="row-list">' + c.services.items.map(function (s) {
          return '<div class="row-item"><h3>' + esc(s.title) + "</h3><p>" + esc(s.description) + "</p></div>";
        }).join("") + "</div></div></section>";
    }

    /* Experience */
    if (c.experience && c.experience.visible && (c.experience.items || []).length) {
      html += '<section id="experience"><div class="wrap">' + sectionHead(c.experience.heading, "") +
        '<div class="row-list">' + c.experience.items.map(function (e) {
          return '<div class="row-item"><div><h3>' + esc(e.role) + "</h3>" +
            '<div class="exp-company">' + esc(e.company) + "</div></div>" +
            '<div><div class="exp-meta">' + esc(e.period) + "</div><p>" + esc(e.description) + "</p></div></div>";
        }).join("") + "</div></div></section>";
    }

    /* Custom blocks */
    (c.blocks || []).filter(function (b) { return b.visible; }).forEach(function (b) {
      var inner = "";
      if (b.heading) inner += "<h2>" + esc(b.heading) + "</h2>";
      if (b.type === "image" && b.imageUrl) {
        inner += '<figure><img src="' + esc(b.imageUrl) + '" alt="' + esc(b.heading || "") + '">' +
          (b.caption ? "<figcaption>" + esc(b.caption) + "</figcaption>" : "") + "</figure>";
      } else {
        if (b.text) inner += "<p>" + esc(b.text) + "</p>";
        if (b.type === "image" && !b.imageUrl) inner += '<p class="sample-note">Add an image URL for this block in the admin panel.</p>';
      }
      if (b.type === "button" && b.buttonText && b.buttonLink) {
        inner += '<a class="btn btn-primary" href="' + esc(b.buttonLink) + '">' + esc(b.buttonText) + "</a>";
      }
      html += '<section id="block-' + esc(b.id) + '"><div class="wrap"><div class="block">' + inner + "</div></div></section>";
    });

    /* Contact */
    if (c.contact && c.contact.visible) {
      var ct = c.contact;
      var details = "";
      if (ct.email) details += "<div><small>Email</small><a href=\"mailto:" + esc(ct.email) + "\">" + esc(ct.email) + "</a></div>";
      if (ct.phone) details += "<div><small>Phone</small><span>" + esc(ct.phone) + "</span></div>";
      if (ct.location) details += "<div><small>Location</small><span>" + esc(ct.location) + "</span></div>";
      var socials = (ct.socials || []).map(function (s) {
        return '<a class="btn btn-ghost btn-small" href="' + esc(s.url) + '" target="_blank" rel="noopener">' + esc(s.label) + "</a>";
      }).join("");
      html += '<section id="contact"><div class="wrap">' + sectionHead(ct.heading, ct.text) +
        '<div class="contact-grid"><div><div class="contact-details">' + details + "</div>" +
        (socials ? '<div class="social-row">' + socials + "</div>" : "") + "</div>" +
        '<form class="contact-form" id="contactForm">' +
        '<label>Your name<input required name="from" type="text" placeholder="Your name"></label>' +
        '<label>Email<input required name="reply" type="email" placeholder="you@example.com"></label>' +
        '<label>Message<textarea required name="message" rows="5" placeholder="Tell me about your project…"></textarea></label>' +
        '<button class="btn btn-primary" type="submit">Send message</button>' +
        '<p class="form-note">Opens your email app addressed to ' + esc(ct.email || "me") + " — no account or server needed. For an on-page form later, connect a free service like Formspree (see README).</p>" +
        "</form></div></div></section>";
    }

    document.getElementById("app").innerHTML = html || '<div class="wrap" style="padding:80px 24px"><h1>Nothing here yet</h1><p>Enable a section in the admin panel.</p></div>';

    document.getElementById("footerInner").innerHTML =
      "<span>© " + new Date().getFullYear() + " " + esc((c.site && c.site.navName) || "") + "</span><span>" + esc((c.footer && c.footer.text) || "") + "</span>";

    var form = document.getElementById("contactForm");
    if (form) {
      form.addEventListener("submit", function (ev) {
        ev.preventDefault();
        var d = new FormData(form);
        var subject = encodeURIComponent("Website enquiry from " + d.get("from"));
        var body = encodeURIComponent(String(d.get("message")) + "\n\n— " + d.get("from") + " (" + d.get("reply") + ")");
        window.location.href = "mailto:" + (c.contact.email || "") + "?subject=" + subject + "&body=" + body;
      });
    }
  }

  function load() {
    var params = new URLSearchParams(location.search);
    var draft = null;
    try { draft = JSON.parse(localStorage.getItem("portfolio_draft_v1") || "null"); } catch (e) { draft = null; }
    if (params.get("draft") === "1" && draft) {
      document.getElementById("draftBanner").hidden = false;
      applyTheme(draft.theme);
      render(draft);
      return;
    }
    fetch("content.json", { cache: "no-cache" })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (c) { applyTheme(c.theme); render(c); })
      .catch(function () {
        var c = window.DEFAULT_CONTENT || {};
        applyTheme(c.theme);
        render(c);
      });
  }

  document.getElementById("menuBtn").addEventListener("click", function () {
    document.getElementById("navLinks").classList.toggle("open");
  });

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", load);
  else load();
})();

/* Exposed for the admin panel preview */
window.PORTFOLIO_PRESETS = {
  studio:   { label: "Studio (warm light)", bg: "#FAF7F2", surface: "#FFFFFF", surface2: "#F1EBE0", text: "#1A1712", muted: "#6B6459", accent: "#B5501E", accent2: "#315C4D", line: "#E5DCCB" },
  midnight: { label: "Midnight (dark)", bg: "#101418", surface: "#171D24", surface2: "#1E2731", text: "#ECEFF2", muted: "#9AA6B2", accent: "#D98E4A", accent2: "#7FB3A3", line: "#28313C" },
  forest:   { label: "Forest", bg: "#F2F5EF", surface: "#FFFFFF", surface2: "#E3EBDD", text: "#16211A", muted: "#5D6C60", accent: "#1D5C4D", accent2: "#B5501E", line: "#D8E0D2" },
  ocean:    { label: "Ocean", bg: "#F4F7F9", surface: "#FFFFFF", surface2: "#DFE9EF", text: "#13202A", muted: "#5A6B77", accent: "#1F618D", accent2: "#C26A2D", line: "#D6E1E8" },
  mono:     { label: "Minimal mono", bg: "#FFFFFF", surface: "#F6F6F6", surface2: "#EDEDED", text: "#111111", muted: "#666666", accent: "#111111", accent2: "#5A5A5A", line: "#E2E2E2" },
  rosewood: { label: "Rosewood", bg: "#FBF4F1", surface: "#FFFFFF", surface2: "#F5E4DC", text: "#2A1712", muted: "#7A5E55", accent: "#9C3B2E", accent2: "#5F6F52", line: "#EBD8D0" }
};
