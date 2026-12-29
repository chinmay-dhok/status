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
              el("a", { class: "svc-name", href: s.url, target: "_blank", rel: "noopener noreferrer", text: s.name }),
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

  fetch("./data/status.json", { cache: "no-store" })
    .then((r) => {
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return r.json();
    })
    .then(render)
    .catch(() => {
      const title = document.getElementById("overall-title");
      if (title) title.textContent = "Unable to load status feed";
    });
})();
