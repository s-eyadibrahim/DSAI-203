/* ==========================================================================
   chart_common.js  -  shared helpers for chart1.js ... chart6.js (amCharts 5)
   Load this file BEFORE the chart files.
   ========================================================================== */
var ChartKit = (function () {

  // One blue for "the element the title is about", quiet grey for the rest.
  // Every category keeps the same color in every chart (Part B, shared design rules).
  var COLORS = {
    blue: "#2B79D6", grey: "#C4C4B8", text: "#1F2937", muted: "#6B7280", avg: "#9CA3AF",
    status: {
      "Delivered": "#4A90E2", "Shipped": "#B9D3F2", "Pending": "#D9D9D2",
      "Returned": "#F2C14E", "Cancelled": "#D9706F"
    },
    payment: {
      "Credit Card": "#4A90E2", "Debit Card": "#F2A07B", "UPI": "#6FCFAE",
      "Amazon Pay": "#6B7FA6", "Net Banking": "#E58FB2", "Cash on Delivery": "#5DAA5F"
    },
    fallback: ["#4A90E2", "#F2A07B", "#6FCFAE", "#6B7FA6", "#E58FB2", "#5DAA5F", "#B9D3F2", "#F2C14E"]
  };

  var MONTH_NAMES = ["January", "February", "March", "April", "May", "June", "July",
                     "August", "September", "October", "November", "December"];
  var WORDS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];

  /* ---------- number / text formatting ---------- */
  function money(v)  { return "$" + (v / 1e6).toFixed(1) + "M"; }     // $64.3M
  function money2(v) { return "$" + (v / 1e6).toFixed(2) + "M"; }     // $1.94M
  function pct(v, d) { return v.toFixed(d === undefined ? 1 : d) + "%"; }
  function intFmt(n) { return Math.round(n).toLocaleString("en-US"); } // 50,696
  function numWord(n) { return n <= 10 ? WORDS[n] : String(n); }
  function period(o) { return (o && o.dateFrom && o.dateTo) ? o.dateFrom + " to " + o.dateTo : ""; }

  /* ---------- colors ---------- */
  function colorFor(view, label, index) {
    var map = view === "payment" ? COLORS.payment : COLORS.status;
    return map[label] || COLORS.fallback[index % COLORS.fallback.length];
  }
  // white text on dark fills, dark text on light fills
  function textOn(hex) {
    var r = parseInt(hex.substr(1, 2), 16), g = parseInt(hex.substr(3, 2), 16), b = parseInt(hex.substr(5, 2), 16);
    return (0.299 * r + 0.587 * g + 0.114 * b) < 150 ? "#FFFFFF" : COLORS.text;
  }

  /* ---------- DOM ---------- */
  function el(tag, css, text) {
    var e = document.createElement(tag);
    if (css) { e.style.cssText = css; }
    if (text) { e.textContent = text; }
    return e;
  }

  // Dispose old amCharts roots that live inside this container, so re-rendering after a filter change does not leak memory.
  function disposeIn(host) {
    if (typeof am5 === "undefined" || !am5.registry) { return; }
    var roots = am5.registry.rootElements.slice();
    for (var i = 0; i < roots.length; i++) {
      if (host.contains(roots[i].dom)) { roots[i].dispose(); }
    }
  }

  /* mount(containerId, {height, panels:["Left title","Right title"]})
     Builds:  subtitle (2 lines)  +  chart area (1 or 2 panels)  +  source line.
     Returns {ids, setSubtitle, setSource, empty}. */
  function mount(containerId, o) {
    o = o || {};
    var host = document.getElementById(containerId);
    if (!host) { throw new Error("Container not found: " + containerId); }
    disposeIn(host);
    host.innerHTML = "";

    var sub1 = el("div", "font-size:14px;font-weight:600;color:" + COLORS.text + ";margin:0 0 2px 0;");
    sub1.className = "chart-subtitle";
    var sub2 = el("div", "font-size:12px;color:" + COLORS.muted + ";margin:0 0 8px 0;");
    sub2.className = "chart-subtitle-2";
    var body = el("div", "width:100%;display:flex;gap:16px;");
    body.className = "chart-body";
    var src = el("div", "font-size:11px;color:" + COLORS.muted + ";margin-top:6px;");
    src.className = "chart-source";
    host.appendChild(sub1); host.appendChild(sub2); host.appendChild(body); host.appendChild(src);

    var H = o.height || 300, ids = [];
    var titles = o.panels || [null];
    for (var i = 0; i < titles.length; i++) {
      var wrap = el("div", "flex:1 1 0;min-width:0;");
      var h = H;
      if (titles[i]) {
        wrap.appendChild(el("div", "font-size:12px;color:" + COLORS.muted + ";height:20px;", titles[i]));
        h = H - 20;
      }
      var id = containerId + "-p" + i;
      var area = el("div", "width:100%;height:" + h + "px;");
      area.id = id;
      wrap.appendChild(area);
      body.appendChild(wrap);
      ids.push(id);
    }
    return {
      ids: ids,
      setSubtitle: function (a, b) { sub1.textContent = a || ""; sub2.textContent = b || ""; },
      setSource: function (t) { src.textContent = t || ""; },
      empty: function () {
        for (var k = 0; k < ids.length; k++) {
          var d = document.getElementById(ids[k]);
          d.style.cssText += "display:flex;align-items:center;justify-content:center;color:" + COLORS.muted + ";font-size:13px;";
          d.textContent = "No data for the selected filters";
        }
      }
    };
  }

  function makeRoot(divId) {
    var root = am5.Root.new(divId);
    root.setThemes([am5themes_Animated.new(root)]);
    root.interfaceColors.set("text", am5.color(COLORS.text));
    return root;
  }

  /* ---------- horizontal bar chart (used by charts 1, 3 and 4) ----------
     items: [{name, value, label, color, tip}]  (already sorted, top first)
     o:     {axisTitle, showNames}                                          */
  function hbar(root, items, o) {
    o = o || {};
    var chart = root.container.children.push(am5xy.XYChart.new(root, {
      panX: false, panY: false, wheelX: "none", wheelY: "none",
      layout: root.verticalLayout, paddingLeft: 0, paddingRight: 8
    }));

    var yR = am5xy.AxisRendererY.new(root, { inversed: true, minGridDistance: 14, cellStartLocation: 0.12, cellEndLocation: 0.88 });
    yR.grid.template.set("strokeOpacity", 0);
    yR.labels.template.setAll({ fontSize: 12, fill: am5.color(COLORS.text) });
    if (o.showNames === false) { yR.labels.template.set("forceHidden", true); }
    var yAxis = chart.yAxes.push(am5xy.CategoryAxis.new(root, { categoryField: "name", renderer: yR }));

    var maxVal = 0;
    for (var i = 0; i < items.length; i++) { if (items[i].value > maxVal) { maxVal = items[i].value; } }
    var xR = am5xy.AxisRendererX.new(root, { minGridDistance: 70 });
    xR.grid.template.set("strokeOpacity", 0);                       // no dense gridlines
    xR.labels.template.setAll({ fontSize: 11, fill: am5.color(COLORS.muted) });
    var xAxis = chart.xAxes.push(am5xy.ValueAxis.new(root, {
      min: 0,                                                        // numeric axis starts at zero
      extraMax: 0.2,                                                 // room for the value label at the end of the bar
      renderer: xR,
      numberFormat: maxVal < 5 ? "#.0" : "#,###"
    }));
    if (o.axisTitle) {
      xAxis.children.push(am5.Label.new(root, { text: o.axisTitle, x: am5.p50, centerX: am5.p50, fontSize: 11, fill: am5.color(COLORS.muted) }));
    }

    var series = chart.series.push(am5xy.ColumnSeries.new(root, {
      xAxis: xAxis, yAxis: yAxis, valueXField: "value", categoryYField: "name"
    }));
    series.columns.template.setAll({ cornerRadiusTR: 3, cornerRadiusBR: 3, strokeOpacity: 0, tooltipText: "{tip}" });
    series.columns.template.adapters.add("fill", function (fill, target) {
      var d = target.dataItem && target.dataItem.dataContext;
      return d ? am5.color(d.color) : fill;
    });
    // value printed on every bar
    series.bullets.push(function () {
      return am5.Bullet.new(root, {
        locationX: 1,
        sprite: am5.Label.new(root, { text: "{label}", populateText: true, centerY: am5.p50, centerX: am5.p0, dx: 6, fontSize: 12, fill: am5.color(COLORS.text) })
      });
    });
    yAxis.data.setAll(items);
    series.data.setAll(items);
    series.appear(500);
    return chart;
  }

  return {
    COLORS: COLORS, MONTH_NAMES: MONTH_NAMES,
    money: money, money2: money2, pct: pct, intFmt: intFmt, numWord: numWord, period: period,
    colorFor: colorFor, textOn: textOn, mount: mount, makeRoot: makeRoot, hbar: hbar
  };
})();
