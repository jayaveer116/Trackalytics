import { cumulativeFromNet, expenseByCategory, monthlyNetSeries } from "./analytics.js";
import { formatINR, formatINRNumber } from "./format.js";

/** @typedef {import('./db.js').Transaction} Transaction */

/** @type {Chart | null} */
let trendChart = null;
/** @type {Chart | null} */
let catChart = null;

function destroySafe(chart) {
  if (chart) chart.destroy();
  return null;
}

let trackalyticsChartPluginsRegistered = false;

function registerTrackalyticsChartPlugins() {
  if (trackalyticsChartPluginsRegistered || typeof Chart === "undefined") return;
  trackalyticsChartPluginsRegistered = true;

  Chart.register({
    id: "taCrosshair",
    afterDatasetsDraw(chart) {
      if (chart.canvas?.id !== "chart-trend") return;
      const tooltip = chart.tooltip;
      if (!tooltip || tooltip.opacity === 0) return;
      const { ctx, chartArea } = chart;
      const x = tooltip.caretX;
      if (x == null || x < chartArea.left || x > chartArea.right) return;
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(x, chartArea.top);
      ctx.lineTo(x, chartArea.bottom);
      ctx.lineWidth = 1;
      ctx.strokeStyle = document.documentElement.classList.contains("dark")
        ? "rgba(148, 163, 184, 0.45)"
        : "rgba(71, 85, 105, 0.3)";
      ctx.setLineDash([5, 5]);
      ctx.stroke();
      ctx.restore();
    },
  });

  Chart.register({
    id: "taDonutCenter",
    afterDraw(chart) {
      if (chart.config.type !== "doughnut") return;
      const ds = chart.data.datasets[0];
      if (!ds?.data?.length) return;
      const meta = chart.getDatasetMeta(0);
      const arc = meta.data[0];
      if (!arc) return;
      const total = ds.data.reduce((a, b) => Number(a) + Number(b), 0);
      const { x, y } = arc;
      const ctx = chart.ctx;
      ctx.save();
      ctx.font = "600 10px 'Plus Jakarta Sans',system-ui,sans-serif";
      ctx.fillStyle = document.documentElement.classList.contains("dark")
        ? "rgb(148 163 184)"
        : "rgb(100 116 139)";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("Total spend", x, y - 11);
      ctx.font = "700 15px 'Plus Jakarta Sans',system-ui,sans-serif";
      ctx.fillStyle = document.documentElement.classList.contains("dark")
        ? "rgb(248 250 252)"
        : "rgb(15 23 42)";
      ctx.fillText(
        formatINR(total, { minimumFractionDigits: 0, maximumFractionDigits: 0 }),
        x,
        y + 9
      );
      ctx.restore();
    },
  });
}

function isDarkMode() {
  return document.documentElement.classList.contains("dark");
}

/** @param {HTMLCanvasElement} canvas */
function trendLineGradient(chart) {
  const { ctx, chartArea } = chart;
  if (!chartArea) return "rgba(16, 185, 129, 0.2)";
  const top = chartArea.top;
  const bottom = chartArea.bottom;
  const g = ctx.createLinearGradient(0, top, 0, bottom);
  if (isDarkMode()) {
    g.addColorStop(0, "rgba(52, 211, 153, 0.42)");
    g.addColorStop(0.45, "rgba(45, 212, 191, 0.12)");
    g.addColorStop(1, "rgba(15, 118, 110, 0.02)");
  } else {
    g.addColorStop(0, "rgba(16, 185, 129, 0.38)");
    g.addColorStop(0.5, "rgba(45, 212, 191, 0.1)");
    g.addColorStop(1, "rgba(255, 255, 255, 0)");
  }
  return g;
}

