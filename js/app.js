/* Public site renderer: loads content.json, applies the theme from the
   admin panel, and renders every section. Falls back to DEFAULT_CONTENT
   when content.json cannot be fetched (e.g. opening files locally).
   Motion: hero letter stagger, one marquee, IntersectionObserver reveals,
   CSS scroll-driven sticky-stack scaling. No scroll listeners anywhere. */
(function () {
  "use strict";

  var PRESETS = {
    studio:   { bg: "#0B0E13", surface: "#12161E", surface2: "#1A2130", text: "#E8ECF1", muted: "#9AA5B5", accent: "#6C86E8", accent2: "#1A2130", line: "#232B38" },
    cyberdeck:{ bg: "#17181C", surface: "#1F2126", surface2: "#26282E", text: "#E8E6DF", muted: "#8B8FA3", accent: "#FFB000", accent2: "#26282E", line: "#33363F" },
    terminal: { bg: "#0A0A0A", surface: "#121212", surface2: "#1A1A1A", text: "#FFB000", muted: "#B07D10", accent: "#FFB000", accent2: "#1A1A1A", line: "#463300" },
    midnight: { bg: "#101418", surface: "#171D24", surface2: "#1E2731", text: "#ECEFF2", muted: "#9AA6B2", accent: "#D98E4A", accent2: "#7FB3A3", line: "#28313C" },
    forest:   { bg: "#F2F5EF", surface: "#FFFFFF", surface2: "#E3EBDD", text: "#16211A", muted: "#5D6C60", accent: "#1D5C4D", accent2: "#B5501E", line: "#D8E0D2" },
    ocean:    { bg: "#F4F7F9", surface: "#FFFFFF", surface2: "#DFE9EF", text: "#13202A", muted: "#5A6B77", accent: "#1F618D", accent2: "#C26A2D", line: "#D6E1E8" },
    mono:     { bg: "#FFFFFF", surface: "#F6F6F6", surface2: "#EDEDED", text: "#111111", muted: "#666666", accent: "#111111", accent2: "#5A5A5A", line: "#E2E2E2" },
    rosewood: { bg: "#FBF4F1", surface: "#FFFFFF", surface2: "#F5E4DC", text: "#2A1712", muted: "#7A5E55", accent: "#9C3B2E", accent2: "#5F6F52", line: "#EBD8D0" }
  };

  var FONTS = {
    sans:  { body: '"Space Grotesk",system-ui,-apple-system,"Segoe UI",sans-serif', head: '"Space Grotesk",system-ui,-apple-system,"Segoe UI",sans-serif' },
    serif: { body: '"Space Grotesk",system-ui,-apple-system,"Segoe UI",sans-serif', head: 'Georgia,"Times New Roman",serif' },
    mono:  { body: '"IBM Plex Mono",ui-monospace,SFMono-Regular,Consolas,monospace', head: '"IBM Plex Mono",ui-monospace,SFMono-Regular,Consolas,monospace' }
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
  function kineticName(name) {
    var out = "", i = 0;
    String(name || "").split("").forEach(function (ch) {
      if (ch === " ") { out += " "; return; }
      out += '<span class="h-letter" style="--ld:' + (i * 0.05).toFixed(2) + 's">' + esc(ch) + "</span>";
      i++;
    });
    return out;
  }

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
    return '<div class="section-head reveal"><h2>' + esc(heading) + "</h2>" +
      (intro ? '<p class="section-intro">' + esc(intro) + "</p>" : "") + "</div>";
  }

  function renderMarquee(c) {
    var words = [];
    if (c.skills && c.skills.visible && (c.skills.items || []).length) words = c.skills.items;
    else if (c.services && c.services.visible) words = (c.services.items || []).map(function (s) { return s.title; });
    words = words.filter(Boolean);
    if (words.length < 2) return "";
    var set = words.map(function (w) { return "<span>" + esc(w) + "</span><b>*</b>"; }).join("");
    return '<div class="marquee" aria-label="Skills ticker"><div class="marquee-track">' +
      '<div class="marquee-set">' + set + "</div>" +
      '<div class="marquee-set" aria-hidden="true">' + set + "</div>" +
      "</div></div>";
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

    /* Hero: badge, kinetic headline (name + role line), subtext, CTAs, visual card */
    if (c.hero && c.hero.visible) {
      var h = c.hero;
      var visualInner = h.avatarUrl
        ? '<img src="' + esc(h.avatarUrl) + '" alt="' + esc(h.name) + '" loading="eager" decoding="async">'
        : '<div class="hero-initials" aria-hidden="true">' + esc(initials(h.name)) + "</div>";
      html += '<section class="hero" id="home"><div class="wrap hero-grid"><div>' +
        (h.eyebrow ? '<span class="hero-badge"><span class="dot" aria-hidden="true"></span>' + esc(h.eyebrow) + "</span>" : "") +
        "<h1>" + kineticName(h.name) + (h.role ? '<span class="hero-role">' + esc(h.role) + "</span>" : "") + "</h1>" +
        (h.tagline ? '<p class="hero-tagline">' + esc(h.tagline) + "</p>" : "") +
        '<div class="hero-ctas">' +
        (h.primaryCtaText && h.primaryCtaLink ? '<a class="btn btn-primary" href="' + esc(h.primaryCtaLink) + '">' + esc(h.primaryCtaText) + "</a>" : "") +
        (h.secondaryCtaText && h.secondaryCtaLink ? '<a class="btn btn-ghost" href="' + esc(h.secondaryCtaLink) + '">' + esc(h.secondaryCtaText) + "</a>" : "") +
        "</div></div>" +
        '<div class="hero-visual-wrap"><div class="hero-visual">' + visualInner + "</div></div>" +
        "</div></section>";
      html += renderMarquee(c);
    }

    /* About */
    if (c.about && c.about.visible) {
      var a = c.about;
      var paras = (a.paragraphs || []).map(function (p) { return "<p>" + esc(p) + "</p>"; }).join("");
      var stats = (a.stats || []).length
        ? '<div class="stats reveal">' + a.stats.map(function (s) {
            return '<div class="stat"><b>' + esc(s.value) + "</b><span>" + esc(s.label) + "</span></div>";
          }).join("") + "</div>"
        : "";
      var img = a.imageUrl
        ? '<div class="about-img reveal"><img src="' + esc(a.imageUrl) + '" alt="" loading="lazy" decoding="async"></div>'
        : "";
      html += '<section id="about"><div class="wrap">' + sectionHead(a.heading, "") +
        '<div class="about-grid">' + img + '<div class="about-text reveal" style="--d:.08s">' + paras + stats + "</div></div></div></section>";
    }

    /* Skills: scroll-snap row (also feeds the marquee above) */
    if (c.skills && c.skills.visible && (c.skills.items || []).length) {
      html += '<section id="skills"><div class="wrap">' + sectionHead(c.skills.heading, c.skills.intro) +
        '<div class="skill-scroller reveal">' + c.skills.items.map(function (s) { return '<span class="skill">' + esc(s) + "</span>"; }).join("") +
        "</div></div></section>";
    }

    /* Projects: sticky stack */
    if (c.projects && c.projects.visible && (c.projects.items || []).length) {
      var cards = c.projects.items.map(function (p, idx) {
        var cover = p.imageUrl
          ? '<div class="project-cover"><img src="' + esc(p.imageUrl) + '" alt="' + esc(p.title) + '" loading="lazy" decoding="async"></div>'
          : '<div class="project-cover"><div class="cover-initials">' + esc(initials(p.title)) + "</div></div>";
        var tags = (p.tech || []).map(function (t) { return "<span>" + esc(t) + "</span>"; }).join("");
        var links = "";
        if (p.liveLink && !isPlaceholderLink(p.liveLink)) links += '<a class="btn btn-primary btn-small" href="' + esc(p.liveLink) + '" target="_blank" rel="noopener">Live site</a>';
        if (p.link && !isPlaceholderLink(p.link)) links += '<a class="btn btn-ghost btn-small" href="' + esc(p.link) + '" target="_blank" rel="noopener">Project details</a>';
        return '<article class="project-card reveal' + (p.featured ? " featured" : "") + '" style="--i:' + idx + ";--d:" + (idx * 0.06).toFixed(2) + 's">' + cover +
          '<div class="project-body">' +
          (p.featured ? '<div class="project-featured-tag">Featured project</div>' : "") +
          "<h3>" + esc(p.title) + "</h3>" +
          '<p class="project-desc">' + esc(p.description) + "</p>" +
          (tags ? '<div class="tech-tags">' + tags + "</div>" : "") +
          (links ? '<div class="project-links">' + links + "</div>" : '<p class="sample-note">Sample project. Add your links in the admin panel.</p>') +
          "</div></article>";
      }).join("");
      html += '<section id="work"><div class="wrap">' + sectionHead(c.projects.heading, c.projects.intro) +
        '<div class="project-stack">' + cards + "</div></div></section>";
    }

    /* Services: staggered tiles, three tones cycling */
    if (c.services && c.services.visible && (c.services.items || []).length) {
      var tones = ["tone-surface", "tone-ink", "tone-accent"];
      html += '<section id="services"><div class="wrap">' + sectionHead(c.services.heading, c.services.intro) +
        '<div class="service-grid">' + c.services.items.map(function (s, i) {
          return '<div class="service-tile reveal ' + tones[i % 3] + '" style="--d:' + (i * 0.07).toFixed(2) + 's"><h3>' + esc(s.title) + "</h3><p>" + esc(s.description) + "</p></div>";
        }).join("") + "</div></div></section>";
    }

    /* Experience */
    if (c.experience && c.experience.visible && (c.experience.items || []).length) {
      html += '<section id="experience"><div class="wrap">' + sectionHead(c.experience.heading, "") +
        '<div class="exp-list reveal">' + c.experience.items.map(function (e) {
          return '<div class="exp-item">' +
            (e.period ? '<div class="exp-period">' + esc(e.period) + "</div>" : "") +
            "<h3>" + esc(e.role) + "</h3>" +
            (e.company ? '<div class="exp-company">' + esc(e.company) + "</div>" : "") +
            (e.description ? "<p>" + esc(e.description) + "</p>" : "") +
            "</div>";
        }).join("") + "</div></div></section>";
    }

    /* Custom blocks */
    (c.blocks || []).filter(function (b) { return b.visible; }).forEach(function (b) {
      var inner = "";
      if (b.heading) inner += "<h2>" + esc(b.heading) + "</h2>";
      if (b.type === "image" && b.imageUrl) {
        inner += '<figure><img src="' + esc(b.imageUrl) + '" alt="' + esc(b.heading || "") + '" loading="lazy" decoding="async">' +
          (b.caption ? "<figcaption>" + esc(b.caption) + "</figcaption>" : "") + "</figure>";
      } else {
        if (b.text) inner += "<p>" + esc(b.text) + "</p>";
        if (b.type === "image" && !b.imageUrl) inner += '<p class="sample-note">Add an image URL for this block in the admin panel.</p>';
      }
      if (b.type === "button" && b.buttonText && b.buttonLink) {
        inner += '<a class="btn btn-primary" href="' + esc(b.buttonLink) + '">' + esc(b.buttonText) + "</a>";
      }
      html += '<section id="block-' + esc(b.id) + '"><div class="wrap"><div class="block reveal">' + inner + "</div></div></section>";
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
        '<div class="contact-grid"><div class="reveal"><div class="contact-details">' + details + "</div>" +
        (socials ? '<div class="social-row">' + socials + "</div>" : "") + "</div>" +
        '<form class="contact-form reveal" style="--d:.08s" id="contactForm" action="https://formspree.io/f/xyejnkrg" method="POST">' +
        '<input type="hidden" name="_subject" value="New message from your portfolio website">' +
        '<input type="text" name="_gotcha" style="display:none" tabindex="-1" autocomplete="off" aria-hidden="true">' +
        '<label>Your name<input required name="name" type="text" placeholder="Your name" autocomplete="name"></label>' +
        '<label>Email<input required name="email" type="email" placeholder="you@example.com" autocomplete="email"></label>' +
        '<label>Message<textarea required name="message" rows="5" placeholder="Tell me about your project"></textarea></label>' +
        '<button class="btn btn-primary" type="submit">Send message</button>' +
        '<p class="form-note">Your message goes straight to my inbox. I will get back to you by email.</p>' +
        '<p class="form-status" id="contactStatus" role="status" aria-live="polite"></p>' +
        "</form></div></div></section>";
    }

    document.getElementById("app").innerHTML = html || '<div class="wrap" style="padding:80px 24px"><h1>Nothing here yet</h1><p>Enable a section in the admin panel.</p></div>';

    document.getElementById("footerInner").innerHTML =
      "<span>© " + new Date().getFullYear() + " " + esc((c.site && c.site.navName) || "") + "</span><span>" + esc((c.footer && c.footer.text) || "") + "</span>";

    var form = document.getElementById("contactForm");
    if (form) {
      var statusEl = document.getElementById("contactStatus");
      var submitBtn = form.querySelector('button[type="submit"]');
      var btnLabel = submitBtn ? submitBtn.textContent : "Send message";
      function setStatus(text, cls) {
        if (!statusEl) return;
        statusEl.textContent = text;
        statusEl.className = "form-status" + (cls ? " " + cls : "");
      }
      function setBusy(busy) {
        if (!submitBtn) return;
        submitBtn.disabled = busy;
        submitBtn.textContent = busy ? "Sending..." : btnLabel;
      }
      form.addEventListener("submit", function (ev) {
        ev.preventDefault();
        if (form.getAttribute("data-sending") === "1") return;
        form.setAttribute("data-sending", "1");
        setBusy(true);
        setStatus("Sending...", "");
        fetch(form.action, {
          method: "POST",
          body: new FormData(form),
          headers: { Accept: "application/json" }
        }).then(function (res) {
          return res.json().catch(function () { return {}; }).then(function (data) {
            if (res.ok) {
              form.reset();
              setStatus("Thanks — your message has been sent. I will get back to you soon.", "ok");
              return;
            }
            var detail = data && data.errors && data.errors.length
              ? data.errors.map(function (e) { return e.message; }).filter(Boolean).join(" ")
              : "";
            var err = new Error(detail || "Something went wrong sending your message. Please try again in a moment.");
            err.fromService = !!detail;
            throw err;
          });
        }).catch(function (err) {
          var text = err && err.fromService
            ? err.message
            : "Could not send your message right now. Please try again in a moment.";
          setStatus(text, "err");
        }).then(function () {
          form.removeAttribute("data-sending");
          setBusy(false);
        });
      });
    }
    initReveals();
  }

  function initReveals() {
    var els = document.querySelectorAll(".reveal");
    if (!("IntersectionObserver" in window)) {
      els.forEach(function (el) { el.classList.add("in"); });
      return;
    }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add("in"); io.unobserve(en.target); }
      });
    }, { threshold: 0.12, rootMargin: "0px 0px -6% 0px" });
    els.forEach(function (el) { io.observe(el); });
  }

  function load() {
    document.documentElement.classList.add("js");
    var params = new URLSearchParams(location.search);
    var draft = null;
    try { draft = JSON.parse(localStorage.getItem("portfolio_draft_v1") || "null"); } catch (e) { draft = null; }
    if (draft) {
      /* A draft preview is a one-time view in this browser: consume the
         local draft now so reloading resets to the published design.
         A plain visit also clears any local draft without showing it.
         There is intentionally no banner message for either case. */
      try {
        localStorage.removeItem("portfolio_draft_v1");
        localStorage.removeItem("portfolio_draft_at_v1");
      } catch (e) {}
      if (params.get("draft") === "1") {
        applyTheme(draft.theme);
        render(draft);
        return;
      }
      draft = null;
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

/* Exposed for reference; the admin panel keeps its own synced copy. */
window.PORTFOLIO_PRESETS = {
  studio:   { label: "Dark tech (default)", bg: "#0B0E13", surface: "#12161E", surface2: "#1A2130", text: "#E8ECF1", muted: "#9AA5B5", accent: "#6C86E8", accent2: "#1A2130", line: "#232B38" },
  cyberdeck:{ label: "Cyberdeck Hardware (preview)", bg: "#17181C", surface: "#1F2126", surface2: "#26282E", text: "#E8E6DF", muted: "#8B8FA3", accent: "#FFB000", accent2: "#26282E", line: "#33363F" },
  terminal: { label: "Terminal Mono (preview)", bg: "#0A0A0A", surface: "#121212", surface2: "#1A1A1A", text: "#FFB000", muted: "#B07D10", accent: "#FFB000", accent2: "#1A1A1A", line: "#463300" },
  midnight: { label: "Midnight (dark)", bg: "#101418", surface: "#171D24", surface2: "#1E2731", text: "#ECEFF2", muted: "#9AA6B2", accent: "#D98E4A", accent2: "#7FB3A3", line: "#28313C" },
  forest:   { label: "Forest", bg: "#F2F5EF", surface: "#FFFFFF", surface2: "#E3EBDD", text: "#16211A", muted: "#5D6C60", accent: "#1D5C4D", accent2: "#B5501E", line: "#D8E0D2" },
  ocean:    { label: "Ocean", bg: "#F4F7F9", surface: "#FFFFFF", surface2: "#DFE9EF", text: "#13202A", muted: "#5A6B77", accent: "#1F618D", accent2: "#C26A2D", line: "#D6E1E8" },
  mono:     { label: "Minimal mono", bg: "#FFFFFF", surface: "#F6F6F6", surface2: "#EDEDED", text: "#111111", muted: "#666666", accent: "#111111", accent2: "#5A5A5A", line: "#E2E2E2" },
  rosewood: { label: "Rosewood", bg: "#FBF4F1", surface: "#FFFFFF", surface2: "#F5E4DC", text: "#2A1712", muted: "#7A5E55", accent: "#9C3B2E", accent2: "#5F6F52", line: "#EBD8D0" }
};
