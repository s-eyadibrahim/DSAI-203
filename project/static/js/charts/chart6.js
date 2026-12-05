/* ==========================================================================
   Chart 6 - Order status and payment methods by country (Q6 + Q7)
   endpoint: /api/status-payment?view=status|payment
   data : {view, categories:[...], data:[{country, orders, values:{label: percent}}]}
   opts : {view, country, dateFrom, dateTo, height}
   100% stacked horizontal bars, one per country. The Order status / Payment method
   toggle lives in the page: it calls the API with the other view and calls
   renderChart6 again. The Country filter keeps every bar and outlines the selected one.
   ========================================================================== */

function chart6Prepare(resp, opts) {
  opts = opts || {};
  resp = resp || { view: "status", categories: [], data: [] };
  var view = resp.view === "payment" ? "payment" : "status";
  var cats = resp.categories || [], rows = resp.data || [], pts = [], i, j;

  for (i = 0; i < rows.length; i++) {
    var pt = { country: rows[i].country, orders: rows[i].orders, full: 100, rc: 0, rcText: "" };
    for (j = 0; j < cats.length; j++) { pt["c" + j] = rows[i].values[cats[j]] || 0; }
    pt.rc = (rows[i].values["Returned"] || 0) + (rows[i].values["Cancelled"] || 0);
    pt.rcText = ChartKit.pct(pt.rc) + new Array(i + 1).join("\u200B");   // zero-width space keeps the labels unique
    pts.push(pt);
  }

  // weighted share of every label over all countries (weights = number of orders)
  var totalOrders = 0, w = [];
  for (i = 0; i < rows.length; i++) { totalOrders += rows[i].orders; }
  for (j = 0; j < cats.length; j++) {
    var s = 0;
    for (i = 0; i < rows.length; i++) { s += rows[i].orders * (rows[i].values[cats[j]] || 0); }
    w.push(totalOrders > 0 ? s / totalOrders : 0);
  }
  var topJ = 0;
  for (j = 1; j < cats.length; j++) { if (w[j] > w[topJ]) { topJ = j; } }

  var subtitle = "";
  if (rows.length > 0 && cats.length > 0) {
    var lo = Infinity, hi = -Infinity;                      // spread of the top label across countries
    for (i = 0; i < rows.length; i++) {
      var v = rows[i].values[cats[topJ]] || 0;
      if (v < lo) { lo = v; } if (v > hi) { hi = v; }
    }
    var top = cats[topJ], shareTxt = Math.round(w[topJ]);
    var main = view === "status" ? "about " + shareTxt + "% " + top.toLowerCase() : top + " leads at about " + shareTxt + "%";
    if (rows.length === 1) {
      subtitle = rows[0].country + ": " + main;
    } else if (hi - lo <= 3) {
      subtitle = "All " + ChartKit.numWord(rows.length) + " countries look alike: " + main;
    } else {
      subtitle = "Countries differ: " + top + " ranges from " + ChartKit.pct(lo) + " to " + ChartKit.pct(hi) + " of orders";
    }
    if (view === "status") {
      var rlo = Infinity, rhi = -Infinity;
      for (i = 0; i < pts.length; i++) { if (pts[i].rc < rlo) { rlo = pts[i].rc; } if (pts[i].rc > rhi) { rhi = pts[i].rc; } }
      subtitle += "; Returned + Cancelled is " + ChartKit.pct(rlo) + " to " + ChartKit.pct(rhi) + " of orders";
    }
  }
  return { view: view, categories: cats, points: pts, subtitle: subtitle };
}