/** @param {Transaction[]} txs */
export function updateCharts(txs) {
  const trendCanvas = document.getElementById("chart-trend");
  const catCanvas = document.getElementById("chart-categories");
  if (!trendCanvas || !catCanvas || typeof Chart === "undefined") return;

  registerTrackalyticsChartPlugins();

  const series = monthlyNetSeries(txs);
  const cum = cumulativeFromNet(series);
  const labels = cum.length ? cum.map((x) => x.month) : ["—"];
  const dataBal = cum.length ? cum.map((x) => x.balance) : [0];
  const dataNet = cum.length ? series.map((x) => x.net) : [0];

  const tickMuted = isDarkMode() ? "rgb(148 163 184)" : "rgb(100 116 139)";
  const gridCol = isDarkMode() ? "rgb(148 163 184 / 0.12)" : "rgb(148 163 184 / 0.18)";
  const tooltipBg = isDarkMode() ? "rgb(15 23 42 / 0.94)" : "rgb(255 255 255 / 0.96)";
  const tooltipBorder = isDarkMode() ? "rgb(51 65 85)" : "rgb(226 232 240)";
  const tooltipTitle = isDarkMode() ? "rgb(226 232 240)" : "rgb(15 23 42)";
  const tooltipBody = isDarkMode() ? "rgb(203 213 225)" : "rgb(71 85 105)";

  trendChart = destroySafe(trendChart);

  trendChart = new Chart(trendCanvas, {
    type: "bar",
    data: {
      labels,
      datasets: [
        {
          type: "bar",
          label: "Monthly net",
          data: dataNet,
          yAxisID: "y1",
          order: 2,
          borderRadius: 8,
          borderSkipped: false,
          maxBarThickness: 36,
          backgroundColor: dataNet.map((v) =>
            v >= 0
              ? isDarkMode()
                ? "rgba(52, 211, 153, 0.35)"
                : "rgba(16, 185, 129, 0.28)"
              : isDarkMode()
                ? "rgba(251, 113, 133, 0.4)"
                : "rgba(244, 63, 94, 0.28)"
          ),
          hoverBackgroundColor: dataNet.map((v) =>
            v >= 0
              ? "rgba(52, 211, 153, 0.65)"
              : "rgba(251, 113, 133, 0.7)"
          ),
        },
        {
          type: "line",
          label: "Cumulative balance",
          data: dataBal,
          yAxisID: "y",
          order: 1,
          tension: 0.62,
          cubicInterpolationMode: "monotone",
          fill: true,
          borderWidth: 3,
          borderColor: isDarkMode() ? "rgb(110 231 183)" : "rgb(5 150 105)",
          backgroundColor: (ctx) => trendLineGradient(ctx.chart),
          pointRadius: (ctx) => {
            const n = ctx.dataset.data.length;
            const i = ctx.dataIndex;
            if (n <= 10) return 5;
            if (i === 0 || i === n - 1) return 4;
            if (i % 2 === 0) return 3;
            return 0;
          },
          pointHoverRadius: 10,
          pointHitRadius: 20,
          pointBackgroundColor: isDarkMode() ? "rgb(15 23 42)" : "rgb(255 255 255)",
          pointBorderColor: isDarkMode() ? "rgb(110 231 183)" : "rgb(5 150 105)",
          pointBorderWidth: 2,
          pointHoverBorderWidth: 3,
          pointHoverBackgroundColor: isDarkMode() ? "rgb(110 231 183)" : "rgb(16 185 129)",
          pointHoverBorderColor: "#fff",
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      interaction: {
        mode: "index",
        intersect: false,
      },
      animation: {
        duration: 1100,
        easing: "easeOutQuart",
      },
      animations: {
        colors: { duration: 600, easing: "easeOutQuad" },
        numbers: { duration: 1100, easing: "easeOutQuart" },
      },
      plugins: {
        legend: {
          display: true,
          position: "top",
          align: "end",
          labels: {
            color: tickMuted,
            boxWidth: 10,
            boxHeight: 10,
            padding: 16,
            usePointStyle: true,
            font: { size: 11, family: "'Plus Jakarta Sans', system-ui, sans-serif" },
          },
        },
        tooltip: {
          enabled: true,
          padding: 14,
          cornerRadius: 12,
          borderColor: tooltipBorder,
          borderWidth: 1,
          backgroundColor: tooltipBg,
          titleColor: tooltipTitle,
          bodyColor: tooltipBody,
          titleFont: { size: 12, weight: "600", family: "'Plus Jakarta Sans', system-ui" },
          bodyFont: { size: 13, family: "'Plus Jakarta Sans', system-ui" },
          displayColors: true,
          callbacks: {
            label(ctx) {
              const v = ctx.parsed.y;
              if (ctx.dataset.label === "Monthly net") {
                const sign = v >= 0 ? "+" : "";
                return ` ${ctx.dataset.label}: ${sign}${formatINR(v, { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;
              }
              return ` ${ctx.dataset.label}: ${formatINR(v)}`;
            },
            footer(items) {
              if (!items.length || !cum.length) return "";
              const idx = items[0].dataIndex;
              const net = dataNet[idx];
              const bal = dataBal[idx];
              return `Net ${formatINRNumber(net)} · Balance ${formatINRNumber(bal, 0)}`;
            },
          },
        },
      },
      scales: {
        x: {
          stacked: false,
          grid: { color: gridCol, drawTicks: false },
          ticks: {
            color: tickMuted,
            maxRotation: 45,
            minRotation: 0,
            font: { size: 10, family: "'Plus Jakarta Sans', system-ui" },
          },
          border: { display: false },
        },
        y: {
          position: "left",
          grid: { color: gridCol },
          ticks: {
            color: tickMuted,
            padding: 8,
            callback: (v) => formatINR(Number(v), { compactAxis: true, minimumFractionDigits: 0, maximumFractionDigits: 0 }),
            font: { size: 10, family: "'Plus Jakarta Sans', system-ui" },
          },
          border: { display: false },
          title: {
            display: true,
            text: "Cumulative balance",
            color: tickMuted,
            font: { size: 11, weight: "600", family: "'Plus Jakarta Sans', system-ui" },
          },
        },
        y1: {
          position: "right",
          grid: { drawOnChartArea: false },
          ticks: {
            color: tickMuted,
            padding: 8,
            callback: (v) => formatINR(Number(v), { compactAxis: true, minimumFractionDigits: 0, maximumFractionDigits: 0 }),
            font: { size: 10, family: "'Plus Jakarta Sans', system-ui" },
          },
          border: { display: false },
          title: {
            display: true,
            text: "Monthly net",
            color: tickMuted,
            font: { size: 11, weight: "600", family: "'Plus Jakarta Sans', system-ui" },
          },
        },
      },
    },
  });

  const byCat = expenseByCategory(txs);
  const catLabels = Object.keys(byCat);
  const catData = Object.values(byCat);
  const palette = isDarkMode()
    ? [
        "rgb(251 191 36)",
        "rgb(96 165 250)",
        "rgb(192 132 252)",
        "rgb(244 114 182)",
        "rgb(52 211 153)",
        "rgb(56 189 248)",
        "rgb(248 113 113)",
        "rgb(148 163 184)",
      ]
    : [
        "rgb(234 88 12)",
        "rgb(37 99 235)",
        "rgb(147 51 234)",
        "rgb(219 39 119)",
        "rgb(5 150 105)",
        "rgb(14 165 233)",
        "rgb(239 68 68)",
        "rgb(100 116 139)",
      ];

  catChart = destroySafe(catChart);
  catChart = new Chart(catCanvas, {
    type: "doughnut",
    data: {
      labels: catLabels.length ? catLabels : ["No expenses"],
      datasets: [
        {
          data: catLabels.length ? catData : [1],
          backgroundColor: catLabels.length
            ? catLabels.map((_, i) => palette[i % palette.length])
            : ["rgb(148 163 184 / 0.35)"],
          borderWidth: 2,
          borderColor: isDarkMode() ? "rgb(15 23 42)" : "rgb(255 255 255)",
          hoverBorderColor: isDarkMode() ? "rgb(226 232 240)" : "rgb(15 23 42)",
          hoverBorderWidth: 2,
          hoverOffset: 14,
          offset: 4,
          borderRadius: 10,
          spacing: 3,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      cutout: "62%",
      animation: {
        animateRotate: true,
        animateScale: true,
        duration: 900,
        easing: "easeOutCubic",
      },
      plugins: {
        legend: {
          position: "bottom",
          labels: {
            color: tickMuted,
            boxWidth: 12,
            boxHeight: 12,
            padding: 14,
            usePointStyle: true,
            font: { size: 11, family: "'Plus Jakarta Sans', system-ui" },
          },
        },
        tooltip: {
          padding: 12,
          cornerRadius: 10,
          borderColor: tooltipBorder,
          borderWidth: 1,
          backgroundColor: tooltipBg,
          titleColor: tooltipTitle,
          bodyColor: tooltipBody,
          callbacks: {
            label(ctx) {
              const val = Number(ctx.dataset.data[ctx.dataIndex]);
              return ` ${ctx.label}: ${formatINR(val)}`;
            },
          },
        },
      },
    },
  });
}
