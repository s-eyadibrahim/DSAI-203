/* ==========================================================================
   Chart 4 - Top 10 products and brands (Q4)    endpoint: /api/top-products?view=products|brands
   data : [{name, revenue, units, avg_discount_pct}, ...]   (top 10, highest first)
   opts : {view:"products"|"brands", dateFrom, dateTo, height}
   One ranking at a time. The Products / Brands toggle lives in the page: it calls the
   API with the other view and calls renderChart4 again.
   Hovering a bar shows units and average discount in a tooltip.
   ========================================================================== */

function chart4Prepare(data, opts) {
  opts = opts || {};
  var view = opts.view === "brands" ? "brands" : "products";
  var rows = (data || []).slice().sort(function (a, b) { return b.revenue - a.revenue; });
  var items = [], i;
  for (i = 0; i < rows.length; i++) {
    items.push({
      name: rows[i].name,
      value: rows[i].revenue / 1e6,
      label: ChartKit.money2(rows[i].revenue),
      tip: rows[i].name + "\nRevenue: " + ChartKit.money2(rows[i].revenue) + "\nUnits: " + ChartKit.intFmt(rows[i].units) + "\nAvg discount: " + ChartKit.pct(rows[i].avg_discount_pct, 2),
      color: i === 0 ? ChartKit.COLORS.blue : ChartKit.COLORS.grey
    });
  }
  var subtitle = "";
  if (rows.length >= 2) {
    var first = rows[0].revenue, lastV = rows[rows.length - 1].revenue;
    var diff = first > 0 ? 100 * (first - lastV) / first : 0;
    var lastWord = rows.length === 10 ? "tenth" : "last";
    subtitle = diff < 5
      ? "Top " + rows.length + " " + view + " are close: first and " + lastWord + " differ by about " + Math.round(diff) + "%"
      : rows[0].name + " leads; first and " + lastWord + " differ by " + diff.toFixed(1) + "%";
  } else if (rows.length === 1) {
    subtitle = rows[0].name + " is the only " + (view === "brands" ? "brand" : "product") + " in the data";
  }
  return { items: items, subtitle: subtitle, view: view };
}

function renderChart4(containerId, data, opts) {
  opts = opts || {};
  var m = chart4Prepare(data, opts);
  var ui = ChartKit.mount(containerId, { height: opts.height || 380 });
  var p = ChartKit.period(opts);
  ui.setSource("Amazon.csv · sum of TotalAmount by " + (m.view === "brands" ? "Brand" : "ProductName") + " (top 10)" + (p ? " · " + p : "") + " · hover a bar for units and average discount");
  if (m.items.length === 0) { ui.setSubtitle("No data for the selected filters"); ui.empty(); return; }
  ui.setSubtitle(m.subtitle);

  var root = ChartKit.makeRoot(ui.ids[0]);
  ChartKit.hbar(root, m.items, { axisTitle: "Total Revenue (USD millions)" });
}
