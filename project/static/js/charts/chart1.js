/* ==========================================================================
   Chart 1 - Revenue by country (Q1)            endpoint: /api/revenue-by-country
   data : [{country, revenue}, ...]
   opts : {country, dateFrom, dateTo, height}   (all optional)
   The Country filter does not remove bars: the selected country is highlighted.
   ========================================================================== */

// Pure function: turns the API data into bar items + the subtitle text.
function chart1Prepare(data, opts) {
  opts = opts || {};
  var rows = (data || []).slice().sort(function (a, b) { return b.revenue - a.revenue; });
  var total = 0, i;
  for (i = 0; i < rows.length; i++) { total += rows[i].revenue; }

  // index of the highlighted bar: the selected country, otherwise the top one
  var hl = 0;
  if (opts.country && opts.country !== "All") {
    for (i = 0; i < rows.length; i++) { if (rows[i].country === opts.country) { hl = i; } }
  }

  var items = [];
  for (i = 0; i < rows.length; i++) {
    var share = total > 0 ? 100 * rows[i].revenue / total : 0;
    items.push({
      name: rows[i].country,
      value: rows[i].revenue / 1e6,
      label: ChartKit.money(rows[i].revenue) + " · " + ChartKit.pct(share),
      tip: rows[i].country + ": " + ChartKit.money(rows[i].revenue),
      color: i === hl ? ChartKit.COLORS.blue : ChartKit.COLORS.grey
    });
  }

  var subtitle = "";
  if (rows.length > 0 && total > 0) {
    var s = Math.round(100 * rows[hl].revenue / total);
    subtitle = rows[hl].country + " generates about " + s + "% of total revenue";
    if (hl > 0) { subtitle += " (rank " + (hl + 1) + " of " + rows.length + ")"; }
  }
  return { items: items, subtitle: subtitle };
}

function renderChart1(containerId, data, opts) {
  opts = opts || {};
  var m = chart1Prepare(data, opts);
  var ui = ChartKit.mount(containerId, { height: opts.height || 260 });
  var p = ChartKit.period(opts);
  ui.setSource("Amazon.csv · sum of TotalAmount by Country" + (p ? " · " + p : "") + " · the Country filter highlights the selected country and keeps the others visible");
  if (m.items.length === 0) { ui.setSubtitle("No data for the selected filters"); ui.empty(); return; }
  ui.setSubtitle(m.subtitle);

  var root = ChartKit.makeRoot(ui.ids[0]);
  ChartKit.hbar(root, m.items, { axisTitle: "Total Revenue (USD millions)" });
}
