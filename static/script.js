/* ═══════════════════════════════════════════════════════════════
   FarmSense — Dashboard JavaScript
   Handles data fetching, chart rendering, farm map, and navigation
   ═══════════════════════════════════════════════════════════════ */

document.addEventListener('DOMContentLoaded', () => {
    initNavigation();
    initMobileSidebar();
    loadAllData();
});

/* ── State ─────────────────────────────────────────────────────── */
let appData = {
    overview: null,
    zones: null,
    ndvi: null,
    nutrients: null,
    recommendations: null,
    farmgrid: null,
    alerts: null,
};

let currentNutrientZone = 'Zone A';
let charts = {};

/* ═══════════════════════════════════════════════════════════════
   NAVIGATION
   ═══════════════════════════════════════════════════════════════ */
function initNavigation() {
    const navItems = document.querySelectorAll('.nav-item');
    navItems.forEach(item => {
        item.addEventListener('click', (e) => {
            e.preventDefault();
            const section = item.dataset.section;
            showSection(section);

            // Update active nav
            navItems.forEach(n => n.classList.remove('active'));
            item.classList.add('active');

            // Close mobile sidebar
            document.getElementById('sidebar').classList.remove('open');
            document.getElementById('sidebarOverlay').classList.remove('open');
        });
    });
}

function showSection(sectionId) {
    document.querySelectorAll('.section').forEach(s => s.classList.remove('active'));
    const target = document.getElementById('section-' + sectionId);
    if (target) {
        target.classList.add('active');
        // Re-render content that depends on visible dimensions
        setTimeout(() => {
            if (sectionId === 'farmmap' && appData.farmgrid) {
                renderFarmMap();
            }
            if (sectionId === 'ndvi' && appData.ndvi) {
                renderNdviChart();
            }
            if (sectionId === 'overview' && appData.overview) {
                renderOverviewNdviChart(appData.overview.months, appData.overview.avg_ndvi);
                renderZoneDonut();
            }
            Object.values(charts).forEach(c => c?.resize?.());
        }, 50);
    }
}

function initMobileSidebar() {
    const hamburger = document.getElementById('hamburger');
    const sidebar = document.getElementById('sidebar');
    const overlay = document.getElementById('sidebarOverlay');

    hamburger?.addEventListener('click', () => {
        sidebar.classList.toggle('open');
        overlay.classList.toggle('open');
    });

    overlay?.addEventListener('click', () => {
        sidebar.classList.remove('open');
        overlay.classList.remove('open');
    });
}

/* ═══════════════════════════════════════════════════════════════
   DATA LOADING
   ═══════════════════════════════════════════════════════════════ */
async function loadAllData() {
    try {
        const [overview, zones, ndvi, nutrients, recommendations, farmgrid, alerts] = await Promise.all([
            fetch('/api/overview').then(r => r.json()),
            fetch('/api/zones').then(r => r.json()),
            fetch('/api/ndvi').then(r => r.json()),
            fetch('/api/nutrients').then(r => r.json()),
            fetch('/api/recommendations').then(r => r.json()),
            fetch('/api/farmgrid').then(r => r.json()),
            fetch('/api/alerts').then(r => r.json()),
        ]);

        appData = { overview, zones, ndvi, nutrients, recommendations, farmgrid, alerts };

        renderOverview();
        renderFarmMap();
        renderNutrientTabs();
        renderNutrients('Zone A');
        renderNdviChart();
        renderAlerts();
        renderRecommendations();

    } catch (err) {
        console.error('Failed to load data:', err);
    }
}

/* ═══════════════════════════════════════════════════════════════
   OVERVIEW SECTION
   ═══════════════════════════════════════════════════════════════ */
function renderOverview() {
    const d = appData.overview;
    if (!d) return;

    // Animate stat values
    animateValue('statArea', d.total_area_ha, ' ha');
    animateValue('statHealthy', d.healthy_pct, '%');
    animateValue('statRisk', d.at_risk_pct, '%');
    animateValue('statAlerts', d.alert_count, '');

    // Update alert badge
    const badge = document.getElementById('alertBadge');
    if (badge) badge.textContent = d.alert_count;

    // Render overview NDVI mini chart
    renderOverviewNdviChart(d.months, d.avg_ndvi);

    // Render zone donut
    renderZoneDonut();
}

