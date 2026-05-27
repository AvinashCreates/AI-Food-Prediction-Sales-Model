/* ═══════════════════════════════════════════════
   CANTEEN PRO v2.0 — FULL APPLICATION
   ═══════════════════════════════════════════════ */
(function () {
    'use strict';

    const $ = s => document.querySelector(s);
    const $$ = s => document.querySelectorAll(s);

    // ─── State ────────────────────────────────────
    let mainChart = null;
    let weeklyChart = null;
    let monthlyChart = null;
    let weatherChart = null;
    let historyData = [];

    // ─── Chart.js Global Config ───────────────────
    Chart.defaults.color = 'rgba(255,255,255,0.35)';
    Chart.defaults.font.family = "'Outfit', sans-serif";
    Chart.defaults.font.size = 11;

    // ─── Init ─────────────────────────────────────
    function init() {
        updateClock();
        setInterval(updateClock, 1000);
        loadHistory();
        bindNav();
        bindPredictForm();
        bindRecForm();
        bindInsights();
        bindChartToggles();
        bindMobileMenu();
        bindEventToggle();
        runEntryAnimations();
    }

    // ─── Clock ────────────────────────────────────
    function updateClock() {
        const now = new Date();
        const o = { weekday:'short', month:'short', day:'numeric', hour:'2-digit', minute:'2-digit', second:'2-digit', hour12:true };
        $('#clock').textContent = now.toLocaleString('en-US', o);
    }

    // ─── Load History ─────────────────────────────
    async function loadHistory() {
        try {
            const res = await fetch('/api/history');
            historyData = await res.json();
            populateHistoryTable(historyData.slice(-7));
            initMainChart();
        } catch (e) { console.error('History load error:', e); }
    }

    function populateHistoryTable(data) {
        const weatherIcons = { Sunny:'☀️', Cloudy:'☁️', Rainy:'🌧️' };
        $('#history-body').innerHTML = data.map(d => `
            <tr>
                <td>${d.date.slice(5)}</td>
                <td>${d.day.slice(0,3)}</td>
                <td>${weatherIcons[d.weather] || d.weather}</td>
                <td class="${d.event ? 'event-yes' : 'event-no'}">${d.event ? '✦' : '—'}</td>
                <td>${d.breakfast}</td>
                <td>${d.lunch}</td>
                <td>${d.dinner}</td>
            </tr>
        `).join('');
    }

    // ─── Main Chart ───────────────────────────────
    function initMainChart() {
        const ctx = $('#main-chart').getContext('2d');
        const last7 = historyData.slice(-7);
        const labels = last7.map(d => d.day.slice(0, 3));
        const lunch = last7.map(d => d.lunch);

        mainChart = new Chart(ctx, {
            type: 'line',
            data: {
                labels,
                datasets: [
                    {
                        label: 'Historical (Lunch)',
                        data: lunch,
                        borderColor: 'rgba(255,255,255,0.2)',
                        backgroundColor: 'rgba(255,255,255,0.02)',
                        borderWidth: 2, borderDash: [5, 3], fill: true, tension: 0.4,
                        pointRadius: 3, pointBackgroundColor: 'rgba(255,255,255,0.3)',
                    },
                    {
                        label: "AI Prediction",
                        data: [],
                        borderColor: '#FF5E00',
                        backgroundColor: 'rgba(255,94,0,0.04)',
                        borderWidth: 2.5, fill: true, tension: 0.4,
                        pointRadius: 4, pointBackgroundColor: '#FF5E00', pointBorderColor: '#000', pointBorderWidth: 2,
                    }
                ],
            },
            options: chartOpts(),
        });
    }

    function chartOpts(stacked) {
        return {
            responsive: true, maintainAspectRatio: false,
            interaction: { mode: 'index', intersect: false },
            plugins: {
                legend: { display: false },
                tooltip: {
                    backgroundColor: 'rgba(8,8,8,0.95)', titleColor: '#FF5E00', bodyColor: '#fff',
                    borderColor: 'rgba(255,94,0,0.15)', borderWidth: 1, cornerRadius: 10, padding: 10,
                },
            },
            scales: {
                x: { grid: { color: 'rgba(255,255,255,0.03)', drawBorder: false }, border: { display: false } },
                y: { grid: { color: 'rgba(255,255,255,0.03)', drawBorder: false }, border: { display: false }, beginAtZero: true,
                    ...(stacked ? { stacked: true } : {})
                },
            },
        };
    }

    function updateMainChart(qty, mealKey) {
        if (!mainChart) return;
        const last7 = historyData.slice(-7);
        const hist = last7.map(d => d[mealKey] || d.lunch);
        mainChart.data.datasets[0].data = hist;
        mainChart.data.datasets[0].label = `Historical (${cap(mealKey)})`;
        mainChart.data.datasets[1].data = last7.map(() => qty);
        mainChart.update('active');
    }

    // ─── Navigation ───────────────────────────────
    function bindNav() {
        $$('.nav-item').forEach(item => {
            item.addEventListener('click', e => {
                e.preventDefault();
                const page = item.dataset.page;
                switchPage(page, item);
            });
        });
    }

    function switchPage(page, navItem) {
        $$('.nav-item').forEach(n => n.classList.remove('active'));
        if (navItem) navItem.classList.add('active');
        else {
            const found = $(`.nav-item[data-page="${page}"]`);
            if (found) found.classList.add('active');
        }
        $$('.page').forEach(p => p.classList.remove('active'));
        const target = $(`#page-${page}`);
        if (target) {
            target.classList.add('active');
            // Animate page entry
            gsap.fromTo(target, { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 0.35, ease: 'power2.out' });
        }
        $('#bc-page').textContent = cap(page);
        $('#sidebar').classList.remove('open');

        // Auto-load data for analytics pages
        if (page === 'weekly') loadWeekly();
        if (page === 'monthly') loadMonthly();
        if (page === 'insights') loadInsights('weekly');
    }

    function bindMobileMenu() {
        $('#mobile-menu').addEventListener('click', () => $('#sidebar').classList.toggle('open'));
    }

    // ─── Event Toggle ─────────────────────────────
    function bindEventToggle() {
        const el = $('#f-event');
        const lbl = $('#event-label');
        el.addEventListener('change', () => {
            lbl.textContent = el.checked ? '🎉 Yes' : 'Off';
        });
    }

    // ─── Predict Form ─────────────────────────────
    function bindPredictForm() {
        $('#predict-form').addEventListener('submit', async e => {
            e.preventDefault();
            const day = $('#f-day').value, meal = $('#f-meal').value, weather = $('#f-weather').value, event = $('#f-event').checked;
            if (!day || !meal || !weather) return;

            setLoading(true);
            try {
                const res = await fetch('/api/predict', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ day, mealTime: meal, weather, specialEvent: event }),
                });
                if (!res.ok) { const e = await res.json().catch(() => ({})); throw new Error(e.error || 'Failed'); }
                const data = await res.json();
                showResults(data);
                updateMainChart(data.predicted_qty, meal.toLowerCase());
                updateStatCards(data);
            } catch (err) {
                console.error(err);
                $('#results-empty').style.display = 'flex';
                $('#results-empty').querySelector('p').innerHTML = `<span style="color:var(--red)">⚠️ ${err.message}</span>`;
                $('#results-body').style.display = 'none';
            } finally {
                setLoading(false);
            }
        });
    }

    function setLoading(on) {
        const btn = $('#predict-btn');
        const scan = $('#scanline');
        if (on) {
            btn.classList.add('loading');
            $('#btn-txt').textContent = 'Analyzing...';
            scan.classList.add('active');
            $('#results-empty').style.display = 'none';
            $('#results-body').style.display = 'none';
        } else {
            btn.classList.remove('loading');
            $('#btn-txt').textContent = 'Generate Prediction';
            scan.classList.remove('active');
        }
    }

    function showResults(data) {
        const body = $('#results-body');
        body.style.display = 'block';
        $('#results-empty').style.display = 'none';

        animNum($('#r-qty'), 0, data.predicted_qty || 0, 700);
        const conf = Math.round((data.confidence_score || 0) * 100);
        $('#r-conf').textContent = conf + '%';
        $('#r-conf-bar').style.width = conf + '%';

        const level = (data.demand_level || 'MODERATE').replace(/\s+/g, '_');
        const demandEl = $('#r-demand');
        demandEl.textContent = data.demand_level || 'MODERATE';
        demandEl.className = 'm-value badge-demand demand-' + level;

        $('#r-peak').textContent = data.peak_hour || '—';
        $('#r-reason').textContent = data.reasoning_summary || '—';

        // Tips
        if (data.preparation_tips && data.preparation_tips.length) {
            $('#tips-row').style.display = 'block';
            $('#r-tips').innerHTML = data.preparation_tips.map(t => `<li>${t}</li>`).join('');
        } else { $('#tips-row').style.display = 'none'; }

        // Trending
        if (data.trending_items && data.trending_items.length) {
            $('#trending-row').style.display = 'block';
            $('#r-trending').innerHTML = data.trending_items.map(t => `<span class="trend-chip">${t}</span>`).join('');
        } else { $('#trending-row').style.display = 'none'; }

        gsap.fromTo(body, { opacity: 0, y: 16 }, { opacity: 1, y: 0, duration: 0.45, ease: 'power3.out' });
    }

    function updateStatCards(data) {
        if (data.predicted_qty) animNum($('#stat-total'), 0, data.predicted_qty, 600);
        if (data.peak_hour) $('#stat-peak').textContent = data.peak_hour;
        if (data.demand_level) {
            const w = $('#f-weather').value;
            $('#stat-weather').textContent = w === 'Rainy' ? '+40% Hot' : w === 'Cloudy' ? '+10%' : 'Normal';
        }
    }

    // ─── Chart Type Toggle ────────────────────────
    function bindChartToggles() {
        $('#chart-line-btn').addEventListener('click', () => {
            if (!mainChart) return;
            $('#chart-line-btn').classList.add('active');
            $('#chart-bar-btn').classList.remove('active');
            mainChart.config.type = 'line';
            mainChart.update();
        });
        $('#chart-bar-btn').addEventListener('click', () => {
            if (!mainChart) return;
            $('#chart-bar-btn').classList.add('active');
            $('#chart-line-btn').classList.remove('active');
            mainChart.config.type = 'bar';
            mainChart.update();
        });
    }

    // ═══ WEEKLY ANALYTICS ═══
    async function loadWeekly() {
        const loader = $('#weekly-loader');
        const content = $('#weekly-content');
        loader.style.display = 'flex';
        content.style.display = 'none';

        try {
            const res = await fetch('/api/analytics/weekly');
            const data = await res.json();

            // Stats
            $('#weekly-stats').innerHTML = `
                <div class="stat-card glass"><div class="stat-icon" style="--accent:#FF5E00"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2"/><circle cx="9" cy="7" r="4"/></svg></div><div class="stat-body"><span class="stat-label">Total Meals (7d)</span><span class="stat-value">${data.totals.total.toLocaleString()}</span></div></div>
                <div class="stat-card glass"><div class="stat-icon" style="--accent:#00D4FF"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 20V10"/><path d="M12 20V4"/><path d="M6 20v-6"/></svg></div><div class="stat-body"><span class="stat-label">Daily Average</span><span class="stat-value">${data.avgDaily}</span></div></div>
                <div class="stat-card glass"><div class="stat-icon" style="--accent:#FFBE0B"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg></div><div class="stat-body"><span class="stat-label">Peak Day</span><span class="stat-value">${data.peakDay.day}</span></div><div class="stat-trend up">${data.peakDay.total}</div></div>
                <div class="stat-card glass"><div class="stat-icon" style="--accent:#A855F7"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/></svg></div><div class="stat-body"><span class="stat-label">Dominant Weather</span><span class="stat-value">${data.dominantWeather}</span></div></div>
            `;

            // Table
            $('#weekly-tbody').innerHTML = data.dailyBreakdown.map(d => `
                <tr><td>${d.date.slice(5)}</td><td>${d.day.slice(0,3)}</td><td>${d.weather}</td><td>${d.breakfast}</td><td>${d.lunch}</td><td>${d.dinner}</td><td style="font-weight:700;color:var(--neon)">${d.breakfast+d.lunch+d.dinner}</td></tr>
            `).join('');

            // Chart
            if (weeklyChart) weeklyChart.destroy();
            const ctx = $('#weekly-chart').getContext('2d');
            const labels = data.dailyBreakdown.map(d => d.day.slice(0, 3));
            weeklyChart = new Chart(ctx, {
                type: 'bar',
                data: {
                    labels,
                    datasets: [
                        { label:'Breakfast', data:data.dailyBreakdown.map(d=>d.breakfast), backgroundColor:'rgba(255,94,0,0.3)', borderColor:'#FF5E00', borderWidth:1, borderRadius:4 },
                        { label:'Lunch', data:data.dailyBreakdown.map(d=>d.lunch), backgroundColor:'rgba(0,212,255,0.3)', borderColor:'#00D4FF', borderWidth:1, borderRadius:4 },
                        { label:'Dinner', data:data.dailyBreakdown.map(d=>d.dinner), backgroundColor:'rgba(168,85,247,0.3)', borderColor:'#A855F7', borderWidth:1, borderRadius:4 },
                    ],
                },
                options: { ...chartOpts(true), plugins: { legend: { display: true, labels: { color:'rgba(255,255,255,0.5)', boxWidth:10, padding:14 } } } },
            });

            loader.style.display = 'none';
            content.style.display = 'block';
            gsap.from('#weekly-content .stat-card', { y: 20, opacity: 0, stagger: 0.08, duration: 0.4, ease: 'power2.out' });
            gsap.from('#weekly-chart-card', { y: 20, opacity: 0, duration: 0.4, delay: 0.3, ease: 'power2.out' });
        } catch (e) {
            console.error(e);
            loader.innerHTML = '<span style="color:var(--red)">Failed to load weekly data</span>';
        }
    }

    // ═══ MONTHLY ANALYTICS ═══
    async function loadMonthly() {
        const loader = $('#monthly-loader');
        const content = $('#monthly-content');
        loader.style.display = 'flex';
        content.style.display = 'none';

        try {
            const res = await fetch('/api/analytics/monthly');
            const data = await res.json();

            // Stats
            $('#monthly-stats').innerHTML = `
                <div class="stat-card glass"><div class="stat-icon" style="--accent:#FF5E00"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2"/><circle cx="9" cy="7" r="4"/></svg></div><div class="stat-body"><span class="stat-label">Total Meals (30d)</span><span class="stat-value">${data.totals.total.toLocaleString()}</span></div></div>
                <div class="stat-card glass"><div class="stat-icon" style="--accent:#00D4FF"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 20V10"/><path d="M12 20V4"/><path d="M6 20v-6"/></svg></div><div class="stat-body"><span class="stat-label">Daily Average</span><span class="stat-value">${data.avgDaily}</span></div></div>
                <div class="stat-card glass"><div class="stat-icon" style="--accent:#FFBE0B"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg></div><div class="stat-body"><span class="stat-label">Peak Day</span><span class="stat-value">${data.peakDay.day}</span></div><div class="stat-trend up">${data.peakDay.total}</div></div>
                <div class="stat-card glass"><div class="stat-icon" style="--accent:#A855F7"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 12h-4l-3 9L9 3l-3 9H2"/></svg></div><div class="stat-body"><span class="stat-label">Breakfast Total</span><span class="stat-value">${data.totals.breakfast.toLocaleString()}</span></div></div>
            `;

            // 30-day trend chart
            if (monthlyChart) monthlyChart.destroy();
            const ctx1 = $('#monthly-chart').getContext('2d');
            monthlyChart = new Chart(ctx1, {
                type: 'line',
                data: {
                    labels: data.dailyBreakdown.map(d => d.date.slice(5)),
                    datasets: [
                        { label:'Lunch', data:data.dailyBreakdown.map(d=>d.lunch), borderColor:'#FF5E00', backgroundColor:'rgba(255,94,0,0.03)', borderWidth:2, fill:true, tension:0.3, pointRadius:2 },
                        { label:'Dinner', data:data.dailyBreakdown.map(d=>d.dinner), borderColor:'#A855F7', backgroundColor:'rgba(168,85,247,0.03)', borderWidth:1.5, fill:true, tension:0.3, pointRadius:2 },
                        { label:'Breakfast', data:data.dailyBreakdown.map(d=>d.breakfast), borderColor:'#00D4FF', backgroundColor:'rgba(0,212,255,0.03)', borderWidth:1.5, fill:true, tension:0.3, pointRadius:2 },
                    ],
                },
                options: { ...chartOpts(), plugins: { legend: { display:true, labels: { color:'rgba(255,255,255,0.5)', boxWidth:10 } } } },
            });

            // Weather impact chart
            if (weatherChart) weatherChart.destroy();
            const ctx2 = $('#weather-chart').getContext('2d');
            const wLabels = Object.keys(data.weatherImpact);
            const wVals = Object.values(data.weatherImpact);
            const wColors = wLabels.map(w => w === 'Rainy' ? '#00D4FF' : w === 'Cloudy' ? '#A855F7' : '#FFBE0B');
            weatherChart = new Chart(ctx2, {
                type: 'bar',
                data: {
                    labels: wLabels,
                    datasets: [{ label:'Avg Daily Total', data:wVals, backgroundColor:wColors.map(c=>c+'44'), borderColor:wColors, borderWidth:1.5, borderRadius:6 }],
                },
                options: { ...chartOpts(), plugins: { legend: { display:false } } },
            });

            // Weeks grid
            $('#weeks-grid').innerHTML = data.weeks.map(w => `
                <div class="week-box glass"><h4>Week ${w.weekNum}</h4><div class="wb-val">${w.total.toLocaleString()}</div><div class="wb-avg">Avg: ${w.avg}/day</div></div>
            `).join('');

            loader.style.display = 'none';
            content.style.display = 'block';
            gsap.from('#monthly-content .stat-card', { y: 20, opacity: 0, stagger: 0.08, duration: 0.4, ease: 'power2.out' });
            gsap.from('#monthly-chart-card, #monthly-weather-card', { y: 20, opacity: 0, stagger: 0.1, duration: 0.4, delay: 0.2, ease: 'power2.out' });
            gsap.from('.week-box', { scale: 0.9, opacity: 0, stagger: 0.06, duration: 0.35, delay: 0.4, ease: 'back.out(1.5)' });
        } catch (e) {
            console.error(e);
            loader.innerHTML = '<span style="color:var(--red)">Failed to load monthly data</span>';
        }
    }

    // ═══ RECOMMENDATIONS ═══
    function bindRecForm() {
        $('#rec-form').addEventListener('submit', async e => {
            e.preventDefault();
            const day = $('#r-day').value, meal = $('#r-meal').value, weather = $('#r-weather').value;
            if (!day || !meal || !weather) return;

            const btn = $('#rec-btn');
            const scan = $('#rec-scanline');
            const results = $('#rec-results');
            btn.classList.add('loading');
            $('#rec-btn-txt').textContent = 'Generating...';
            scan.style.display = 'flex';
            scan.classList.add('active');
            results.style.display = 'none';

            try {
                const res = await fetch('/api/recommend', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ day, mealTime: meal, weather, specialEvent: false }),
                });
                if (!res.ok) throw new Error((await res.json().catch(()=>({}))).error || 'Failed');
                const data = await res.json();

                // Render items
                $('#rec-grid').innerHTML = (data.menu_recommendations || []).map(item => `
                    <div class="rec-item glass" data-priority="${item.priority}">
                        <div class="rec-item-header">
                            <span class="rec-item-name">${item.item}</span>
                            <span class="rec-item-cat">${item.category}</span>
                        </div>
                        <div class="rec-item-demand">Est. demand: <strong>${item.estimated_demand}</strong> servings</div>
                        <div class="rec-item-reason">${item.reason}</div>
                        <span class="rec-priority ${item.priority}">${item.priority}</span>
                    </div>
                `).join('');

                // Suggestion & Waste tip
                $('#rec-suggestion').innerHTML = `<h3>💡 Special Suggestion</h3><p>${data.special_suggestion || '—'}</p>`;
                $('#rec-waste').innerHTML = `<h3>♻️ Waste Reduction</h3><p>${data.waste_reduction_tip || '—'}</p>`;

                scan.style.display = 'none';
                scan.classList.remove('active');
                results.style.display = 'block';

                gsap.from('.rec-item', { y: 24, opacity: 0, stagger: 0.06, duration: 0.4, ease: 'power3.out' });
                gsap.from('.suggestion-card', { y: 16, opacity: 0, stagger: 0.1, duration: 0.35, delay: 0.3, ease: 'power2.out' });
            } catch (err) {
                console.error(err);
                scan.style.display = 'none';
                scan.classList.remove('active');
                results.style.display = 'block';
                $('#rec-grid').innerHTML = `<div class="glass" style="padding:24px;color:var(--red)">⚠️ ${err.message}</div>`;
            } finally {
                btn.classList.remove('loading');
                $('#rec-btn-txt').textContent = 'Get Recommendations';
            }
        });
    }

    // ═══ AI INSIGHTS ═══
    function bindInsights() {
        $('#insight-weekly-btn').addEventListener('click', () => {
            $('#insight-weekly-btn').classList.add('active');
            $('#insight-monthly-btn').classList.remove('active');
            loadInsights('weekly');
        });
        $('#insight-monthly-btn').addEventListener('click', () => {
            $('#insight-monthly-btn').classList.add('active');
            $('#insight-weekly-btn').classList.remove('active');
            loadInsights('monthly');
        });
    }

    async function loadInsights(tf) {
        const scan = $('#insight-scanline');
        const results = $('#insight-results');
        scan.style.display = 'flex';
        scan.classList.add('active');
        results.style.display = 'none';

        try {
            const res = await fetch('/api/insights', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ timeframe: tf }),
            });
            if (!res.ok) throw new Error((await res.json().catch(()=>({}))).error || 'Failed');
            const data = await res.json();

            // Stats row
            $('#insight-stats').innerHTML = `
                <div class="stat-card glass"><div class="stat-icon" style="--accent:#FF5E00"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 12h-4l-3 9L9 3l-3 9H2"/></svg></div><div class="stat-body"><span class="stat-label">Efficiency Score</span><span class="stat-value">${data.efficiency_score || 0}%</span></div></div>
                <div class="stat-card glass"><div class="stat-icon" style="--accent:#00D4FF"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M23 6l-9.5 9.5-5-5L1 18"/></svg></div><div class="stat-body"><span class="stat-label">Demand Trend</span><span class="stat-value">${data.demand_trend || '—'}</span></div></div>
                <div class="stat-card glass" style="grid-column:span 2"><div class="stat-icon" style="--accent:#FFBE0B"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/></svg></div><div class="stat-body"><span class="stat-label">Cost Saving Opportunity</span><span class="stat-value" style="font-size:.88rem;font-weight:500">${data.cost_saving_opportunity || '—'}</span></div></div>
            `;

            // Insight cards
            $('#insights-grid').innerHTML = (data.insights || []).map(i => `
                <div class="insight-card glass" data-impact="${i.impact}">
                    <div class="insight-icon">${i.icon || '📊'}</div>
                    <div class="insight-title">${i.title}</div>
                    <div class="insight-desc">${i.description}</div>
                    <span class="insight-impact ${i.impact}">${i.impact} Impact</span>
                </div>
            `).join('');

            scan.style.display = 'none';
            scan.classList.remove('active');
            results.style.display = 'block';
            gsap.from('#insight-stats .stat-card', { y: 20, opacity: 0, stagger: 0.08, duration: 0.4, ease: 'power2.out' });
            gsap.from('.insight-card', { y: 24, opacity: 0, stagger: 0.08, duration: 0.4, delay: 0.2, ease: 'power3.out' });
        } catch (err) {
            console.error(err);
            scan.style.display = 'none';
            scan.classList.remove('active');
            results.style.display = 'block';
            $('#insights-grid').innerHTML = `<div class="glass" style="padding:24px;color:var(--red)">⚠️ ${err.message}</div>`;
        }
    }

    // ─── GSAP Entry Animations ────────────────────
    function runEntryAnimations() {
        gsap.from('.sidebar', { x: -30, opacity: 0, duration: 0.5, ease: 'power3.out' });
        gsap.from('.nav-item', { x: -14, opacity: 0, duration: 0.3, stagger: 0.05, ease: 'power2.out', delay: 0.2 });
        gsap.from('.topbar', { y: -16, opacity: 0, duration: 0.35, ease: 'power2.out' });
        gsap.from('.stat-card', { y: 24, opacity: 0, duration: 0.4, stagger: 0.08, ease: 'power3.out', delay: 0.15 });
        gsap.from('.dash-grid > .glass', { y: 30, opacity: 0, duration: 0.4, stagger: 0.1, ease: 'power3.out', delay: 0.35 });
    }

    // ─── Utilities ────────────────────────────────
    function animNum(el, from, to, dur) {
        const start = performance.now();
        const diff = to - from;
        (function tick(ts) {
            const p = Math.min((ts - start) / dur, 1);
            const e = 1 - Math.pow(1 - p, 3);
            el.textContent = Math.round(from + diff * e);
            if (p < 1) requestAnimationFrame(tick);
        })(start);
    }

    function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }

    // ─── Boot ─────────────────────────────────────
    document.addEventListener('DOMContentLoaded', init);
})();
