/* Progressive enhancement for the EMS pages. Nothing here is required for a page to work:
   forms still post, links still link, tables still show every row without this file. */
(function () {
  "use strict";
  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };
  var reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* Top bar: shadow once scrolled, mobile menu */
  var bar = $(".topbar");
  if (bar) {
    var onScroll = function () { bar.classList.toggle("is-scrolled", window.scrollY > 4); };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
  }
  var toggle = $(".nav-toggle"), nav = $("#primary-nav");
  if (toggle && nav) {
    toggle.addEventListener("click", function () {
      var open = nav.classList.toggle("is-open");
      toggle.setAttribute("aria-expanded", open ? "true" : "false");
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && nav.classList.contains("is-open")) { nav.classList.remove("is-open"); toggle.setAttribute("aria-expanded", "false"); toggle.focus(); }
    });
  }

  /* Messages become toasts. Errors stay until closed; others fade after a few seconds. */
  var stack = $(".message-stack");
  if (stack) {
    stack.classList.add("has-toasts");
    $$(".message", stack).forEach(function (el) {
      var text = document.createElement("span");
      text.className = "toast-text";
      while (el.firstChild) text.appendChild(el.firstChild);
      var close = document.createElement("button");
      close.type = "button"; close.className = "toast-close"; close.setAttribute("aria-label", "Dismiss"); close.textContent = "×";
      el.appendChild(text); el.appendChild(close);
      var dismiss = function () {
        el.classList.add("is-leaving");
        setTimeout(function () { el.remove(); }, reduced ? 0 : 260);
      };
      close.addEventListener("click", dismiss);
      if (!/\b(error|warning)\b/.test(el.className)) setTimeout(dismiss, 6000);
    });
  }

  /* Searchable, sortable tables: <table data-table> */
  var SEARCH_ICON = '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="9" cy="9" r="6"/><path d="M14 14l4 4"/></svg>';
  function cellValue(row, i) {
    var c = row.cells[i];
    return c ? (c.getAttribute("data-sort") || c.textContent).trim() : "";
  }
  function asNumber(s) {
    var n = parseFloat(String(s).replace(/[,\s]/g, ""));
    return isNaN(n) ? null : n;
  }
  function enhanceTable(table) {
    var body = table.tBodies[0];
    if (!body) return;
    var rows = $$("tr", body).filter(function (r) { return !$("td.empty", r); });
    var wrap = table.closest(".pay-table-wrap") || table.parentNode;
    var tools = document.createElement("div");
    tools.className = "table-tools";
    var count = document.createElement("span");
    count.className = "table-count"; count.setAttribute("aria-live", "polite");
    var input = null;
    if (rows.length > 5 || table.hasAttribute("data-searchable")) {
      var box = document.createElement("label");
      box.className = "table-search";
      box.innerHTML = SEARCH_ICON + '<input type="search" placeholder="Search…" aria-label="Search this table"><kbd>/</kbd>';
      input = $("input", box);
      tools.appendChild(box);
    }
    tools.appendChild(count);
    if (rows.length) wrap.parentNode.insertBefore(tools, wrap);
    var none = document.createElement("div");
    none.className = "no-match"; none.hidden = true; none.textContent = "No rows match your search.";
    wrap.parentNode.insertBefore(none, wrap.nextSibling);

    var filters = {};
    function apply() {
      var q = input ? input.value.trim().toLowerCase() : "";
      var shown = 0;
      rows.forEach(function (r) {
        var ok = !q || r.textContent.toLowerCase().indexOf(q) !== -1;
        Object.keys(filters).forEach(function (k) { if (filters[k] && r.getAttribute("data-" + k) !== filters[k]) ok = false; });
        r.hidden = !ok;
        if (ok) shown++;
      });
      none.hidden = !(rows.length && shown === 0);
      count.textContent = rows.length ? (shown === rows.length ? rows.length + (rows.length === 1 ? " row" : " rows") : shown + " of " + rows.length + " rows") : "";
    }
    if (input) input.addEventListener("input", apply);
    table.addEventListener("ems:filter", function (e) { filters[e.detail.key] = e.detail.value; apply(); });

    $$("thead th", table).forEach(function (th, i) {
      if (!th.textContent.trim() || th.hasAttribute("data-nosort")) return;
      th.setAttribute("data-sortable", ""); th.tabIndex = 0; th.setAttribute("role", "columnheader");
      var go = function () {
        var dir = th.getAttribute("aria-sort") === "ascending" ? "descending" : "ascending";
        $$("thead th", table).forEach(function (o) { o.removeAttribute("aria-sort"); });
        th.setAttribute("aria-sort", dir);
        var mult = dir === "ascending" ? 1 : -1;
        rows.slice().sort(function (a, b) {
          var x = cellValue(a, i), y = cellValue(b, i), nx = asNumber(x), ny = asNumber(y);
          if (nx !== null && ny !== null) return (nx - ny) * mult;
          return x.localeCompare(y, undefined, { numeric: true, sensitivity: "base" }) * mult;
        }).forEach(function (r) { body.appendChild(r); });
      };
      th.addEventListener("click", go);
      th.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); go(); } });
    });
    apply();
  }
  $$("table[data-table]").forEach(enhanceTable);

  /* "/" jumps to the first table search; Escape clears it */
  document.addEventListener("keydown", function (e) {
    var tag = (e.target.tagName || "").toLowerCase();
    if (e.key === "/" && !e.metaKey && !e.ctrlKey && tag !== "input" && tag !== "textarea" && tag !== "select") {
      var s = $(".table-search input");
      if (s) { e.preventDefault(); s.focus(); }
    } else if (e.key === "Escape" && e.target.matches && e.target.matches(".table-search input")) {
      e.target.value = ""; e.target.dispatchEvent(new Event("input")); e.target.blur();
    }
  });

  /* Filter chips: <div data-filter-for="#table-id" data-filter-key="status"> with buttons data-value */
  $$("[data-filter-for]").forEach(function (group) {
    var table = $(group.getAttribute("data-filter-for"));
    if (!table) return;
    var key = group.getAttribute("data-filter-key");
    $$("button", group).forEach(function (btn) {
      btn.addEventListener("click", function () {
        $$("button", group).forEach(function (b) { b.setAttribute("aria-pressed", b === btn ? "true" : "false"); });
        table.dispatchEvent(new CustomEvent("ems:filter", { detail: { key: key, value: btn.getAttribute("data-value") } }));
      });
    });
  });

  /* Confirm dialogs: <form data-confirm="Message" data-confirm-title="Title" data-confirm-action="Label"> */
  var hasDialog = typeof HTMLDialogElement === "function";
  function ask(opts, done) {
    var d = document.createElement("dialog");
    d.className = "confirm"; d.setAttribute("aria-labelledby", "confirm-title");
    d.innerHTML = '<form method="dialog"><div class="confirm-body"><h3 id="confirm-title"></h3><p></p></div>' +
      '<div class="confirm-actions"><button class="button-secondary" value="cancel">Cancel</button>' +
      '<button class="button-primary" value="ok" autofocus></button></div></form>';
    $("h3", d).textContent = opts.title; $("p", d).textContent = opts.message;
    var ok = $("button[value=ok]", d);
    ok.textContent = opts.action;
    if (opts.danger) { ok.className = "button-danger"; }
    d.addEventListener("close", function () { var v = d.returnValue; d.remove(); if (v === "ok") done(); });
    document.body.appendChild(d);
    d.showModal();
  }
  $$("form[data-confirm]").forEach(function (form) {
    var confirmed = false;
    form.addEventListener("submit", function (e) {
      if (confirmed || !hasDialog) return;
      if (!form.checkValidity()) return; // let the browser explain what is missing first
      e.preventDefault();
      ask({
        title: form.getAttribute("data-confirm-title") || "Are you sure?",
        message: form.getAttribute("data-confirm"),
        action: form.getAttribute("data-confirm-action") || "Confirm",
        danger: form.hasAttribute("data-confirm-danger")
      }, function () { confirmed = true; if (form.requestSubmit) form.requestSubmit(); else form.submit(); });
    });
  });

  /* Stop double submits and show progress */
  document.addEventListener("submit", function (e) {
    var form = e.target;
    if (e.defaultPrevented || !form.matches || !form.matches("form")) return;
    if (form.hasAttribute("data-no-loading")) return;
    if (form.dataset.sent) { e.preventDefault(); return; }
    form.dataset.sent = "1";
    var btn = (e.submitter && e.submitter.form === form) ? e.submitter : $("button[type=submit], button:not([type])", form);
    if (btn) btn.classList.add("is-loading");
  });
  window.addEventListener("pageshow", function () {
    $$("form[data-sent]").forEach(function (f) { delete f.dataset.sent; });
    $$(".is-loading").forEach(function (b) { b.classList.remove("is-loading"); });
  });

  /* Date range: end follows start and can never be before it */
  $$("[data-date-start]").forEach(function (start) {
    var end = $(start.getAttribute("data-date-start"));
    if (!end) return;
    start.addEventListener("change", function () {
      end.min = start.value;
      if (start.value && (!end.value || end.value < start.value)) end.value = start.value;
    });
  });

  /* Sensible defaults: year/month fields start on the current month */
  var now = new Date();
  $$("[data-default-year]").forEach(function (el) { if (!el.value) el.value = now.getFullYear(); });
  $$("[data-default-month]").forEach(function (el) { if (!el.value) el.value = now.getMonth() + 1; });

  /* Progress bars */
  $$(".bar[data-value]").forEach(function (bar) {
    var v = parseFloat(bar.getAttribute("data-value")), t = parseFloat(bar.getAttribute("data-total"));
    var pct = t > 0 ? Math.max(0, Math.min(100, (v / t) * 100)) : 0;
    bar.firstElementChild && bar.firstElementChild.style.setProperty("--w", pct + "%");
    if (pct < 20) bar.classList.add("is-low");
  });

  /* File drop zone: <label class="dropzone" data-dropzone data-max-mb="2"> with an input[type=file] inside */
  $$("[data-dropzone]").forEach(function (zone) {
    var input = $("input[type=file]", zone), info = $(zone.getAttribute("data-dropzone-info") || ".dropzone-file", zone.parentNode);
    var max = parseFloat(zone.getAttribute("data-max-mb") || "2") * 1024 * 1024;
    function show() {
      var f = input.files && input.files[0];
      if (!info) return;
      if (!f) { info.className = "dropzone-file"; return; }
      var size = f.size < 1024 * 1024 ? Math.max(1, Math.round(f.size / 1024)) + " KB" : (f.size / 1048576).toFixed(1) + " MB";
      var bad = f.size > max;
      info.className = "dropzone-file is-shown" + (bad ? " is-bad" : "");
      info.textContent = bad ? f.name + " is too large (" + size + "). The limit is " + (max / 1048576) + " MB." : "✓ " + f.name + " · " + size;
      input.setCustomValidity(bad ? "File too large" : "");
    }
    input.addEventListener("change", show);
    ["dragenter", "dragover"].forEach(function (n) { zone.addEventListener(n, function (e) { e.preventDefault(); zone.classList.add("is-over"); }); });
    ["dragleave", "drop"].forEach(function (n) { zone.addEventListener(n, function (e) { e.preventDefault(); zone.classList.remove("is-over"); }); });
    zone.addEventListener("drop", function (e) {
      if (e.dataTransfer && e.dataTransfer.files.length) { input.files = e.dataTransfer.files; show(); }
    });
  });


  /* Show/hide for password fields on the sign-in and password pages */
  $$(".stacked-form input[type=password]").forEach(function (input) {
    var wrap = document.createElement("div");
    wrap.className = "password-wrap";
    input.parentNode.insertBefore(wrap, input);
    wrap.appendChild(input);
    var btn = document.createElement("button");
    btn.type = "button"; btn.className = "password-toggle"; btn.textContent = "Show";
    btn.setAttribute("aria-label", "Show password"); btn.setAttribute("aria-pressed", "false");
    btn.addEventListener("click", function () {
      var show = input.type === "password";
      input.type = show ? "text" : "password";
      btn.textContent = show ? "Hide" : "Show";
      btn.setAttribute("aria-label", show ? "Hide password" : "Show password");
      btn.setAttribute("aria-pressed", show ? "true" : "false");
    });
    wrap.appendChild(btn);
  });

  /* Count-up for headline numbers: <strong data-count="12"> */
  if (!reduced) {
    $$("[data-count]").forEach(function (el) {
      var target = parseInt(el.getAttribute("data-count"), 10);
      if (isNaN(target) || target < 2) return;
      var start = null;
      (function step(ts) {
        if (start === null) start = ts;
        var p = Math.min(1, (ts - start) / 600);
        el.textContent = Math.round(target * (1 - Math.pow(1 - p, 3)));
        if (p < 1) requestAnimationFrame(step);
      })(performance.now());
    });
  }
})();