function animateValue(elemId, target, suffix) {
    const el = document.getElementById(elemId);
    if (!el) return;

    const isFloat = target % 1 !== 0;
    let current = 0;
    const step = target / 40;
    const interval = setInterval(() => {
        current += step;
        if (current >= target) {
            current = target;
            clearInterval(interval);
        }
        el.textContent = (isFloat ? current.toFixed(1) : Math.round(current)) + suffix;
    }, 25);
}

function renderOverviewNdviChart(months, avgNdvi) {
    const ctx = document.getElementById('overviewNdviChart')?.getContext('2d');
    if (!ctx) return;

    if (charts.overviewNdvi) charts.overviewNdvi.destroy();

    charts.overviewNdvi = new Chart(ctx, {
        type: 'line',
        data: {
            labels: months,
            datasets: [{
                label: 'Avg NDVI',
                data: avgNdvi,
                borderColor: '#22c55e',
                backgroundColor: 'rgba(34, 197, 94, 0.1)',
                borderWidth: 3,
                pointRadius: 6,
                pointBackgroundColor: '#22c55e',
                pointBorderColor: '#0f1420',
                pointBorderWidth: 3,
                pointHoverRadius: 9,
                tension: 0.4,
                fill: true,
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { display: false },
                tooltip: {
                    backgroundColor: '#1e2740',
                    titleColor: '#f1f5f9',
                    bodyColor: '#94a3b8',
                    borderColor: '#2d3a50',
                    borderWidth: 1,
                    cornerRadius: 8,
                    padding: 12,
                    callbacks: {
                        label: (ctx) => `NDVI: ${ctx.parsed.y.toFixed(3)}`
                    }
                }
            },
            scales: {
                x: {
                    grid: { color: 'rgba(30,41,59,0.5)', drawBorder: false },
                    ticks: { color: '#64748b', font: { size: 11, weight: 500 } }
                },
                y: {
                    min: 0, max: 0.8,
                    grid: { color: 'rgba(30,41,59,0.5)', drawBorder: false },
                    ticks: { color: '#64748b', font: { size: 11 }, stepSize: 0.2 }
                }
            }
        }
    });
}

function renderZoneDonut() {
    const ctx = document.getElementById('zoneDonutChart')?.getContext('2d');
    if (!ctx) return;
    const zones = appData.zones;
    if (!zones) return;

    const labels = Object.keys(zones);
    const data = labels.map(z => zones[z].area_pct);
    const colors = labels.map(z => zones[z].color);

    if (charts.zoneDonut) charts.zoneDonut.destroy();

    charts.zoneDonut = new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: labels,
            datasets: [{
                data: data,
                backgroundColor: colors,
                borderColor: '#0f1420',
                borderWidth: 3,
                hoverBorderColor: '#1e2740',
                hoverOffset: 8,
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            cutout: '62%',
            plugins: {
                legend: {
                    position: 'bottom',
                    labels: {
                        color: '#94a3b8',
                        padding: 12,
                        font: { size: 11, weight: 500 },
                        usePointStyle: true,
                        pointStyleWidth: 10,
                    }
                },
                tooltip: {
                    backgroundColor: '#1e2740',
                    titleColor: '#f1f5f9',
                    bodyColor: '#94a3b8',
                    borderColor: '#2d3a50',
                    borderWidth: 1,
                    cornerRadius: 8,
                    padding: 12,
                    callbacks: {
                        label: (ctx) => ` ${ctx.label}: ${ctx.parsed}% area`
                    }
                }
            }
        }
    });
}

/* ═══════════════════════════════════════════════════════════════
   FARM MAP
   ═══════════════════════════════════════════════════════════════ */