function renderChart6(containerId, resp, opts) {
  opts = opts || {};
  var m = chart6Prepare(resp, opts);
  var ui = ChartKit.mount(containerId, { height: opts.height || 400 });
  var p = ChartKit.period(opts);
  ui.setSource("Amazon.csv · " + (m.view === "status" ? "OrderStatus" : "PaymentMethod") + " as % of orders per country" + (p ? " · " + p : "") + " · segments under 9% are unlabeled; hover for the value");
  if (m.points.length === 0) { ui.setSubtitle("No data for the selected filters"); ui.empty(); return; }
  ui.setSubtitle(m.subtitle);

  var C = ChartKit.COLORS;
  var sel = opts.country && opts.country !== "All" ? opts.country : null;
  var root = ChartKit.makeRoot(ui.ids[0]);
  var chart = root.container.children.push(am5xy.XYChart.new(root, {
    panX: false, panY: false, wheelX: "none", wheelY: "none", layout: root.verticalLayout
  }));

  // legend above the bars, same order as the stack
  var legend = chart.children.unshift(am5.Legend.new(root, { centerX: am5.p50, x: am5.p50, marginBottom: 8 }));

  var yR = am5xy.AxisRendererY.new(root, { inversed: true, minGridDistance: 14, cellStartLocation: 0.1, cellEndLocation: 0.9 });
  yR.grid.template.set("strokeOpacity", 0);
  yR.labels.template.setAll({ fontSize: 12, fill: am5.color(C.text) });
  var yAxis = chart.yAxes.push(am5xy.CategoryAxis.new(root, { categoryField: "country", renderer: yR }));
  yAxis.data.setAll(m.points);

  // order status view: right-hand column with Returned + Cancelled per country
  if (m.view === "status") {
    var rR = am5xy.AxisRendererY.new(root, { opposite: true, inversed: true, minGridDistance: 14, cellStartLocation: 0.1, cellEndLocation: 0.9 });
    rR.grid.template.set("strokeOpacity", 0);
    rR.labels.template.setAll({ fontSize: 12, fontWeight: "600", fill: am5.color(C.text) });
    var rAxis = chart.yAxes.push(am5xy.CategoryAxis.new(root, { categoryField: "rcText", renderer: rR }));
    rAxis.children.push(am5.Label.new(root, { text: "Returned + Cancelled", rotation: 90, y: am5.p50, centerX: am5.p50, fontSize: 11, fill: am5.color(C.muted) }));
    rAxis.data.setAll(m.points);
  }

  var xR = am5xy.AxisRendererX.new(root, { minGridDistance: 60 });
  xR.grid.template.set("strokeOpacity", 0);
  xR.labels.template.setAll({ fontSize: 11, fill: am5.color(C.muted) });
  var xAxis = chart.xAxes.push(am5xy.ValueAxis.new(root, { min: 0, max: 100, strictMinMax: true, renderer: xR, numberFormat: "#'%'" }));

  var all = [];
  function isSelected(target) {
    var d = target.dataItem && target.dataItem.dataContext;
    return !!(sel && d && d.country === sel);
  }
  m.categories.forEach(function (cat, j) {
    var key = "c" + j, color = ChartKit.colorFor(m.view, cat, j);
    var s = chart.series.push(am5xy.ColumnSeries.new(root, {
      name: cat, stacked: true, xAxis: xAxis, yAxis: yAxis,
      valueXField: key, categoryYField: "country",
      fill: am5.color(color), stroke: am5.color(C.text)
    }));
    s.columns.template.setAll({ strokeOpacity: 0, strokeWidth: 0, tooltipText: "{country} · " + cat + ": {" + key + "}%" });
    // the Country filter outlines the selected bar and keeps the others visible
    s.columns.template.adapters.add("strokeOpacity", function (v, t) { return isSelected(t) ? 1 : 0; });
    s.columns.template.adapters.add("strokeWidth", function (v, t) { return isSelected(t) ? 2 : 0; });
    // value inside the segment, only when it is wide enough (9% or more)
    s.bullets.push(function (r, ser, di) {
      var v = di.dataContext[key];
      if (!(v >= 9)) { return; }
      return am5.Bullet.new(root, { locationX: 0.5, sprite: am5.Label.new(root, { text: v.toFixed(1), centerX: am5.p50, centerY: am5.p50, fontSize: 12, fill: am5.color(ChartKit.textOn(color)) }) });
    });
    s.data.setAll(m.points);
    s.appear(500);
    all.push(s);
  });
  legend.data.setAll(all);
}
