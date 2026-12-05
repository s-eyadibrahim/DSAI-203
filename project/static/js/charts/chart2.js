/* ==========================================================================
   Chart 2 - Monthly revenue (Q2)               endpoint: /api/monthly-revenue
   data : [{month:"2020-01", revenue}, ...]
   opts : {dateFrom, dateTo, height}
   Line chart with a dot on each month, a dashed grey line for the average,
   and labels on the lowest and highest month.
   ========================================================================== */

function chart2Prepare(data) {
  var pts = [], i, sum = 0;
  for (i = 0; i < (data || []).length; i++) {
    var parts = data[i].month.split("-");
    var y = parseInt(parts[0], 10), mo = parseInt(parts[1], 10);
    var v = data[i].revenue / 1e6;                          // USD millions
    pts.push({ month: data[i].month, year: y, m: mo, value: v, date: new Date(y, mo - 1, 1).getTime(), avg: 0, isMin: false, isMax: false });
    sum += v;
  }
  if (pts.length === 0) { return { pts: pts, subtitle: "", avg: 0 }; }

  var avg = sum / pts.length, minP = pts[0], maxP = pts[0];
  for (i = 0; i < pts.length; i++) {
    pts[i].avg = avg;
    if (pts[i].value < minP.value) { minP = pts[i]; }
    if (pts[i].value > maxP.value) { maxP = pts[i]; }
  }
  minP.isMin = true; maxP.isMax = true;
  minP.label = "min " + minP.month + ": $" + minP.value.toFixed(2) + "M";
  maxP.label = "max " + maxP.month + ": $" + maxP.value.toFixed(2) + "M";

  // first part of the subtitle: level of the line
  var spread = avg > 0 ? (maxP.value - minP.value) / avg : 0;
  var subtitle = spread <= 0.35
    ? "Monthly revenue stays near $" + avg.toFixed(1) + "M"
    : "Monthly revenue ranges from $" + minP.value.toFixed(2) + "M to $" + maxP.value.toFixed(2) + "M";

  // second part: which calendar month is the weakest most often (full years only)
  var byYear = {}, years = [];
  for (i = 0; i < pts.length; i++) {
    if (!byYear[pts[i].year]) { byYear[pts[i].year] = []; years.push(pts[i].year); }
    byYear[pts[i].year].push(pts[i]);
  }
  var fullYears = 0, counts = {};
  for (i = 0; i < years.length; i++) {
    var arr = byYear[years[i]];
    if (arr.length !== 12) { continue; }
    fullYears++;
    var low = arr[0];
    for (var j = 1; j < arr.length; j++) { if (arr[j].value < low.value) { low = arr[j]; } }
    counts[low.m] = (counts[low.m] || 0) + 1;
  }
  var bestM = 0, bestC = 0;
  for (var k in counts) {
    if (counts[k] > bestC) { bestC = counts[k]; bestM = parseInt(k, 10); }
  }
  if (fullYears >= 2 && bestC / fullYears >= 0.5) {
    subtitle += "; " + ChartKit.MONTH_NAMES[bestM - 1] + " is the weakest month in " + bestC + " of " + fullYears + " years";
  } else if (pts.length >= 2) {
    subtitle += "; the weakest month is " + minP.month;
  }
  return { pts: pts, subtitle: subtitle, avg: avg, nMonths: pts.length };
}

function renderChart2(containerId, data, opts) {
  opts = opts || {};
  var m = chart2Prepare(data);
  var ui = ChartKit.mount(containerId, { height: opts.height || 320 });
  ui.setSource("Amazon.csv · monthly sum of TotalAmount, " + m.pts.length + " months");
  if (m.pts.length === 0) { ui.setSubtitle("No data for the selected filters"); ui.empty(); return; }
  ui.setSubtitle(m.subtitle);

  var C = ChartKit.COLORS;
  var root = ChartKit.makeRoot(ui.ids[0]);
  var chart = root.container.children.push(am5xy.XYChart.new(root, {
    panX: false, panY: false, wheelX: "none", wheelY: "none", layout: root.verticalLayout
  }));

  // X axis: months. The year is printed where the year changes (January).
  var xR = am5xy.AxisRendererX.new(root, { minGridDistance: 70 });
  xR.grid.template.set("strokeOpacity", 0);
  xR.labels.template.setAll({ fontSize: 11, fill: am5.color(C.muted) });
  var xAxis = chart.xAxes.push(am5xy.DateAxis.new(root, {
    baseInterval: { timeUnit: "month", count: 1 }, renderer: xR, maxDeviation: 0
  }));
  xAxis.get("dateFormats")["month"] = "MMM";
  xAxis.get("periodChangeDateFormats")["month"] = "yyyy";

  // Y axis: starts at zero, light grid only
  var yR = am5xy.AxisRendererY.new(root, {});
  yR.grid.template.setAll({ strokeOpacity: 0.12 });
  yR.labels.template.setAll({ fontSize: 11, fill: am5.color(C.muted) });
  var yAxis = chart.yAxes.push(am5xy.ValueAxis.new(root, { min: 0, renderer: yR, numberFormat: "#.0", extraMax: 0.1 }));
  yAxis.children.unshift(am5.Label.new(root, {
    text: "Total Revenue per month (USD millions)", rotation: -90, y: am5.p50, centerX: am5.p50, fontSize: 11, fill: am5.color(C.muted)
  }));

  // dashed grey line = period average
  var avgS = chart.series.push(am5xy.LineSeries.new(root, { xAxis: xAxis, yAxis: yAxis, valueXField: "date", valueYField: "avg" }));
  avgS.strokes.template.setAll({ stroke: am5.color(C.avg), strokeWidth: 1.5, strokeDasharray: [5, 4] });
  avgS.data.setAll(m.pts);
  var last = m.pts[m.pts.length - 1];
  avgS.bullets.push(function (r, s, di) {
    if (di.dataContext !== last) { return; }
    return am5.Bullet.new(root, { sprite: am5.Label.new(root, { text: "avg $" + m.avg.toFixed(2) + "M", centerY: am5.p50, dx: 8, fontSize: 11, fill: am5.color(C.muted) }) });
  });

  // blue line with a small dot on each month
  var s = chart.series.push(am5xy.LineSeries.new(root, {
    xAxis: xAxis, yAxis: yAxis, valueXField: "date", valueYField: "value",
    stroke: am5.color(C.blue), fill: am5.color(C.blue),
    tooltip: am5.Tooltip.new(root, { labelText: "{month}: ${valueY.formatNumber('#.00')}M" })
  }));
  s.strokes.template.set("strokeWidth", 2);
  s.bullets.push(function () {
    return am5.Bullet.new(root, { sprite: am5.Circle.new(root, { radius: 2.5, fill: am5.color(C.blue), stroke: am5.color("#FFFFFF"), strokeWidth: 1 }) });
  });
  // labels on the lowest and the highest month
  s.bullets.push(function (r, ser, di) {
    var d = di.dataContext;
    if (!d.isMin && !d.isMax) { return; }
    return am5.Bullet.new(root, { sprite: am5.Label.new(root, { text: d.label, centerX: am5.p50, centerY: d.isMax ? am5.p100 : am5.p0, dy: d.isMax ? -8 : 10, fontSize: 11, fill: am5.color(C.text) }) });
  });
  s.data.setAll(m.pts);
  s.appear(600);
}