function renderFarmMap() {
    const canvas = document.getElementById('farmMapCanvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const grid = appData.farmgrid;
    if (!grid) return;

    const { rows, cols, zone_colors, zone_labels } = grid;

    // Set canvas size — use fallback if container is hidden
    const containerWidth = canvas.parentElement.clientWidth || 600;
    const cellSize = Math.max(4, Math.floor(containerWidth / cols));
    canvas.width = cellSize * cols;
    canvas.height = cellSize * rows;

    // Draw grid
    function drawGrid() {
        for (let r = 0; r < rows; r++) {
            for (let c = 0; c < cols; c++) {
                const zoneId = String(grid.grid[r][c]);
                const color = zone_colors[zoneId] || '#333';

                ctx.fillStyle = color;
                ctx.fillRect(c * cellSize, r * cellSize, cellSize, cellSize);

                // Grid lines
                ctx.strokeStyle = 'rgba(15, 20, 32, 0.5)';
                ctx.lineWidth = 1;
                ctx.strokeRect(c * cellSize, r * cellSize, cellSize, cellSize);

                // Subtle inner glow
                ctx.fillStyle = 'rgba(255,255,255,0.04)';
                ctx.fillRect(c * cellSize + 1, r * cellSize + 1, cellSize - 2, 2);
            }
        }
    }

    drawGrid();

    // Render legend
    renderMapLegend(zone_colors, zone_labels);

    // Remove old listeners by replacing canvas (prevents duplicate listeners)
    const newCanvas = canvas.cloneNode(true);
    canvas.parentNode.replaceChild(newCanvas, canvas);
    const newCtx = newCanvas.getContext('2d');
    drawGridOnCtx(newCtx, grid, cellSize, rows, cols, zone_colors);

    // Mouse hover for coordinates
    newCanvas.addEventListener('mousemove', (e) => {
        const rect = newCanvas.getBoundingClientRect();
        const scaleX = newCanvas.width / rect.width;
        const scaleY = newCanvas.height / rect.height;
        const x = (e.clientX - rect.left) * scaleX;
        const y = (e.clientY - rect.top) * scaleY;
        const col = Math.floor(x / cellSize);
        const row = Math.floor(y / cellSize);

        if (row >= 0 && row < rows && col >= 0 && col < cols) {
            const zoneId = String(grid.grid[row][col]);
            const zoneName = zone_labels[zoneId] || 'Unknown';
            const coordsEl = document.getElementById('mapCoords');
            if (coordsEl) {
                const bbox = appData.overview?.bbox;
                if (bbox) {
                    const lat = (bbox.max_lat - (row / rows) * (bbox.max_lat - bbox.min_lat)).toFixed(5);
                    const lon = (bbox.min_lon + (col / cols) * (bbox.max_lon - bbox.min_lon)).toFixed(5);
                    coordsEl.textContent = `${lat}°N, ${lon}°E — ${zoneName}`;
                } else {
                    coordsEl.textContent = `Row ${row}, Col ${col} — ${zoneName}`;
                }
            }

            // Highlight cell
            drawGridOnCtx(newCtx, grid, cellSize, rows, cols, zone_colors);
            newCtx.strokeStyle = '#fff';
            newCtx.lineWidth = 2.5;
            newCtx.strokeRect(col * cellSize, row * cellSize, cellSize, cellSize);
        }
    });

    // Click for zone details
    newCanvas.addEventListener('click', (e) => {
        const rect = newCanvas.getBoundingClientRect();
        const scaleX = newCanvas.width / rect.width;
        const scaleY = newCanvas.height / rect.height;
        const x = (e.clientX - rect.left) * scaleX;
        const y = (e.clientY - rect.top) * scaleY;
        const col = Math.floor(x / cellSize);
        const row = Math.floor(y / cellSize);

        if (row >= 0 && row < rows && col >= 0 && col < cols) {
            const zoneId = String(grid.grid[row][col]);
            const zoneName = zone_labels[zoneId] || 'Unknown';
            showZoneDetails(zoneName);
        }
    });
}

function drawGridOnCtx(ctx, grid, cellSize, rows, cols, zone_colors) {
    for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
            const zoneId = String(grid.grid[r][c]);
            const color = zone_colors[zoneId] || '#333';
            ctx.fillStyle = color;
            ctx.fillRect(c * cellSize, r * cellSize, cellSize, cellSize);
            ctx.strokeStyle = 'rgba(15, 20, 32, 0.5)';
            ctx.lineWidth = 1;
            ctx.strokeRect(c * cellSize, r * cellSize, cellSize, cellSize);
            ctx.fillStyle = 'rgba(255,255,255,0.04)';
            ctx.fillRect(c * cellSize + 1, r * cellSize + 1, cellSize - 2, 2);
        }
    }
}

