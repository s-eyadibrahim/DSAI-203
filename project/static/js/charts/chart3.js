/* ==========================================================================
   Chart 3 - Category performance (Q3)          endpoint: /api/category-performance
   data : [{category, revenue, units}, ...]
   opts : {category, dateFrom, dateTo, height}
   Two horizontal bar panels with the same category order: revenue and units.
   The Category filter does not remove bars: the selected category is highlighted.
   ========================================================================== */

function chart3Prepare(data, opts) {
  opts = opts || {};
  var rows = (data || []).slice().sort(function (a, b) { return b.revenue - a.revenue; });
  var hl = 0, i;
  if (opts.category && opts.category !== "All") {
    for (i = 0; i < rows.length; i++) { if (rows[i].category === opts.category) { hl = i; } }
  }
  var rev = [], units = [];
  for (i = 0; i < rows.length; i++) {
    var color = i === hl ? ChartKit.COLORS.blue : ChartKit.COLORS.grey;
    rev.push({ name: rows[i].category, value: rows[i].revenue / 1e6, label: ChartKit.money(rows[i].revenue), tip: rows[i].category + ": " + ChartKit.money2(rows[i].revenue), color: color });
    units.push({ name: rows[i].category, value: rows[i].units, label: ChartKit.intFmt(rows[i].units), tip: rows[i].category + ": " + ChartKit.intFmt(rows[i].units) + " units", color: color });
  }

  var subtitle = "", subtitle2 = "";
  if (rows.length >= 2) {
    var top = rows[0], bottom = rows[rows.length - 1];
    var gap = top.revenue > 0 ? 100 * (top.revenue - bottom.revenue) / top.revenue : 0;
    if (gap < 5) {
      subtitle = "The " + ChartKit.numWord(rows.length) + " categories are very close: the gap between the highest and the lowest is under " + Math.max(1, Math.ceil(gap)) + "%";
    } else {
      subtitle = top.category + " leads; the gap between the highest and the lowest is " + gap.toFixed(1) + "%";
    }
    var topUnits = rows[0];
    for (i = 1; i < rows.length; i++) { if (rows[i].units > topUnits.units) { topUnits = rows[i]; } }
    subtitle2 = topUnits.category === top.category
      ? top.category + " is first in both revenue and units"
      : top.category + " is first in revenue, " + topUnits.category + " in units";
  } else if (rows.length === 1) {
    subtitle = rows[0].category + " is the only category in the data";
  }
  return { rev: rev, units: units, subtitle: subtitle, subtitle2: subtitle2 };
}

function renderChart3(containerId, data, opts) {
  opts = opts || {};
  var m = chart3Prepare(data, opts);
  var ui = ChartKit.mount(containerId, { height: opts.height || 300, panels: ["Revenue (USD millions)", "Units sold"] });
  var p = ChartKit.period(opts);
  ui.setSource("Amazon.csv · sum of TotalAmount and Quantity by Category" + (p ? " · " + p : ""));
  if (m.rev.length === 0) { ui.setSubtitle("No data for the selected filters"); ui.empty(); return; }
  ui.setSubtitle(m.subtitle, m.subtitle2);

  var root1 = ChartKit.makeRoot(ui.ids[0]);
  ChartKit.hbar(root1, m.rev, {});
  var root2 = ChartKit.makeRoot(ui.ids[1]);
  ChartKit.hbar(root2, m.units, { showNames: false });     // same order, names only on the left panel
}
