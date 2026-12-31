/* chinmaydhok.com Status Dashboard — Strict CSP (Zero innerHTML) */
(function () {
  "use strict";

  const THEME_KEY = "cd_status_theme";

  function applyTheme(mode) {
    const valid = mode === "light" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", valid);
    try { localStorage.setItem(THEME_KEY, valid); } catch {}
  }

  function formatIst(iso) {
    if (!iso) return "—";
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return `${new Intl.DateTimeFormat("en-IN", {
      timeZone: "Asia/Kolkata",
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    }).format(d)} IST`;
  }

  function el(tag, attrs, ...children) {
    const node = document.createElement(tag);
    if (attrs) {
      for (const [k, v] of Object.entries(attrs)) {
        if (v === null || v === undefined || v === false) continue;
        if (k === "class") node.className = String(v);
        else if (k === "text") node.textContent = String(v);
        else node.setAttribute(k, String(v));
      }
    }
    for (const c of children.flat()) {
      if (c === null || c === undefined || c === false) continue;
      node.appendChild(typeof c === "string" ? document.createTextNode(c) : c);
    }
    return node;
  }

  const isStandaloneApp = () =>
    window.matchMedia("(display-mode: standalone)").matches ||
    window.navigator.standalone === true ||
    /ChinmayOSAndroid/i.test(navigator.userAgent);
  const isEcoMobileOrApp = () =>
    isStandaloneApp() || window.matchMedia("(max-width: 860px)").matches;
  const useBlank = (ext) => (ext && !isEcoMobileOrApp() ? "_blank" : null);

  function render(data) {
    const services = Array.isArray(data.services) ? data.services : [];
    const upCount = services.filter((s) => s.up).length;
    const total = services.length;
    const ring = document.getElementById("overall-ring");
    const title = document.getElementById("overall-title");
    const meta = document.getElementById("overall-meta");

    if (ring) {
      ring.classList.remove("is-degraded", "is-down");
      if (upCount === 0 && total > 0) ring.classList.add("is-down");
      else if (upCount < total) ring.classList.add("is-degraded");
    }
    if (title) {
      title.textContent =
        total === 0 ? "No endpoints configured" :
        upCount === total ? "All systems operational" :
        upCount === 0 ? "Major outage detected" :
        `Degraded performance (${upCount}/${total} up)`;
    }
    if (meta) {
      meta.textContent = `Monitoring ${total} production endpoints across Cloudflare Pages, Workers & GCP Cloud Run.`;
    }

    const latencies = services.filter((s) => typeof s.latencyMs === "number" && s.latencyMs > 0).map((s) => s.latencyMs);
    const avgLat = latencies.length ? Math.round(latencies.reduce((a, b) => a + b, 0) / latencies.length) : 0;
    const uptimes = services.map((s) => (typeof s.uptimePct === "number" ? s.uptimePct : s.up ? 100 : 0));
    const avgPct = uptimes.length ? (uptimes.reduce((a, b) => a + b, 0) / uptimes.length).toFixed(2) : "—";

    const kUp = document.getElementById("kpi-up");
    const kLat = document.getElementById("kpi-lat");
    const kPct = document.getElementById("kpi-pct");
    const last = document.getElementById("last-checked");
    if (kUp) kUp.textContent = `${upCount} / ${total}`;
    if (kLat) kLat.textContent = avgLat ? `${avgLat} ms` : "—";
    if (kPct) kPct.textContent = avgPct === "—" ? "—" : `${avgPct}%`;
    if (last) last.textContent = `Updated: ${formatIst(data.updatedAt)}`;

    const host = document.getElementById("services-list");
    if (!host) return;
    host.replaceChildren(
      ...services.map((s) => {
        const hist = Array.isArray(s.history) ? s.history.slice(-36) : [];
        const padCount = Math.max(0, 36 - hist.length);
        const bars = [];
        for (let i = 0; i < padCount; i += 1) {
          bars.push(el("span", { class: "bar", title: "No data yet" }));
        }
        hist.forEach((h) => {
          bars.push(el("span", {
            class: `bar ${h.up ? "up" : "down"}`,
            title: `${h.up ? "UP" : "DOWN"} · HTTP ${h.code || 0} · ${h.ms || 0}ms · ${formatIst(h.ts)}`,
          }));
        });

        const badgeClass = s.up ? "badge badge-up" : "badge badge-down";
        const badgeText = s.up ? `Operational · ${s.statusCode}` : `Down · ${s.statusCode || "ERR"}`;

        return el("article", { class: "service-card" },
          el("div", { class: "svc-top" },
            el("div", { class: "svc-title" },
              el("a", { class: "svc-name", href: s.url, target: useBlank(true), rel: "noopener noreferrer", text: s.name }),
              el("span", { class: "svc-url", text: s.url })
            ),
            el("div", { class: "svc-stats" },
              el("span", { class: "svc-metric", text: `${s.latencyMs || 0} ms` }),
              el("span", { class: "svc-metric", text: `${typeof s.uptimePct === "number" ? s.uptimePct.toFixed(2) : "—"}%` }),
              el("span", { class: badgeClass, text: badgeText })
            )
          ),
          el("div", { class: "bars", "aria-label": `${s.name} recent uptime history` }, bars)
        );
      })
    );
  }

  try {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved) applyTheme(saved);
  } catch {}

  document.getElementById("theme-toggle")?.addEventListener("click", () => {
    const cur = document.documentElement.getAttribute("data-theme") === "light" ? "dark" : "light";
    applyTheme(cur);
  });

  const LIVE_STATUS_URL = `https://raw.githubusercontent.com/chinmay-dhok/status/status-data/data/status.json?t=${Date.now()}`;
  const isLocalHost = ["127.0.0.1", "localhost"].includes(window.location.hostname);

  const loadStatus = async () => {
    const urls = isLocalHost ? ["./data/status.json"] : [LIVE_STATUS_URL, "./data/status.json"];
    for (const url of urls) {
      try {
        const res = await fetch(url, { cache: "no-store" });
        if (res.ok) return await res.json();
      } catch {}
    }
    throw new Error("All status feeds unavailable");
  };

  loadStatus()
    .then(render)
    .catch(() => {
      const title = document.getElementById("overall-title");
      if (title) title.textContent = "Unable to load status feed";
    });

  // Ecosystem App Switcher & Mobile Bottom Dock (Zero innerHTML)
  const SVG_NS = "http://www.w3.org/2000/svg";
  const ECO_ICONS = {
    grid: ["M4 4h4v4H4z", "M10 4h4v4h-4z", "M16 4h4v4h-4z", "M4 10h4v4H4z", "M10 10h4v4h-4z", "M16 10h4v4h-4z", "M4 16h4v4H4z", "M10 16h4v4h-4z", "M16 16h4v4h-4z"],
    globe: ["M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Z", "M2 12h20", "M12 2a15 15 0 0 1 4 10 15 15 0 0 1-4 10 15 15 0 0 1-4-10 15 15 0 0 1 4-10Z"],
    cloud: ["M17.5 19H7a5 5 0 1 1 1.4-9.8A6 6 0 0 1 20 11a4 4 0 0 1-2.5 8Z"],
    school: ["m2 10 10-5 10 5-10 5-10-5Z", "M6 12v5c3 3 9 3 12 0v-5"],
    pulse: ["M3 12h4l3-7 4 14 3-7h4"]
  };
  function makeSvgIcon(name, size) {
    const svg = document.createElementNS(SVG_NS, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("width", String(size));
    svg.setAttribute("height", String(size));
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", "1.9");
    svg.setAttribute("stroke-linecap", "round");
    svg.setAttribute("stroke-linejoin", "round");
    svg.setAttribute("aria-hidden", "true");
    (ECO_ICONS[name] || ECO_ICONS.globe).forEach((d) => {
      const p = document.createElementNS(SVG_NS, "path");
      p.setAttribute("d", d);
      svg.appendChild(p);
    });
    return svg;
  }

  // Strip target="_blank" on mobile/PWA/Android so static links open cleanly in-window
  if (isEcoMobileOrApp()) {
    document.querySelectorAll('a[target="_blank"]').forEach((a) => a.removeAttribute("target"));
  }

  const ecoWrap = document.getElementById("eco-switcher-wrap");
  const ecoBtn = document.getElementById("eco-switcher-btn");
  if (ecoWrap && ecoBtn) {
    const menu = el("div", { id: "eco-switcher-menu", class: "eco-menu", role: "menu", "aria-label": "Chinmay Ecosystem switcher" });
    menu.hidden = true;

    const head = el("div", { class: "eco-menu-head" },
      el("img", { src: "./icons/logo.svg", width: "18", height: "18", alt: "" }),
      "Chinmay Ecosystem"
    );
    const grid = el("div", { class: "eco-menu-grid" });
    [
      { label: "Chinmay OS", sub: "Launcher", href: "https://app.chinmaydhok.com/", icon: "grid", current: false, ext: true },
      { label: "Portfolio", sub: "Public", href: "https://chinmaydhok.com/", icon: "globe", current: false, ext: true },
      { label: "Chinmay Hub", sub: "Google SSO", href: "https://hub.chinmaydhok.com/", icon: "cloud", current: false, ext: true },
      { label: "Learning", sub: "Invite SSO", href: "https://learning.chinmaydhok.com/", icon: "school", current: false, ext: true },
      { label: "Live Status", sub: "Current", href: "/", icon: "pulse", current: true, ext: false }
    ].forEach((it) => {
      const a = el("a", {
        class: `eco-menu-tile${it.current ? " is-current" : ""}`,
        href: it.href,
        role: "menuitem",
        "aria-current": it.current ? "page" : null,
        target: useBlank(it.ext),
        rel: it.ext ? "noopener noreferrer" : null
      },
        el("span", { class: "eco-menu-ico" }, makeSvgIcon(it.icon, 16)),
        el("strong", { text: it.label }),
        el("span", { class: "eco-menu-sub", text: it.sub })
      );
      grid.appendChild(a);
    });
    menu.append(head, grid);
    ecoWrap.appendChild(menu);

    const getMenuItems = () => Array.from(menu.querySelectorAll('[role="menuitem"]'));
    const setOpen = (open, restore, focusPos = "first") => {
      menu.hidden = !open;
      ecoBtn.setAttribute("aria-expanded", String(open));
      if (open) {
        const items = getMenuItems();
        const target = focusPos === "last" ? items[items.length - 1] : items[0];
        if (target) window.setTimeout(() => target.focus(), 20);
      } else if (restore) {
        ecoBtn.focus();
      }
    };
    ecoBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      setOpen(menu.hidden, false);
    });
    ecoBtn.addEventListener("keydown", (e) => {
      if (e.key === "ArrowDown") {
        e.preventDefault();
        setOpen(true, false, "first");
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setOpen(true, false, "last");
      }
    });
    menu.addEventListener("keydown", (e) => {
      const items = getMenuItems();
      if (!items.length) return;
      const idx = items.indexOf(document.activeElement);
      if (e.key === "ArrowDown") {
        e.preventDefault();
        items[(idx + 1 + items.length) % items.length].focus();
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        items[(idx - 1 + items.length) % items.length].focus();
      } else if (e.key === "Home") {
        e.preventDefault();
        items[0].focus();
      } else if (e.key === "End") {
        e.preventDefault();
        items[items.length - 1].focus();
      } else if (e.key === "Tab") {
        if (e.shiftKey) {
          e.preventDefault();
          setOpen(false, true);
        } else {
          setOpen(false, false);
        }
      } else if (e.key === "Escape") {
        e.preventDefault();
        setOpen(false, true);
      }
    });
    document.addEventListener("click", (e) => {
      if (!menu.hidden && !ecoWrap.contains(e.target)) setOpen(false, false);
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !menu.hidden) setOpen(false, true);
    });
  }

  // Only show bottom eco-dock inside installed PWA or Android app (never regular mobile web)
  if (isStandaloneApp() && !document.getElementById("eco-dock")) {
    document.body.classList.add("has-eco-dock");
    const dock = el("nav", { id: "eco-dock", class: "eco-dock", "aria-label": "Ecosystem bottom navigation" });
    [
      { label: "App", href: "https://app.chinmaydhok.com/", icon: "grid", active: false, ext: true },
      { label: "Portfolio", href: "https://chinmaydhok.com/", icon: "globe", active: false, ext: true },
      { label: "Hub", href: "https://hub.chinmaydhok.com/", icon: "cloud", active: false, ext: true },
      { label: "Learning", href: "https://learning.chinmaydhok.com/", icon: "school", active: false, ext: true },
      { label: "Status", href: "/", icon: "pulse", active: true, ext: false }
    ].forEach((it) => {
      const a = el("a", {
        class: `eco-dock-item${it.active ? " is-active" : ""}`,
        href: it.href,
        "aria-current": it.active ? "page" : null,
        target: useBlank(it.ext),
        rel: it.ext ? "noopener noreferrer" : null
      }, makeSvgIcon(it.icon, 18), el("span", { text: it.label }));
      dock.appendChild(a);
    });
    document.body.appendChild(dock);
  }
})();