function renderMapLegend(zone_colors, zone_labels) {
    const container = document.getElementById('legendItems');
    if (!container) return;

    const zones = appData.zones;
    container.innerHTML = '';

    Object.entries(zones).forEach(([name, info]) => {
        const item = document.createElement('div');
        item.className = 'legend-item';
        item.innerHTML = `
            <div class="legend-color" style="background:${info.color}"></div>
            <span class="legend-label">${name}<br><small style="color:var(--text-hindi); font-family:'Noto Sans Devanagari'">${info.label_hi.split('—')[1]?.trim() || ''}</small></span>
            <span class="legend-pct">${info.area_pct}%</span>
        `;
        item.addEventListener('click', () => showZoneDetails(name));
        container.appendChild(item);
    });
}

function showZoneDetails(zoneName) {
    const infoBox = document.getElementById('selectedZoneInfo');
    if (!infoBox) return;

    const zone = appData.zones[zoneName];
    const nutrients = appData.nutrients[zoneName];

    if (!zone) return;

    let html = `
        <div style="margin-bottom:8px;">
            <span style="display:inline-block;width:12px;height:12px;border-radius:3px;background:${zone.color};margin-right:6px;vertical-align:middle;"></span>
            <strong style="color:${zone.color}">${zoneName}</strong>
        </div>
    `;

    const details = [
        ['Crop (फसल)', zone.crop],
        ['Health (स्वास्थ्य)', `${zone.health} / ${zone.health_hi}`],
        ['Area', `${zone.area_pct}%`],
    ];

    if (nutrients && nutrients.nitrogen.status !== 'N/A') {
        details.push(['Nitrogen (N)', `${nutrients.nitrogen.value} ${nutrients.nitrogen.unit}`]);
        details.push(['Phosphorus (P)', `${nutrients.phosphorus.value} ${nutrients.phosphorus.unit}`]);
        details.push(['Potassium (K)', `${nutrients.potassium.value} ${nutrients.potassium.unit}`]);
    }

    details.forEach(([label, value]) => {
        html += `<div class="zone-detail-row">
            <span class="zone-detail-label">${label}</span>
            <span class="zone-detail-value">${value}</span>
        </div>`;
    });

    infoBox.innerHTML = html;
}

/* ═══════════════════════════════════════════════════════════════
   NUTRIENT SECTION
   ═══════════════════════════════════════════════════════════════ */
function renderNutrientTabs() {
    const container = document.getElementById('nutrientZoneTabs');
    if (!container) return;

    const zones = appData.zones;
    container.innerHTML = '';

    Object.entries(zones).forEach(([name, info]) => {
        const tab = document.createElement('div');
        tab.className = `zone-tab ${name === currentNutrientZone ? 'active' : ''}`;
        tab.innerHTML = `<span class="zone-tab-dot" style="background:${info.color}"></span> ${name}`;
        tab.addEventListener('click', () => {
            currentNutrientZone = name;
            container.querySelectorAll('.zone-tab').forEach(t => t.classList.remove('active'));
            tab.classList.add('active');
            renderNutrients(name);
        });
        container.appendChild(tab);
    });
}

function renderNutrients(zoneName) {
    const container = document.getElementById('nutrientGrid');
    if (!container) return;

    const nutrients = appData.nutrients[zoneName];
    if (!nutrients) return;

    const nutrientMeta = {
        nitrogen:       { icon: '🧪', name: 'Nitrogen (नाइट्रोजन)',         max: 350 },
        phosphorus:     { icon: '💊', name: 'Phosphorus (फॉस्फोरस)',       max: 30 },
        potassium:      { icon: '⚡', name: 'Potassium (पोटैशियम)',         max: 250 },
        organic_carbon: { icon: '🌿', name: 'Organic Carbon (जैविक कार्बन)', max: 1.0 },
        ph:             { icon: '🔬', name: 'Soil pH (मिट्टी pH)',           max: 14 },
    };

    container.innerHTML = '';

    Object.entries(nutrients).forEach(([key, info]) => {
        const meta = nutrientMeta[key];
        const pct = info.value > 0 ? Math.min(100, (info.value / meta.max) * 100) : 0;
        const statusClass = getStatusClass(info.status);
        const barClass = getBarClass(info.status);

        const card = document.createElement('div');
        card.className = 'nutrient-card';
        card.innerHTML = `
            <div class="nutrient-card-header">
                <span class="nutrient-name">${meta.icon} ${meta.name.split('(')[0].trim()}</span>
                <span class="nutrient-status ${statusClass}">${info.status.toUpperCase()}</span>
            </div>
            <div class="nutrient-value-row">
                <span class="nutrient-value">${info.value || '—'}</span>
                <span class="nutrient-unit">${info.unit}</span>
            </div>
            <div class="nutrient-bar-track">
                <div class="nutrient-bar-fill ${barClass}" style="width:0%" data-target="${pct}"></div>
            </div>
            <div class="nutrient-hindi">${info.status_hi}</div>
        `;

        container.appendChild(card);

        // Animate bar
        setTimeout(() => {
            const bar = card.querySelector('.nutrient-bar-fill');
            if (bar) bar.style.width = bar.dataset.target + '%';
        }, 100);
    });
}

