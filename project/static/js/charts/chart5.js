/* ==========================================================================
   Chart 5 - Discount rate (Q5)                 endpoint: /api/discount-rate
   data : {overall_pct, by_category:[{name, discount_pct}], by_country:[{name, discount_pct}]}
   opts : {country, category, dateFrom, dateTo, height}
   Clustered columns: one panel by category, one by country. Discount % of gross sales,
   axis from zero, dashed grey line = overall average.
   Filters (Part B, section 9): the API already filters the panels; here the selected
   country / category is highlighted in the other panel.
   ========================================================================== */

function chart5Prepare(data, opts) {
  opts = opts || {};
  data = data || { overall_pct: 0, by_category: [], by_country: [] };
  var selCat = opts.category && opts.category !== "All" ? opts.category : null;
  var selCountry = opts.country && opts.country !== "All" ? opts.country : null;

  function build(rows, selected) {
    var out = [];
    for (var i = 0; i < rows.length; i++) {
      var on = !selected || rows[i].name === selected;           // nothing selected: everything blue
      out.push({ name: rows[i].name, value: rows[i].discount_pct, label: ChartKit.pct(rows[i].discount_pct, 2), color: on ? ChartKit.COLORS.blue : ChartKit.COLORS.grey });
    }
    return out;
  }
  // highlight: selected category in the category panel, selected country in the country panel
  var cat = build(data.by_category || [], selCat);
  var cou = build(data.by_country || [], selCountry);

  var all = cat.concat(cou), lo = Infinity, hi = -Infinity, i;
  for (i = 0; i < all.length; i++) {
    if (all[i].value < lo) { lo = all[i].value; }
    if (all[i].value > hi) { hi = all[i].value; }
  }
  var subtitle = "";
  if (all.length > 0) {
    subtitle = "Discounts average " + ChartKit.pct(data.overall_pct, 2) + " of gross sales";
    subtitle += (hi - lo) <= 0.5
      ? " and barely differ by category or country"
      : "; they range from " + ChartKit.pct(lo, 2) + " to " + ChartKit.pct(hi, 2) + " between groups";
  }
  return { cat: cat, cou: cou, avg: data.overall_pct, yMax: Math.max(10, Math.ceil(hi + 2)), subtitle: subtitle };
}

function chart5Panel(divId, items, avg, yMax) {
  var C = ChartKit.COLORS;
  var root = ChartKit.makeRoot(divId);
  var chart = root.container.children.push(am5xy.XYChart.new(root, {
    panX: false, panY: false, wheelX: "none", wheelY: "none", layout: root.verticalLayout
  }));

  var xR = am5xy.AxisRendererX.new(root, { minGridDistance: 10, cellStartLocation: 0.15, cellEndLocation: 0.85 });
  xR.grid.template.set("strokeOpacity", 0);
  xR.labels.template.setAll({ fontSize: 11, rotation: -35, centerY: am5.p50, centerX: am5.p100, fill: am5.color(C.text) });
  var xAxis = chart.xAxes.push(am5xy.CategoryAxis.new(root, { categoryField: "name", renderer: xR }));

  var yR = am5xy.AxisRendererY.new(root, {});
  yR.grid.template.set("strokeOpacity", 0);
  yR.labels.template.setAll({ fontSize: 11, fill: am5.color(C.muted) });
  var yAxis = chart.yAxes.push(am5xy.ValueAxis.new(root, { min: 0, max: yMax, strictMinMax: true, renderer: yR, numberFormat: "#'%'" }));
  yAxis.children.unshift(am5.Label.new(root, {
    text: "Discount % of gross sales", rotation: -90, y: am5.p50, centerX: am5.p50, fontSize: 11, fill: am5.color(C.muted)
  }));

  // dashed grey line = overall average
  var range = yAxis.makeDataItem({ value: avg });
  yAxis.createAxisRange(range);
  range.get("grid").setAll({ stroke: am5.color(C.avg), strokeOpacity: 1, strokeWidth: 1.5, strokeDasharray: [5, 4] });
  range.get("label").setAll({ forceHidden: true });

  var series = chart.series.push(am5xy.ColumnSeries.new(root, { xAxis: xAxis, yAxis: yAxis, valueYField: "value", categoryXField: "name" }));
  series.columns.template.setAll({ cornerRadiusTL: 3, cornerRadiusTR: 3, strokeOpacity: 0, width: am5.percent(100), tooltipText: "{name}: {label}" });
  series.columns.template.adapters.add("fill", function (fill, target) {
    var d = target.dataItem && target.dataItem.dataContext;
    return d ? am5.color(d.color) : fill;
  });
  series.bullets.push(function () {
    return am5.Bullet.new(root, { locationY: 1, sprite: am5.Label.new(root, { text: "{label}", populateText: true, centerX: am5.p50, centerY: am5.p100, dy: -4, fontSize: 11, fill: am5.color(C.text) }) });
  });
  xAxis.data.setAll(items);
  series.data.setAll(items);
  series.appear(500);
}

function renderChart5(containerId, data, opts) {
  opts = opts || {};
  var m = chart5Prepare(data, opts);
  var ui = ChartKit.mount(containerId, { height: opts.height || 340, panels: ["By category", "By country"] });
  var p = ChartKit.period(opts);
  ui.setSource("Amazon.csv · Discount % = Discount Amount ÷ Gross Sales" + (p ? " · " + p : "") + " · dashed line = overall average (" + (data ? ChartKit.pct(data.overall_pct, 2) : "") + ")");
  if (m.cat.length === 0 && m.cou.length === 0) { ui.setSubtitle("No data for the selected filters"); ui.empty(); return; }
  ui.setSubtitle(m.subtitle);

  chart5Panel(ui.ids[0], m.cat, m.avg, m.yMax);
  chart5Panel(ui.ids[1], m.cou, m.avg, m.yMax);
}
