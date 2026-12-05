/* ==========================================================================
   main.js - page logic for the Amazon-Style E-Commerce Sales Dashboard (Part C)

   What this file does:
     1. Loads /api/filter-options and fills the three filters (Date range, Country, Category).
     2. Calls the Flask API with the current filters and fills the six KPI cards.
     3. Calls the API for each chart and passes the JSON to renderChart1 ... renderChart6
        (written by member B in static/js/charts/chartN.js).
     4. Runs the two toggles (Chart 4: Products / Brands, Chart 6: Order status / Payment method)
        and the Reset button.

   There is no cross-filtering: clicking a chart does nothing. Only the three dropdown filters
   and the two toggles change what is shown.
   Load order in index.html: amCharts, chart_common.js, chart1.js ... chart6.js, then this file.
   ========================================================================== */
(function () {
  "use strict";

  /* ---------- current state of the page ---------- */
  var state = {
    country: "All",
    category: "All",
    view4: "products",   // Chart 4 toggle: "products" | "brands"
    view6: "status"      // Chart 6 toggle: "status"   | "payment"
  };
  var options = null;    // answer of /api/filter-options (countries, categories, date_min, date_max)
  var lastRequest = {};  // id of the newest request per chart, so a slow old answer cannot overwrite a newer one

  /* The six charts: which box, which endpoint, which function draws it, which toggle (if any) it has. */
  var CHARTS = [
    { n: 1, endpoint: "/api/revenue-by-country" },
    { n: 2, endpoint: "/api/monthly-revenue" },
    { n: 3, endpoint: "/api/category-performance" },
    { n: 4, endpoint: "/api/top-products", view: function () { return state.view4; } },
    { n: 5, endpoint: "/api/discount-rate" },
    { n: 6, endpoint: "/api/status-payment", view: function () { return state.view6; } }
  ];

  var MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

  /* ---------- small helpers ---------- */
  function $(id) { return document.getElementById(id); }

  function pad2(n) { return (n < 10 ? "0" : "") + n; }

  // "2023-05" -> "May 2023"
  function monthLabel(ym) { return MONTHS[parseInt(ym.slice(5, 7), 10) - 1] + " " + ym.slice(0, 4); }

  // last day of a month: "2024-02" -> "2024-02-29"
  function lastDayOf(ym) {
    var y = parseInt(ym.slice(0, 4), 10), m = parseInt(ym.slice(5, 7), 10);
    return ym + "-" + pad2(new Date(Date.UTC(y, m, 0)).getUTCDate());
  }

  function money(v) {                       // $91.83M, $918.26 or $0
    if (v >= 1e6) { return "$" + (v / 1e6).toFixed(2) + "M"; }
    return "$" + v.toLocaleString("en-US", { maximumFractionDigits: 2 });
  }
  function moneyFull(v) { return "$" + v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function intFmt(v) { return Math.round(v).toLocaleString("en-US"); }

  // GET a JSON endpoint. Fails with a readable message (server error text, or "cannot reach the server").
  function getJSON(url) {
    return fetch(url).then(function (res) {
      return res.json().catch(function () { return {}; }).then(function (body) {
        if (!res.ok) { throw new Error(body.error || "The server answered with an error (" + res.status + ")."); }
        return body;
      });
    }, function () {
      throw new Error("Cannot reach the server. Check that app.py is running.");
    });
  }

  /* ---------- status line (loading text, "no orders", errors) ---------- */
  function setStatus(text, isError) {
    var box = $("status-msg");
    if (!text) { box.hidden = true; box.textContent = ""; return; }
    box.hidden = false;
    box.textContent = text;
    box.className = "msg" + (isError ? " error" : "");
  }

  /* ---------- filters ---------- */

  // Reads the dropdowns and returns the values the API expects.
  function readFilters() {
    var from = $("f-from").value, to = $("f-to").value;       // "YYYY-MM"
    return {
      dateFrom: from + "-01",
      dateTo: (to === options.lastMonth) ? options.date_max : lastDayOf(to),
      country: $("f-country").value,
      category: $("f-category").value
    };
  }

  function fillSelect(select, items) {      // items: [[value, label], ...]
    select.innerHTML = "";
    items.forEach(function (it) {
      var o = document.createElement("option");
      o.value = it[0];
      o.textContent = it[1];
      select.appendChild(o);
    });
  }

  function buildFilters(opt) {
    // every month between date_min and date_max, for the two Date range dropdowns
    var months = [];
    var y = parseInt(opt.date_min.slice(0, 4), 10), m = parseInt(opt.date_min.slice(5, 7), 10);
    var endY = parseInt(opt.date_max.slice(0, 4), 10), endM = parseInt(opt.date_max.slice(5, 7), 10);
    while (y < endY || (y === endY && m <= endM)) {
      var ym = y + "-" + pad2(m);
      months.push([ym, monthLabel(ym)]);
      m += 1;
      if (m > 12) { m = 1; y += 1; }
    }
    opt.firstMonth = months[0][0];
    opt.lastMonth = months[months.length - 1][0];

    fillSelect($("f-from"), months);
    fillSelect($("f-to"), months);
    fillSelect($("f-country"), [["All", "All countries"]].concat(opt.countries.map(function (c) { return [c, c]; })));
    fillSelect($("f-category"), [["All", "All categories"]].concat(opt.categories.map(function (c) { return [c, c]; })));
    setFilterDefaults();
  }

  function setFilterDefaults() {
    $("f-from").value = options.firstMonth;
    $("f-to").value = options.lastMonth;
    $("f-country").value = "All";
    $("f-category").value = "All";
  }

  // The "from" month can never be after the "to" month: the one the user did not touch follows.
  function keepDateOrder(changedId) {
    var from = $("f-from"), to = $("f-to");
    if (from.value > to.value) {              // "YYYY-MM" strings compare correctly
      if (changedId === "f-from") { to.value = from.value; } else { from.value = to.value; }
    }
  }

  function updateSummary(f) {
    $("filter-summary").textContent = "Showing " + monthLabel($("f-from").value) + " – " + monthLabel($("f-to").value) +
      " · " + (f.country === "All" ? "All countries" : f.country) +
      " · " + (f.category === "All" ? "All categories" : f.category);
  }

  /* ---------- API calls ---------- */

  function queryString(f, view) {
    var p = new URLSearchParams();
    if (view) { p.set("view", view); }
    p.set("date_from", f.dateFrom);
    p.set("date_to", f.dateTo);
    p.set("country", f.country);
    p.set("category", f.category);
    return p.toString();
  }

  // Removes the old amCharts objects inside a box (used before showing an error message).
  function disposeCharts(host) {
    if (typeof am5 === "undefined" || !am5.registry) { return; }
    am5.registry.rootElements.slice().forEach(function (r) { if (host.contains(r.dom)) { r.dispose(); } });
  }

  function showChartError(box, text) {
    disposeCharts(box);
    box.innerHTML = "";
    var d = document.createElement("div");
    d.className = "chart-error";
    d.textContent = text;
    box.appendChild(d);
  }

  // KPI cards
  function renderKpis(k) {
    var none = k.orders === 0;
    var cells = {
      total_revenue: [money(k.total_revenue), moneyFull(k.total_revenue)],
      orders: [intFmt(k.orders), intFmt(k.orders)],
      units_sold: [intFmt(k.units_sold), intFmt(k.units_sold)],
      avg_order_value: [none ? "–" : moneyFull(k.avg_order_value), ""],
      total_discount: [money(k.total_discount), moneyFull(k.total_discount)],
      return_rate: [none ? "–" : k.return_rate.toFixed(2) + "%", ""]
    };
    Object.keys(cells).forEach(function (key) {
      var el = $("kpi-" + key);
      el.textContent = cells[key][0];
      el.title = cells[key][1];            // hover shows the exact value
    });
  }

  function loadKpis(f) {
    var id = (lastRequest.kpis = (lastRequest.kpis || 0) + 1);
    $("kpis").classList.add("is-loading");
    return getJSON("/api/kpis?" + queryString(f)).then(function (k) {
      if (id !== lastRequest.kpis) { return null; }
      renderKpis(k);
      return k;
    }).catch(function (err) {
      if (id === lastRequest.kpis) { setStatus(err.message, true); }
      return null;
    }).then(function (k) {
      if (id === lastRequest.kpis) { $("kpis").classList.remove("is-loading"); }
      return k;
    });
  }

  // One chart: ask the API, then call renderChartN(containerId, data, opts).
  function loadChart(c, f) {
    var key = "chart" + c.n;
    var box = $(key), card = $(key + "-card");
    var view = c.view ? c.view() : "";
    var id = (lastRequest[key] = (lastRequest[key] || 0) + 1);
    card.classList.add("is-loading");

    return getJSON(c.endpoint + "?" + queryString(f, view)).then(function (data) {
      if (id !== lastRequest[key]) { return; }                    // a newer request exists
      var draw = window["renderChart" + c.n];
      if (typeof draw !== "function") { throw new Error("renderChart" + c.n + " is not loaded (check chart" + c.n + ".js)."); }
      var opts = { dateFrom: f.dateFrom, dateTo: f.dateTo, country: f.country, category: f.category };
      if (view) { opts.view = view; }
      draw(key, data, opts);
    }).catch(function (err) {
      if (id !== lastRequest[key]) { return; }
      showChartError(box, "This chart could not be shown. " + err.message);
      setStatus(err.message, true);                               // one failing chart never stops the others
    }).then(function () {
      if (id === lastRequest[key]) { card.classList.remove("is-loading"); }
    });
  }

  // Filter change: refresh the KPI cards and all six charts.
  function refreshAll() {
    if (!options) { return; }                                     // filters not loaded yet
    var f = readFilters();
    updateSummary(f);
    setStatus("");
    loadKpis(f).then(function (k) {
      if (k && k.orders === 0) { setStatus("No orders match these filters. Widen the date range or press Reset.", false); }
    });
    CHARTS.forEach(function (c) { loadChart(c, f); });
  }

  /* ---------- toggles (Chart 4 and Chart 6) ---------- */
  function setupToggle(boxId, stateKey, chart) {
    var buttons = $(boxId).querySelectorAll("button");
    Array.prototype.forEach.call(buttons, function (b) {
      b.addEventListener("click", function () {
        var v = b.getAttribute("data-view");
        if (!options || state[stateKey] === v) { return; }
        state[stateKey] = v;
        Array.prototype.forEach.call(buttons, function (x) {
          x.setAttribute("aria-pressed", x === b ? "true" : "false");
        });
        loadChart(chart, readFilters());                          // only this chart is redrawn
      });
    });
  }

  /* ---------- start ---------- */
  function init() {
    setupToggle("toggle4", "view4", CHARTS[3]);
    setupToggle("toggle6", "view6", CHARTS[5]);

    ["f-from", "f-to", "f-country", "f-category"].forEach(function (id) {
      $(id).addEventListener("change", function () { keepDateOrder(id); refreshAll(); });
    });
    $("f-reset").addEventListener("click", function () { setFilterDefaults(); refreshAll(); });

    getJSON("/api/filter-options").then(function (opt) {
      options = opt;
      buildFilters(opt);
      $("source-line").textContent = "Source: Amazon.csv · " + opt.date_min + " to " + opt.date_max + " · USD";
      refreshAll();
    }).catch(function (err) {
      $("filter-summary").textContent = "The filters could not be loaded.";
      setStatus(err.message, true);
    });
  }

  init();
})();