function getStatusClass(status) {
    const s = status.toLowerCase().replace(/\s+/g, '-');
    const map = {
        'adequate': 'nutrient-status--adequate',
        'good': 'nutrient-status--good',
        'neutral': 'nutrient-status--neutral',
        'moderate': 'nutrient-status--moderate',
        'slightly-alkaline': 'nutrient-status--moderate',
        'low': 'nutrient-status--low',
        'deficient': 'nutrient-status--deficient',
        'alkaline': 'nutrient-status--low',
        'very-low': 'nutrient-status--very-low',
        'highly-alkaline': 'nutrient-status--very-low',
        'n/a': 'nutrient-status--na',
    };
    return map[s] || 'nutrient-status--na';
}

function getBarClass(status) {
    const s = status.toLowerCase();
    if (['adequate', 'good', 'neutral'].includes(s)) return 'nutrient-bar-fill--adequate';
    if (['moderate', 'slightly alkaline'].includes(s)) return 'nutrient-bar-fill--moderate';
    if (['low', 'deficient', 'alkaline'].includes(s)) return 'nutrient-bar-fill--deficient';
    if (['very low', 'highly alkaline'].includes(s)) return 'nutrient-bar-fill--very-low';
    return '';
}

/* ═══════════════════════════════════════════════════════════════
   NDVI FULL CHART
   ═══════════════════════════════════════════════════════════════ */
function renderNdviChart() {
    const ctx = document.getElementById('ndviFullChart')?.getContext('2d');
    if (!ctx) return;

    const ndvi = appData.ndvi;
    const zones = appData.zones;
    if (!ndvi || !zones) return;

    const datasets = Object.entries(ndvi.trends).map(([zoneName, values]) => {
        const zone = zones[zoneName];
        return {
            label: zoneName,
            data: values,
            borderColor: zone?.color || '#888',
            backgroundColor: (zone?.color || '#888') + '18',
            borderWidth: 2.5,
            pointRadius: 5,
            pointBackgroundColor: zone?.color || '#888',
            pointBorderColor: '#0f1420',
            pointBorderWidth: 2,
            pointHoverRadius: 8,
            tension: 0.35,
            fill: false,
        };
    });

    if (charts.ndviFull) charts.ndviFull.destroy();

    charts.ndviFull = new Chart(ctx, {
        type: 'line',
        data: {
            labels: ndvi.months,
            datasets: datasets,
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            interaction: {
                mode: 'index',
                intersect: false,
            },
            plugins: {
                legend: {
                    position: 'top',
                    labels: {
                        color: '#94a3b8',
                        padding: 16,
                        font: { size: 12, weight: 600 },
                        usePointStyle: true,
                        pointStyleWidth: 10,
                    }
                },
                tooltip: {
                    backgroundColor: '#1e2740',
                    titleColor: '#f1f5f9',
                    bodyColor: '#94a3b8',
                    borderColor: '#2d3a50',
                    borderWidth: 1,
                    cornerRadius: 8,
                    padding: 14,
                    callbacks: {
                        label: (ctx) => ` ${ctx.dataset.label}: ${ctx.parsed.y.toFixed(3)}`
                    }
                }
            },
            scales: {
                x: {
                    grid: { color: 'rgba(30,41,59,0.4)', drawBorder: false },
                    ticks: { color: '#64748b', font: { size: 12, weight: 500 } }
                },
                y: {
                    min: 0, max: 0.9,
                    title: {
                        display: true,
                        text: 'NDVI Value',
                        color: '#64748b',
                        font: { size: 12 },
                    },
                    grid: { color: 'rgba(30,41,59,0.4)', drawBorder: false },
                    ticks: { color: '#64748b', font: { size: 11 }, stepSize: 0.1 }
                }
            }
        }
    });

    // Inline legend
    renderNdviInlineLegend();
}

