/**
 * FocusFlow Charts Module
 * Crisp, zero-dependency, accessible interactive SVG charts.
 */
(function (global) {
  'use strict';

  const FF = (global.FocusFlow = global.FocusFlow || {});
  const { escapeHtml, isPhone } = FF.utils;

  /**
   * Weekly Focus & Tasks Bar Chart (SVG)
   */
  function renderWeeklyBarChart(weeklyData, options) {
    const compact = Boolean(options && options.compact);
    // Draw at phone width on phones so the labels stay readable instead of shrinking
    const phone = isPhone();
    const width = phone ? 340 : 560;
    const height = compact ? 190 : phone ? 220 : 240;
    const padLeft = 36;
    const padRight = 16;
    const padTop = 20;
    const padBottom = 38;
    const chartW = width - padLeft - padRight;
    const chartH = height - padTop - padBottom;

    const maxMin = Math.max(60, ...weeklyData.map((d) => d.minutes));
    const niceMax = Math.ceil(maxMin / 30) * 30;
    const gridSteps = 3;

    const gridLines = [];
    for (let i = 0; i <= gridSteps; i += 1) {
      const value = Math.round((niceMax / gridSteps) * i);
      const y = padTop + chartH - (chartH * i) / gridSteps;
      gridLines.push(`
        <line x1="${padLeft}" y1="${y.toFixed(1)}" x2="${width - padRight}" y2="${y.toFixed(1)}" class="chart-grid-line" />
        <text x="${padLeft - 8}" y="${(y + 4).toFixed(1)}" text-anchor="end" class="chart-axis-text">${value}m</text>
      `);
    }

    const slotW = chartW / weeklyData.length;
    const barW = Math.min(compact ? 32 : 38, slotW * 0.56);

    const bars = weeklyData
      .map((d, idx) => {
        const ratio = Math.max(0, d.minutes / niceMax);
        const h = d.minutes > 0 ? Math.max(10, ratio * chartH) : 4;
        const x = padLeft + slotW * idx + (slotW - barW) / 2;
        const y = padTop + chartH - h;
        const gradId = d.isToday ? 'ffBarToday' : 'ffBarDefault';
        const opacity = d.minutes > 0 ? 1 : 0.28;
        const tooltip = `${d.shortDate}: ${d.minutes} min focus, ${d.tasks} task${d.tasks === 1 ? '' : 's'} done`;
        return `
          <g class="chart-bar-group" tabindex="0" role="img" aria-label="${escapeHtml(tooltip)}">
            <title>${escapeHtml(tooltip)}</title>
            <rect
              x="${x.toFixed(1)}"
              y="${padTop}"
              width="${barW.toFixed(1)}"
              height="${chartH}"
              rx="10"
              class="chart-bar-track"
            />
            <rect
              x="${x.toFixed(1)}"
              y="${y.toFixed(1)}"
              width="${barW.toFixed(1)}"
              height="${h.toFixed(1)}"
              rx="10"
              fill="url(#${gradId})"
              opacity="${opacity}"
              class="chart-bar-fill ${d.isToday ? 'is-today' : ''}"
            />
            ${
              d.minutes > 0 && !compact
                ? `<text x="${(x + barW / 2).toFixed(1)}" y="${(y - 7).toFixed(1)}" text-anchor="middle" class="chart-value-text">${d.minutes}m</text>`
                : ''
            }
            <text
              x="${(x + barW / 2).toFixed(1)}"
              y="${(padTop + chartH + 22).toFixed(1)}"
              text-anchor="middle"
              class="chart-axis-text ${d.isToday ? 'is-today' : ''}"
            >${escapeHtml(d.label)}</text>
          </g>
        `;
      })
      .join('');

    return `
      <div class="svg-chart-wrap" aria-label="Weekly focus minutes bar chart">
        <svg viewBox="0 0 ${width} ${height}" class="svg-chart" role="img" aria-label="Focus activity over the last 7 days">
          <defs>
            <linearGradient id="ffBarDefault" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#a78bfa" />
              <stop offset="100%" stop-color="#7c3aed" stop-opacity="0.72" />
            </linearGradient>
            <linearGradient id="ffBarToday" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#22d3ee" />
              <stop offset="100%" stop-color="#7c3aed" />
            </linearGradient>
          </defs>
          ${gridLines.join('')}
          ${bars}
        </svg>
      </div>
    `;
  }

  /**
   * Subject Study Distribution Donut Chart (SVG)
   */
  function renderSubjectDonut(breakdown) {
    const active = breakdown.filter((item) => item.minutes > 0);
    const totalMinutes = active.reduce((sum, item) => sum + item.minutes, 0);

    const size = 200;
    const stroke = 24;
    const radius = (size - stroke) / 2;
    const circumference = 2 * Math.PI * radius;

    if (totalMinutes === 0) {
      return `
        <div class="donut-empty">
          <div class="donut-empty-ring">
            <strong>0m</strong>
            <span>Focus logged</span>
          </div>
          <p>Complete a focus timer session to see your subject distribution.</p>
        </div>
      `;
    }

    let offset = 0;
    const segments = active
      .map((item) => {
        const fraction = item.minutes / totalMinutes;
        const dash = fraction * circumference;
        const gap = Math.min(4, dash * 0.12);
        const seg = `
          <circle
            cx="${size / 2}"
            cy="${size / 2}"
            r="${radius}"
            fill="none"
            stroke="${escapeHtml(item.subject.color)}"
            stroke-width="${stroke}"
            stroke-linecap="round"
            stroke-dasharray="${Math.max(2, dash - gap).toFixed(2)} ${circumference.toFixed(2)}"
            stroke-dashoffset="${(-offset).toFixed(2)}"
            class="donut-segment"
          >
            <title>${escapeHtml(item.subject.name)}: ${item.minutes} min (${Math.round(fraction * 100)}%)</title>
          </circle>
        `;
        offset += dash;
        return seg;
      })
      .join('');

    const legend = active
      .map((item) => {
        const pct = Math.round((item.minutes / totalMinutes) * 100);
        return `
          <li class="donut-legend-item">
            <span class="legend-dot" style="background:${escapeHtml(item.subject.color)}"></span>
            <span class="legend-name">${escapeHtml(item.subject.name)}</span>
            <span class="legend-meta">${item.minutes}m · ${pct}%</span>
          </li>
        `;
      })
      .join('');

    return `
      <div class="donut-layout">
        <div class="donut-svg-wrap">
          <svg viewBox="0 0 ${size} ${size}" class="donut-svg" role="img" aria-label="Study time distribution by subject">
            <circle cx="${size / 2}" cy="${size / 2}" r="${radius}" fill="none" class="donut-track" stroke-width="${stroke}" />
            <g transform="rotate(-90 ${size / 2} ${size / 2})">
              ${segments}
            </g>
          </svg>
          <div class="donut-center">
            <strong>${totalMinutes}m</strong>
            <span>Total Focus</span>
          </div>
        </div>
        <ul class="donut-legend" aria-label="Subject legend">${legend}</ul>
      </div>
    `;
  }

  /**
   * Compact Horizontal Completion Ring
   */
  function renderProgressRing(percent, size, strokeWidth, label) {
    const s = size || 84;
    const sw = strokeWidth || 8;
    const r = (s - sw) / 2;
    const c = 2 * Math.PI * r;
    const clamped = Math.max(0, Math.min(100, percent));
    const offset = c - (clamped / 100) * c;

    return `
      <div class="mini-ring" style="width:${s}px;height:${s}px" role="img" aria-label="${escapeHtml(label || `${clamped}% complete`)}">
        <svg viewBox="0 0 ${s} ${s}">
          <defs>
            <linearGradient id="ffRingGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stop-color="#22d3ee" />
              <stop offset="55%" stop-color="#a78bfa" />
              <stop offset="100%" stop-color="#7c3aed" />
            </linearGradient>
          </defs>
          <circle cx="${s / 2}" cy="${s / 2}" r="${r}" fill="none" stroke-width="${sw}" class="mini-ring-track" />
          <circle
            cx="${s / 2}"
            cy="${s / 2}"
            r="${r}"
            fill="none"
            stroke="url(#ffRingGrad)"
            stroke-width="${sw}"
            stroke-linecap="round"
            stroke-dasharray="${c.toFixed(2)}"
            stroke-dashoffset="${offset.toFixed(2)}"
            transform="rotate(-90 ${s / 2} ${s / 2})"
            class="mini-ring-fill"
          />
        </svg>
        <span class="mini-ring-label">${Math.round(clamped)}%</span>
      </div>
    `;
  }

  FF.charts = {
    renderWeeklyBarChart,
    renderSubjectDonut,
    renderProgressRing
  };
})(window);