function renderNdviInlineLegend() {
    const container = document.getElementById('ndviLegendInline');
    if (!container || !appData.zones) return;

    container.innerHTML = '';
    Object.entries(appData.zones).forEach(([name, info]) => {
        const item = document.createElement('span');
        item.className = 'legend-inline-item';
        item.innerHTML = `<span class="legend-inline-dot" style="background:${info.color}"></span> ${name}`;
        container.appendChild(item);
    });
}

/* ═══════════════════════════════════════════════════════════════
   ALERTS
   ═══════════════════════════════════════════════════════════════ */
function renderAlerts() {
    const container = document.getElementById('alertsContainer');
    if (!container) return;

    const alerts = appData.alerts;
    if (!alerts || alerts.length === 0) {
        container.innerHTML = `<div class="info-card info-card--green" style="text-align:center;padding:40px;">
            <div class="info-icon">✅</div>
            <h4>No Alerts!</h4>
            <p>All nutrient levels are within acceptable range.</p>
        </div>`;
        return;
    }

    container.innerHTML = '';

    alerts.forEach(alert => {
        const severityIcon = {
            'low': '🟡',
            'deficient': '🟠',
            'very low': '🔴',
        }[alert.status] || '⚠️';

        const severityClass = alert.status.replace(/\s+/g, '-');
        const valClass = `alert-val--${severityClass}`;

        const card = document.createElement('div');
        card.className = 'alert-card';
        card.innerHTML = `
            <div class="alert-severity alert-severity--${severityClass}">${severityIcon}</div>
            <div class="alert-body">
                <div class="alert-title">${alert.nutrient} — ${alert.zone}</div>
                <div class="alert-subtitle">
                    ${alert.status.toUpperCase()} · ${alert.status_hi}
                </div>
            </div>
            <div class="alert-value-badge">
                <div class="alert-val ${valClass}">${alert.value}</div>
                <div class="alert-val-unit">${alert.unit}</div>
            </div>
        `;

        container.appendChild(card);
    });
}

/* ═══════════════════════════════════════════════════════════════
   RECOMMENDATIONS
   ═══════════════════════════════════════════════════════════════ */
function renderRecommendations() {
    const container = document.getElementById('recommendationsGrid');
    if (!container) return;

    const recs = appData.recommendations;
    if (!recs) return;

    container.innerHTML = '';

    const priorityIcons = {
        'low': '✅',
        'medium': '🟡',
        'high': '🟠',
        'critical': '🔴',
        'info': 'ℹ️',
    };

    Object.entries(recs).forEach(([zoneName, rec]) => {
        const card = document.createElement('div');
        card.className = 'rec-card';

        card.innerHTML = `
            <div class="rec-card-header">
                <div class="rec-priority rec-priority--${rec.priority}">
                    ${priorityIcons[rec.priority] || '📋'}
                </div>
                <div class="rec-header-text">
                    <div class="rec-title">${rec.title}</div>
                    <div class="rec-title-hi">${rec.title_hi}</div>
                </div>
                <span class="rec-zone-badge">${zoneName}</span>
                <span class="rec-toggle-icon">▼</span>
            </div>
            <div class="rec-card-body">
                <div class="rec-actions">
                    ${rec.actions.map(a => `
                        <div class="rec-action">
                            <span class="rec-action-bullet">→</span>
                            <div>
                                <span class="rec-action-text">${a.en}</span>
                                <span class="rec-action-hindi">${a.hi}</span>
                            </div>
                        </div>
                    `).join('')}
                </div>
            </div>
        `;

        // Toggle expand
        const header = card.querySelector('.rec-card-header');
        header.addEventListener('click', () => {
            card.classList.toggle('open');
        });

        container.appendChild(card);
    });

    // Auto-open critical/high priority
    container.querySelectorAll('.rec-card').forEach(card => {
        const badge = card.querySelector('.rec-zone-badge');
        if (badge && (badge.textContent.includes('Zone C') || badge.textContent.includes('Zone D'))) {
            card.classList.add('open');
        }
    });
}
