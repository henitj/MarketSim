/**
 * MarketSim Pro — Game Engine
 *
 * A complete stock market simulator with:
 * - 8 stocks with randomized per-run behavior
 * - Market/limit orders, dividends, achievements
 * - Market regime cycling (bull/bear/volatile/calm)
 * - S&P 500 benchmark tracking
 * - 10-year simulation with detailed end report
 */


/* ==========================================================================
   1. UTILITIES
   ========================================================================== */

const $ = (id) => document.getElementById(id);
const $$ = (sel) => document.querySelectorAll(sel);

const clamp = (val, min, max) => Math.max(min, Math.min(max, val));
const lerp = (a, b, t) => a + (b - a) * t;
const rand = (min, max) => min + Math.random() * (max - min);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

/** Box-Muller transform for normal distribution */
function gaussianRandom() {
    let u = 0, v = 0;
    while (!u) u = Math.random();
    while (!v) v = Math.random();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

/** Format a dollar value with appropriate suffix */
function formatMoney(val, decimals = 2) {
    const abs = Math.abs(val);
    if (abs >= 1e9) return '$' + (val / 1e9).toFixed(1) + 'B';
    if (abs >= 1e6) return '$' + (val / 1e6).toFixed(1) + 'M';
    if (abs >= 1e5) return '$' + (val / 1e3).toFixed(1) + 'K';
    return '$' + val.toFixed(decimals);
}

/** Format a percentage with sign */
function formatPct(val) {
    return (val >= 0 ? '+' : '') + val.toFixed(2) + '%';
}

/** Format a Date as "Mon YYYY" */
function formatDate(date) {
    const months = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');
    return months[date.getMonth()] + ' ' + date.getFullYear();
}


/* ==========================================================================
   2. DATA DEFINITIONS
   ========================================================================== */

/** The 8 companies available to trade */
const COMPANIES = [
    { ticker: 'NVTK', name: 'NovaTech Systems',  sector: 'Technology',    color: '#2563eb', baseDivYield: 0.005 },
    { ticker: 'GREN', name: 'GreenEdge Energy',   sector: 'Clean Energy',  color: '#16a34a', baseDivYield: 0.008 },
    { ticker: 'MEDX', name: 'MedAxis Biotech',    sector: 'Healthcare',    color: '#dc2626', baseDivYield: 0.003 },
    { ticker: 'FNBK', name: 'FinBank Digital',    sector: 'Financials',    color: '#d97706', baseDivYield: 0.020 },
    { ticker: 'CYBS', name: 'CyberShield Corp',   sector: 'Cybersecurity', color: '#7c3aed', baseDivYield: 0.002 },
    { ticker: 'ORBT', name: 'Orbit Aerospace',    sector: 'Aerospace',     color: '#0891b2', baseDivYield: 0.004 },
    { ticker: 'LUXR', name: 'Luxor Brands',       sector: 'Consumer',      color: '#db2777', baseDivYield: 0.015 },
    { ticker: 'QBIT', name: 'QBit Quantum',       sector: 'Deep Tech',     color: '#ea580c', baseDivYield: 0.000 },
];

/** Market-wide events that affect all stocks */
const MARKET_EVENTS = [
    { type: 'neg', title: 'Market Crash',        body: 'Panic selling cascades through every sector.',            impact: [-0.10, -0.22], prob: 0.0018 },
    { type: 'pos', title: 'Bull Rally',          body: 'Euphoric buying sweeps all markets.',                     impact: [0.07, 0.16],   prob: 0.0025 },
    { type: 'pos', title: 'Fed Cuts Rates',      body: 'Surprise rate cut fuels risk appetite.',                  impact: [0.03, 0.08],   prob: 0.005  },
    { type: 'neg', title: 'Fed Hikes Rates',     body: 'Aggressive hike crushes valuations.',                     impact: [-0.03, -0.08], prob: 0.005  },
    { type: 'neg', title: 'Recession Warning',   body: 'GDP turns negative for second quarter.',                  impact: [-0.05, -0.13], prob: 0.003  },
    { type: 'pos', title: 'Economic Boom',       body: 'GDP growth smashes all expectations.',                    impact: [0.04, 0.10],   prob: 0.003  },
    { type: 'neg', title: 'Inflation Surges',    body: 'CPI hits highest reading in decades.',                    impact: [-0.03, -0.08], prob: 0.004  },
    { type: 'pos', title: 'Stimulus Package',    body: 'Massive fiscal stimulus floods markets.',                 impact: [0.05, 0.11],   prob: 0.003  },
    { type: 'neg', title: 'Geopolitical Crisis', body: 'Military tensions rattle global markets.',                impact: [-0.04, -0.10], prob: 0.003  },
    { type: 'pos', title: 'Trade Deal',          body: 'Major economies sign trade agreement.',                   impact: [0.03, 0.07],   prob: 0.004  },
];

/** Stock-specific events that target one company */
const STOCK_EVENTS = [
    { type: 'pos', title: 'Breakthrough Product',    body: 'Revolutionary product exceeds expectations.',         impact: [0.08, 0.22],   prob: 0.004 },
    { type: 'neg', title: 'Regulatory Crackdown',    body: 'Government launches major investigation.',            impact: [-0.07, -0.15], prob: 0.004 },
    { type: 'pos', title: 'Record Contract',         body: 'Largest contract in company history.',                impact: [0.08, 0.20],   prob: 0.003 },
    { type: 'neg', title: 'Earnings Disaster',       body: 'Results miss estimates badly.',                       impact: [-0.08, -0.18], prob: 0.004 },
    { type: 'pos', title: 'Acquisition Offer',       body: 'Buyout offer at 35% premium.',                       impact: [0.10, 0.25],   prob: 0.003 },
    { type: 'neg', title: 'Product Recall',          body: 'Safety issue forces nationwide recall.',              impact: [-0.06, -0.14], prob: 0.004 },
    { type: 'pos', title: 'Analyst Upgrade',         body: 'Major banks upgrade to Strong Buy.',                  impact: [0.05, 0.13],   prob: 0.005 },
    { type: 'neg', title: 'CEO Resigns',             body: 'CEO departs amid internal turmoil.',                  impact: [-0.05, -0.12], prob: 0.004 },
    { type: 'pos', title: 'Patent Victory',          body: 'Landmark ruling blocks competitors.',                 impact: [0.07, 0.16],   prob: 0.004 },
    { type: 'neg', title: 'Data Breach',             body: 'Millions of records exposed.',                        impact: [-0.08, -0.16], prob: 0.004 },
    { type: 'pos', title: 'Strategic Partnership',   body: 'Transformative deal with tech giant.',                impact: [0.06, 0.14],   prob: 0.004 },
    { type: 'neg', title: 'Supply Crisis',           body: 'Critical supply chain failures.',                     impact: [-0.06, -0.13], prob: 0.004 },
];

/** Achievements the player can unlock */
const ACHIEVEMENTS = {
    first_trade:  { icon: '🎯', title: 'First Trade',      desc: 'Execute your first trade' },
    double_up:    { icon: '📈', title: 'Double Up',         desc: 'Portfolio reaches $20,000' },
    five_x:       { icon: '💎', title: '5× Return',         desc: 'Portfolio reaches $50,000' },
    ten_x:        { icon: '🏆', title: '10× Return',        desc: 'Portfolio reaches $100,000' },
    diversified:  { icon: '🌐', title: 'Diversified',       desc: 'Hold 5+ different stocks' },
    crash_surv:   { icon: '🛡️', title: 'Crash Survivor',   desc: 'Survive a market crash' },
    active:       { icon: '⚡', title: 'Active Trader',     desc: 'Make 50+ trades' },
    big_win:      { icon: '💰', title: 'Big Win',           desc: '$500+ profit on one sale' },
    beat_sp500:   { icon: '🏅', title: 'Market Beater',     desc: 'Outperform S&P 500' },
    div_collect:  { icon: '🤑', title: 'Dividend Collector', desc: 'Earn $500+ in dividends' },
    limit_fill:   { icon: '📋', title: 'Limit Master',      desc: 'Fill a limit order' },
};

/** Difficulty presets */
const DIFFICULTY = {
    easy:   { volMult: 0.50, eventMult: 0.50, driftMult: 1.40, sp500Drift: 0.0005 },
    normal: { volMult: 1.00, eventMult: 1.00, driftMult: 1.00, sp500Drift: 0.0004 },
    hard:   { volMult: 1.60, eventMult: 1.50, driftMult: 0.65, sp500Drift: 0.0003 },
};


/* ==========================================================================
   3. GAME STATE
   ========================================================================== */

/** Runtime state for each stock (populated at game start) */
const stocks = {};

/** Central game state object */
const state = {
    /* Portfolio */
    cash: 10000,
    startingCash: 10000,
    holdings: {},           // { ticker: { shares, totalCost } }
    limitOrders: [],        // [{ ticker, direction, quantity, limitPrice }]
    totalDividends: 0,

    /* History */
    portfolioHistory: [10000],
    sp500History: [10000],
    tradeLog: [],
    newsLog: [],
    tradeCount: 0,
    wins: 0,
    losses: 0,

    /* Time */
    currentDate: null,
    startDate: null,
    endDate: null,
    monthsElapsed: 0,

    /* Simulation */
    speed: 1,
    paused: false,
    ended: false,
    tickTimer: null,
    difficulty: 'normal',

    /* Tracking */
    sp500Value: 10000,
    peakValue: 10000,
    maxDrawdown: 0,
    sentiment: 50,
    achievements: new Set(),

    /* Market regime (randomized per run) */
    regime: null,

    /* Trade modal */
    selectedTicker: null,
    tradeDirection: 'buy',
    orderType: 'market',
};


/* ==========================================================================
   4. CHARTING ENGINE
   ========================================================================== */

/**
 * Lightweight canvas line chart with optional area fill.
 * Automatically resizes via ResizeObserver.
 */
class LineChart {
    constructor(canvas, options = {}) {
        this.canvas = canvas;
        this.ctx = canvas.getContext('2d');
        this.datasets = options.datasets || [];
        this.padding = options.padding || { top: 6, right: 4, bottom: 10, left: 34 };
        this.showGrid = options.grid !== false;
        this.showLabels = options.labels !== false;
        this.fillIndices = options.fill || [];

        this.observer = new ResizeObserver(() => this.render());
        this.observer.observe(canvas.parentElement);
        this.render();
    }

    update(datasets) {
        this.datasets = datasets;
        this.render();
    }

    render() {
        const parent = this.canvas.parentElement;
        const dpr = devicePixelRatio || 1;
        const width = parent.clientWidth;
        const height = parent.clientHeight;

        if (width < 10 || height < 10) return;

        this.canvas.width = width * dpr;
        this.canvas.height = height * dpr;
        this.canvas.style.width = width + 'px';
        this.canvas.style.height = height + 'px';

        const ctx = this.ctx;
        ctx.scale(dpr, dpr);
        ctx.clearRect(0, 0, width, height);

        if (!this.datasets.length || !this.datasets[0].data.length) return;

        const pad = this.padding;

        // Calculate value bounds across all datasets
        const allValues = this.datasets.flatMap(ds => ds.data);
        let minVal = Math.min(...allValues);
        let maxVal = Math.max(...allValues);
        let range = maxVal - minVal || 1;
        minVal -= range * 0.06;
        maxVal += range * 0.06;
        range = maxVal - minVal;

        const chartW = width - pad.left - pad.right;
        const chartH = height - pad.top - pad.bottom;

        // Draw grid lines
        if (this.showGrid) {
            const gridLines = 3;
            ctx.setLineDash([1, 3]);
            ctx.strokeStyle = '#e2e8f0';
            ctx.lineWidth = 1;

            for (let i = 0; i <= gridLines; i++) {
                const y = pad.top + (chartH / gridLines) * i;
                ctx.beginPath();
                ctx.moveTo(pad.left, y);
                ctx.lineTo(width - pad.right, y);
                ctx.stroke();

                if (this.showLabels) {
                    const value = maxVal - (range / gridLines) * i;
                    ctx.fillStyle = '#94a3b8';
                    ctx.font = '8px JetBrains Mono';
                    ctx.textAlign = 'right';
                    ctx.fillText(
                        formatMoney(value, value >= 1000 ? 0 : 2),
                        pad.left - 4,
                        y + 3
                    );
                }
            }
            ctx.setLineDash([]);
        }

        // Draw each dataset
        const maxPoints = Math.max(...this.datasets.map(ds => ds.data.length));

        this.datasets.forEach((dataset, index) => {
            const data = dataset.data;
            if (data.length < 2) return;

            const step = chartW / (maxPoints - 1 || 1);
            const color = dataset.color || '#16a34a';

            // Area fill
            if (this.fillIndices.includes(index)) {
                ctx.beginPath();
                ctx.moveTo(pad.left, pad.top + chartH);
                data.forEach((val, i) => {
                    const x = pad.left + i * step;
                    const y = pad.top + chartH - ((val - minVal) / range) * chartH;
                    ctx.lineTo(x, y);
                });
                ctx.lineTo(pad.left + (data.length - 1) * step, pad.top + chartH);
                ctx.closePath();

                const gradient = ctx.createLinearGradient(0, pad.top, 0, pad.top + chartH);
                gradient.addColorStop(0, color + '18');
                gradient.addColorStop(1, color + '02');
                ctx.fillStyle = gradient;
                ctx.fill();
            }

            // Line
            ctx.beginPath();
            ctx.strokeStyle = color;
            ctx.lineWidth = dataset.width || 2;
            ctx.lineJoin = 'round';
            ctx.lineCap = 'round';

            data.forEach((val, i) => {
                const x = pad.left + i * step;
                const y = pad.top + chartH - ((val - minVal) / range) * chartH;
                i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
            });
            ctx.stroke();
        });
    }

    destroy() {
        this.observer.disconnect();
    }
}

/**
 * Draw a mini sparkline with area fill on a small canvas.
 */
function drawSparkline(canvas, data, color) {
    if (!canvas || data.length < 2) return;

    const parent = canvas.parentElement;
    const dpr = devicePixelRatio || 1;
    const W = parent.clientWidth;
    const H = parent.clientHeight;

    if (W < 5) return;

    canvas.width = W * dpr;
    canvas.height = H * dpr;
    canvas.style.width = W + 'px';
    canvas.style.height = H + 'px';

    const ctx = canvas.getContext('2d');
    ctx.scale(dpr, dpr);

    const min = Math.min(...data);
    const max = Math.max(...data);
    const range = max - min || 1;
    const step = W / (data.length - 1);

    // Area fill
    ctx.beginPath();
    ctx.moveTo(0, H);
    data.forEach((val, i) => {
        ctx.lineTo(i * step, H - ((val - min) / range) * (H - 4) - 2);
    });
    ctx.lineTo((data.length - 1) * step, H);
    ctx.closePath();

    const gradient = ctx.createLinearGradient(0, 0, 0, H);
    gradient.addColorStop(0, color + '20');
    gradient.addColorStop(1, color + '03');
    ctx.fillStyle = gradient;
    ctx.fill();

    // Line
    ctx.beginPath();
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.5;
    ctx.lineJoin = 'round';
    data.forEach((val, i) => {
        const x = i * step;
        const y = H - ((val - min) / range) * (H - 4) - 2;
        i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    });
    ctx.stroke();
}

/**
 * Draw a donut/pie chart for portfolio allocation.
 */
function drawAllocationPie(canvas, slices) {
    const ctx = canvas.getContext('2d');
    const dpr = devicePixelRatio || 1;
    canvas.width = 90 * dpr;
    canvas.height = 90 * dpr;
    canvas.style.width = '90px';
    canvas.style.height = '90px';
    ctx.scale(dpr, dpr);

    const cx = 45, cy = 45, radius = 38;
    let startAngle = -Math.PI / 2;

    if (!slices.length) {
        ctx.beginPath();
        ctx.arc(cx, cy, radius, 0, Math.PI * 2);
        ctx.fillStyle = '#e2e8f0';
        ctx.fill();
        return;
    }

    slices.forEach(slice => {
        const angle = slice.pct * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.arc(cx, cy, radius, startAngle, startAngle + angle);
        ctx.closePath();
        ctx.fillStyle = slice.color;
        ctx.fill();
        startAngle += angle;
    });

    // Center hole for donut effect
    ctx.beginPath();
    ctx.arc(cx, cy, 22, 0, Math.PI * 2);
    ctx.fillStyle = '#fff';
    ctx.fill();
}

// Chart instances
let mainChart = null;
let tradeChart = null;
let finalChart = null;


/* ==========================================================================
   5. UI HELPERS
   ========================================================================== */

/** Show a toast notification at the bottom of the screen */
function showToast(icon, title, subtitle) {
    const container = $('toast-container');
    const toast = document.createElement('div');
    toast.className = 'toast';
    toast.innerHTML = `
        <span class="toast-icon">${icon}</span>
        <div class="toast-body">
            <strong>${title}</strong>
            <span>${subtitle}</span>
        </div>
    `;
    container.appendChild(toast);
    setTimeout(() => toast.remove(), 3500);
}

/** Show an error message in the trade modal */
function showTradeError(message) {
    const el = $('trade-error');
    el.textContent = message;
    el.classList.remove('hidden');
    setTimeout(() => el.classList.add('hidden'), 2500);
}

/** Switch which screen is visible */
function showScreen(screenId) {
    $$('.screen').forEach(s => s.classList.remove('visible'));
    $(screenId).classList.add('visible');
}

/** Get total portfolio value (cash + holdings) */
function getTotalValue() {
    let total = state.cash;
    for (const ticker in state.holdings) {
        total += state.holdings[ticker].shares * stocks[ticker].price;
    }
    return total;
}

/** Get total holdings value (no cash) */
function getHoldingsValue() {
    let total = 0;
    for (const ticker in state.holdings) {
        total += state.holdings[ticker].shares * stocks[ticker].price;
    }
    return total;
}

/** Count how many unique stocks are held */
function countPositions() {
    return Object.keys(state.holdings).filter(
        tk => state.holdings[tk] && state.holdings[tk].shares > 0
    ).length;
}


/* ==========================================================================
   6. INITIALIZATION & EVENT BINDING
   ========================================================================== */

function initApp() {
    // ----- Start screen -----
    $('btn-start-game').addEventListener('click', startGame);

    // Difficulty selection
    $('difficulty-options').addEventListener('click', (e) => {
        const btn = e.target.closest('.diff-btn');
        if (!btn) return;
        $$('.diff-btn').forEach(b => b.classList.remove('selected'));
        btn.classList.add('selected');
        state.difficulty = btn.dataset.diff;
    });

    // ----- Game header -----
    $('btn-play-pause').addEventListener('click', togglePause);

    $('speed-options').addEventListener('click', (e) => {
        const btn = e.target.closest('.speed-btn');
        if (!btn) return;
        setSpeed(parseInt(btn.dataset.speed));
    });

    // ----- Right sidebar tabs -----
    $('right-tab-bar').addEventListener('click', (e) => {
        const btn = e.target.closest('.tab-btn');
        if (!btn) return;
        $$('#right-tab-bar .tab-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        $$('.tab-pane').forEach(p => p.classList.remove('active'));
        $('tab-' + btn.dataset.tab).classList.add('active');
    });

    // ----- Trade modal -----
    $('btn-close-modal').addEventListener('click', closeTradeModal);
    $('trade-overlay').addEventListener('click', closeTradeModal);

    $('direction-toggle').addEventListener('click', (e) => {
        const btn = e.target.closest('.dir-btn');
        if (!btn) return;
        $$('.dir-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        state.tradeDirection = btn.dataset.dir;
        syncTradeModal();
    });

    $('order-type-toggle').addEventListener('click', (e) => {
        const btn = e.target.closest('.ot-btn');
        if (!btn) return;
        $$('.ot-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        state.orderType = btn.dataset.type;
        $('limit-price-group').classList.toggle('hidden', btn.dataset.type === 'market');
        syncTradeModal();
    });

    $('btn-qty-down').addEventListener('click', () => {
        const input = $('input-quantity');
        input.value = Math.max(0, parseInt(input.value) - 1);
        syncTradeModal();
    });

    $('btn-qty-up').addEventListener('click', () => {
        const input = $('input-quantity');
        input.value = parseInt(input.value || 0) + 1;
        syncTradeModal();
    });

    $('input-quantity').addEventListener('input', syncTradeModal);
    $('input-limit-price').addEventListener('input', syncTradeModal);

    // Percentage shortcuts
    document.querySelector('.pct-buttons').addEventListener('click', (e) => {
        const btn = e.target.closest('.pct-btn');
        if (!btn) return;
        applyPercentage(parseInt(btn.dataset.pct));
    });

    $('btn-execute').addEventListener('click', executeTrade);

    // ----- Stock grid (event delegation) -----
    $('stock-grid').addEventListener('click', (e) => {
        const btn = e.target.closest('.card-btn');
        if (!btn) return;
        const card = btn.closest('.stock-card');
        const ticker = card.dataset.ticker;
        const direction = btn.classList.contains('buy') ? 'buy' : 'sell';
        openTradeModal(ticker, direction);
    });

    // ----- Orders list (cancel buttons, event delegation) -----
    $('orders-list').addEventListener('click', (e) => {
        const btn = e.target.closest('.order-cancel');
        if (!btn) return;
        const index = parseInt(btn.dataset.index);
        state.limitOrders.splice(index, 1);
        renderOrders();
        showToast('🗑️', 'Order Cancelled', 'Limit order removed');
    });

    // ----- End screen -----
    $('btn-play-again').addEventListener('click', () => location.reload());

    // ----- Keyboard shortcuts -----
    document.addEventListener('keydown', handleKeyboard);
}

/** Handle keyboard shortcuts */
function handleKeyboard(e) {
    // Only active during game
    if (!$('screen-game').classList.contains('visible')) return;

    if (e.key === 'Escape') {
        closeTradeModal();
    }

    if (e.key === ' ') {
        e.preventDefault();
        togglePause();
    }

    // Speed shortcuts: 1-4
    const speedMap = { '1': 1, '2': 3, '3': 8, '4': 20 };
    if (speedMap[e.key]) {
        setSpeed(speedMap[e.key]);
    }

    // B/S for buy/sell in modal
    if (state.selectedTicker) {
        if (e.key === 'b') {
            state.tradeDirection = 'buy';
            $$('.dir-btn').forEach(b =>
                b.classList.toggle('active', b.dataset.dir === 'buy')
            );
            syncTradeModal();
        }
        if (e.key === 's') {
            state.tradeDirection = 'sell';
            $$('.dir-btn').forEach(b =>
                b.classList.toggle('active', b.dataset.dir === 'sell')
            );
            syncTradeModal();
        }
    }
}


/* ==========================================================================
   7. SIMULATION CONTROLS
   ========================================================================== */

function togglePause() {
    state.paused = !state.paused;
    updatePauseButton();
    restartTick();
}

function updatePauseButton() {
    const btn = $('btn-play-pause');
    const iconPause = btn.querySelector('.icon-pause');
    const iconPlay = btn.querySelector('.icon-play');

    if (state.paused) {
        btn.classList.add('paused');
        iconPause.classList.add('hidden');
        iconPlay.classList.remove('hidden');
    } else {
        btn.classList.remove('paused');
        iconPause.classList.remove('hidden');
        iconPlay.classList.add('hidden');
    }
}

function setSpeed(speed) {
    state.speed = speed;
    if (state.paused) {
        state.paused = false;
        updatePauseButton();
    }
    $$('#speed-options .speed-btn').forEach(btn =>
        btn.classList.toggle('active', parseInt(btn.dataset.speed) === speed)
    );
    restartTick();
}

function restartTick() {
    clearInterval(state.tickTimer);
    if (state.paused || state.ended) return;
    state.tickTimer = setInterval(gameTick, Math.max(25, 500 / state.speed));
}


/* ==========================================================================
   8. GAME START
   ========================================================================== */

function startGame() {
    // Initialize each stock with randomized per-run parameters
    COMPANIES.forEach(company => {
        const personality = Math.random(); // 0 = stable blue chip, 1 = volatile growth
        const basePrice = Math.round(rand(10, 420) * 100) / 100;

        stocks[company.ticker] = {
            ...company,
            price: basePrice,
            previousPrice: basePrice,
            basePrice: basePrice,
            openPrice: basePrice,
            dayHigh: basePrice,
            dayLow: basePrice,
            high52Week: basePrice,
            low52Week: basePrice,
            priceHistory: [basePrice],

            // Per-run randomized behavior
            volatility: lerp(0.01, 0.055, personality) * (0.75 + Math.random() * 0.5),
            drift: lerp(0.0001, 0.001, personality) * (0.5 + Math.random()),
            meanReversion: lerp(0.003, 0.0005, personality),
            momentumFactor: lerp(0.03, 0.2, personality),
            trendBias: rand(-0.002, 0.003),
            cycleSensitivity: rand(0.3, 1.5),
            dividendYield: company.baseDivYield * rand(0.5, 1.5),

            // Dynamic state
            momentum: 0,
            eventBias: 0,
        };
    });

    // Randomize market regime for this run
    state.regime = {
        bullBias: rand(-0.001, 0.001),
        cycleCounter: 0,
        phaseLength: Math.floor(rand(10, 40)),
        currentPhase: 'neutral',
        volatilityScale: rand(0.7, 1.3),
    };

    // Reset all state
    Object.assign(state, {
        cash: 10000,
        startingCash: 10000,
        holdings: {},
        limitOrders: [],
        totalDividends: 0,
        portfolioHistory: [10000],
        sp500History: [10000],
        tradeLog: [],
        newsLog: [],
        tradeCount: 0,
        wins: 0,
        losses: 0,
        currentDate: new Date(2025, 0, 1),
        startDate: new Date(2025, 0, 1),
        endDate: new Date(2035, 0, 1),
        monthsElapsed: 0,
        speed: 1,
        paused: false,
        ended: false,
        sp500Value: 10000,
        peakValue: 10000,
        maxDrawdown: 0,
        sentiment: 50,
        achievements: new Set(),
        selectedTicker: null,
        tradeDirection: 'buy',
        orderType: 'market',
    });

    // Apply difficulty multipliers
    const diff = DIFFICULTY[state.difficulty];
    COMPANIES.forEach(c => {
        stocks[c.ticker].volatility *= diff.volMult;
        stocks[c.ticker].drift *= diff.driftMult;
    });

    // Switch to game screen
    showScreen('screen-game');

    // Initialize main chart
    mainChart = new LineChart($('canvas-main'), {
        datasets: [
            { data: [10000], color: '#16a34a', width: 2 },
            { data: [10000], color: '#d97706', width: 1.5 },
        ],
        fill: [0],
    });

    // Render initial state
    updatePauseButton();
    renderAwards();
    renderEverything();
    restartTick();
}


/* ==========================================================================
   9. GAME TICK (core simulation loop)
   ========================================================================== */

function gameTick() {
    if (state.paused || state.ended) return;

    // Advance time by one week
    state.currentDate = new Date(
        state.currentDate.getTime() + 7 * 24 * 60 * 60 * 1000
    );

    // Check if simulation is complete
    if (state.currentDate >= state.endDate) {
        endGame();
        return;
    }

    // Update months elapsed
    state.monthsElapsed =
        (state.currentDate.getFullYear() - state.startDate.getFullYear()) * 12 +
        (state.currentDate.getMonth() - state.startDate.getMonth());

    // Run simulation steps
    advanceMarketRegime();
    updateAllStockPrices();
    checkLimitOrders();
    generateRandomEvents();
    payDividends();
    updateSP500();
    updateMarketSentiment();

    // Track portfolio metrics
    const totalValue = getTotalValue();
    state.portfolioHistory.push(totalValue);
    state.sp500History.push(state.sp500Value);

    if (totalValue > state.peakValue) state.peakValue = totalValue;
    const drawdown = (state.peakValue - totalValue) / state.peakValue;
    if (drawdown > state.maxDrawdown) state.maxDrawdown = drawdown;

    // Check achievements
    checkAchievements(totalValue);

    // Update the entire UI
    renderEverything(totalValue);
}


/* ==========================================================================
   10. MARKET SIMULATION
   ========================================================================== */

/** Cycle through market regime phases */
function advanceMarketRegime() {
    state.regime.cycleCounter++;
    if (state.regime.cycleCounter >= state.regime.phaseLength) {
        state.regime.cycleCounter = 0;
        state.regime.phaseLength = Math.floor(rand(8, 45));
        state.regime.currentPhase = pick([
            'bull', 'bear', 'volatile', 'calm', 'neutral',
        ]);
    }
}

/** Get drift and volatility modifiers from current regime */
function getRegimeEffect() {
    const effects = {
        bull:     { driftMod: 0.0005,  volMod: 0.9 },
        bear:     { driftMod: -0.0004, volMod: 1.1 },
        volatile: { driftMod: 0,       volMod: 1.5 },
        calm:     { driftMod: 0.0002,  volMod: 0.6 },
        neutral:  { driftMod: 0,       volMod: 1.0 },
    };
    return effects[state.regime.currentPhase] || effects.neutral;
}

/** Update all stock prices using geometric Brownian motion */
function updateAllStockPrices() {
    const regime = getRegimeEffect();

    for (const ticker in stocks) {
        const stock = stocks[ticker];
        const previousPrice = stock.price;

        // Combined drift: base + trend + regime + event bias
        const totalDrift =
            stock.drift +
            stock.trendBias +
            regime.driftMod * stock.cycleSensitivity +
            stock.eventBias;

        // Volatility adjusted by regime and run-wide scale
        const totalVol =
            stock.volatility * regime.volMod * state.regime.volatilityScale;

        // Random shock (gaussian + occasional fat tail)
        let shock = gaussianRandom() * totalVol;
        if (Math.random() < 0.012) {
            shock += rand(-totalVol * 3.5, totalVol * 3.5);
        }

        // Momentum effect
        const momentumEffect = stock.momentum * stock.momentumFactor;

        // Mean reversion toward base price
        const reversion =
            (stock.basePrice - stock.price) / stock.basePrice * stock.meanReversion;

        // Apply price change
        stock.price = Math.max(
            0.05,
            stock.price * (1 + totalDrift + shock + momentumEffect + reversion)
        );

        // Update dynamic state
        stock.previousPrice = previousPrice;
        stock.momentum = stock.momentum * 0.91 + shock * 0.18;
        stock.eventBias *= 0.84;

        // Track highs/lows
        stock.dayHigh = Math.max(stock.dayHigh, stock.price);
        stock.dayLow = Math.min(stock.dayLow, stock.price);

        // Reset day stats periodically
        if (Math.random() < 0.18) {
            stock.openPrice = stock.price;
            stock.dayHigh = stock.price;
            stock.dayLow = stock.price;
        }

        // 52-week tracking
        stock.high52Week = Math.max(stock.high52Week, stock.price);
        stock.priceHistory.push(stock.price);
        if (stock.priceHistory.length > 52) {
            stock.low52Week = Math.min(...stock.priceHistory.slice(-52));
        } else {
            stock.low52Week = Math.min(stock.low52Week, stock.price);
        }
    }
}

/** Update S&P 500 benchmark */
function updateSP500() {
    const diff = DIFFICULTY[state.difficulty];
    const regime = getRegimeEffect();
    const shock = gaussianRandom() * 0.006 * state.regime.volatilityScale;

    state.sp500Value *= (
        1 + diff.sp500Drift + regime.driftMod * 0.5 + shock + state.regime.bullBias
    );
}

/** Update market sentiment indicator */
function updateMarketSentiment() {
    const regime = getRegimeEffect();
    let target = 55;

    if (state.regime.currentPhase === 'bull') target = 75;
    else if (state.regime.currentPhase === 'bear') target = 25;
    else if (state.regime.currentPhase === 'volatile') target = 40;

    state.sentiment = clamp(
        lerp(state.sentiment, target, 0.04) + gaussianRandom() * 2,
        0, 100
    );

    // Update UI
    const fill = $('sentiment-fill');
    const label = $('sentiment-label');

    fill.style.width = state.sentiment + '%';

    if (state.sentiment > 65) {
        fill.style.background = 'var(--green)';
        label.textContent = 'Bullish';
        label.style.color = 'var(--green)';
    } else if (state.sentiment < 35) {
        fill.style.background = 'var(--red)';
        label.textContent = 'Bearish';
        label.style.color = 'var(--red)';
    } else {
        fill.style.background = 'var(--gold)';
        label.textContent = 'Neutral';
        label.style.color = 'var(--gold)';
    }
}


/* ==========================================================================
   11. EVENTS & DIVIDENDS
   ========================================================================== */

/** Check for random market and stock events */
function generateRandomEvents() {
    const eventMult = DIFFICULTY[state.difficulty].eventMult;

    // Market-wide events
    MARKET_EVENTS.forEach(event => {
        if (Math.random() < event.prob * eventMult) {
            fireMarketEvent(event);
        }
    });

    // Stock-specific events
    STOCK_EVENTS.forEach(event => {
        if (Math.random() < event.prob * eventMult) {
            fireStockEvent(event, pick(COMPANIES));
        }
    });
}

function fireMarketEvent(event) {
    const [lo, hi] = event.impact;
    const tags = [];

    for (const ticker in stocks) {
        const impact = rand(lo, hi) * stocks[ticker].cycleSensitivity;
        stocks[ticker].price *= (1 + impact);
        stocks[ticker].eventBias += impact * 0.3;
        stocks[ticker].momentum += impact;
    }

    const avgPct = ((lo + hi) / 2 * 100).toFixed(1);
    tags.push({
        text: `All ${avgPct > 0 ? '+' : ''}${avgPct}%`,
        type: avgPct >= 0 ? 'positive' : 'negative',
    });

    addNewsItem(event.title, event.body, tags);

    if (event.title.includes('Crash')) {
        unlockAchievement('crash_surv');
    }
}

function fireStockEvent(event, targetCompany) {
    const [lo, hi] = event.impact;
    const impact = rand(lo, hi);
    const ticker = targetCompany.ticker;

    stocks[ticker].price *= (1 + impact);
    stocks[ticker].eventBias += impact * 0.5;
    stocks[ticker].momentum += impact * 1.5;

    const pctStr = (impact * 100).toFixed(1);
    const tags = [{
        text: `${ticker} ${impact >= 0 ? '+' : ''}${pctStr}%`,
        type: impact >= 0 ? 'positive' : 'negative',
    }];

    addNewsItem(`${targetCompany.name}: ${event.title}`, event.body, tags);
}

function addNewsItem(title, body, tags) {
    state.newsLog.unshift({
        title,
        body,
        tags,
        time: formatDate(state.currentDate),
    });
    if (state.newsLog.length > 60) state.newsLog.length = 60;
}

/** Pay quarterly dividends to holders */
function payDividends() {
    const month = state.currentDate.getMonth();
    const day = state.currentDate.getDate();

    // Only pay in quarter months, first week
    if (month % 3 !== 0 || day > 7) return;

    for (const ticker in state.holdings) {
        const holding = state.holdings[ticker];
        if (!holding || !holding.shares) continue;

        const stock = stocks[ticker];
        if (!stock.dividendYield) continue;

        const dividendPerShare = stock.price * stock.dividendYield / 4;
        const totalDividend = dividendPerShare * holding.shares;

        if (totalDividend > 0.01) {
            state.cash += totalDividend;
            state.totalDividends += totalDividend;

            addNewsItem(
                `${ticker} Dividend`,
                `$${dividendPerShare.toFixed(4)}/share paid. You received ${formatMoney(totalDividend)}.`,
                [{ text: '+' + formatMoney(totalDividend), type: 'positive' }]
            );
        }
    }
}


/* ==========================================================================
   12. LIMIT ORDERS
   ========================================================================== */

function checkLimitOrders() {
    state.limitOrders = state.limitOrders.filter(order => {
        const stock = stocks[order.ticker];
        if (!stock) return false;

        // Check if buy limit is triggered
        if (order.direction === 'buy' && stock.price <= order.limitPrice) {
            const cost = order.quantity * stock.price;
            if (cost > state.cash) return false; // Can't afford

            state.cash -= cost;
            if (!state.holdings[order.ticker]) {
                state.holdings[order.ticker] = { shares: 0, totalCost: 0 };
            }
            state.holdings[order.ticker].totalCost += cost;
            state.holdings[order.ticker].shares += order.quantity;

            logTrade('buy', order.ticker, order.quantity, stock.price, cost);
            showToast('📋', `Limit Buy: ${order.quantity} ${order.ticker}`, formatMoney(cost));
            unlockAchievement('limit_fill');
            return false; // Remove filled order
        }

        // Check if sell limit is triggered
        if (order.direction === 'sell' && stock.price >= order.limitPrice) {
            const holding = state.holdings[order.ticker];
            if (!holding || order.quantity > holding.shares) return false;

            const revenue = order.quantity * stock.price;
            const costBasis = (holding.totalCost / holding.shares) * order.quantity;
            const profit = revenue - costBasis;

            state.cash += revenue;
            holding.shares -= order.quantity;
            holding.totalCost -= costBasis;
            if (holding.shares <= 0) delete state.holdings[order.ticker];

            logTrade('sell', order.ticker, order.quantity, stock.price, revenue, profit);
            if (profit >= 0) state.wins++; else state.losses++;
            showToast('📋', `Limit Sell: ${order.quantity} ${order.ticker}`,
                `P&L: ${profit >= 0 ? '+' : ''}${formatMoney(profit)}`);
            unlockAchievement('limit_fill');
            if (profit >= 500) unlockAchievement('big_win');
            return false;
        }

        return true; // Keep unfilled order
    });
}

function logTrade(type, ticker, quantity, price, total, profit) {
    state.tradeLog.push({
        type, ticker, quantity, price, total, profit,
        date: new Date(state.currentDate),
    });
    state.tradeCount++;
    if (state.tradeCount === 1) unlockAchievement('first_trade');
    if (state.tradeCount >= 50) unlockAchievement('active');
}


/* ==========================================================================
   13. TRADE MODAL
   ========================================================================== */

function openTradeModal(ticker, direction) {
    state.selectedTicker = ticker;
    state.tradeDirection = direction || 'buy';
    state.orderType = 'market';

    // Reset UI state
    $$('.dir-btn').forEach(b =>
        b.classList.toggle('active', b.dataset.dir === state.tradeDirection)
    );
    $$('.ot-btn').forEach(b =>
        b.classList.toggle('active', b.dataset.type === 'market')
    );
    $('limit-price-group').classList.add('hidden');
    $('input-quantity').value = 1;
    $('input-limit-price').value = stocks[ticker].price.toFixed(2);

    // Populate stock info
    const stock = stocks[ticker];
    $('modal-color-dot').style.background = stock.color;
    $('modal-ticker').textContent = ticker;
    $('modal-name').textContent = stock.name;

    // Mini chart
    if (tradeChart) tradeChart.destroy();
    const chartData = stock.priceHistory.slice(-60);
    const chartColor = chartData.length > 1 &&
        chartData[chartData.length - 1] >= chartData[0] ? '#16a34a' : '#dc2626';
    tradeChart = new LineChart($('canvas-trade'), {
        datasets: [{ data: chartData, color: chartColor, width: 2 }],
        fill: [0],
        padding: { top: 4, right: 4, bottom: 4, left: 4 },
        labels: false,
        grid: false,
    });

    // Stats
    $('modal-stats').innerHTML = `
        <div class="modal-stat"><small>Open</small><span>${formatMoney(stock.openPrice)}</span></div>
        <div class="modal-stat"><small>High</small><span>${formatMoney(stock.dayHigh)}</span></div>
        <div class="modal-stat"><small>Low</small><span>${formatMoney(stock.dayLow)}</span></div>
        <div class="modal-stat"><small>Div Yld</small><span>${stock.dividendYield > 0 ? (stock.dividendYield * 100).toFixed(1) + '%' : '—'}</span></div>
    `;

    syncTradeModal();
    $('trade-modal').classList.remove('hidden');
    $('trade-overlay').classList.remove('hidden');
}

function closeTradeModal() {
    $('trade-modal').classList.add('hidden');
    $('trade-overlay').classList.add('hidden');
    state.selectedTicker = null;
    if (tradeChart) { tradeChart.destroy(); tradeChart = null; }
}

/** Update trade modal with current values */
function syncTradeModal() {
    const ticker = state.selectedTicker;
    if (!ticker) return;

    const stock = stocks[ticker];
    const price = stock.price;
    const change = ((price - stock.previousPrice) / stock.previousPrice) * 100;

    // Update price display
    $('modal-price').textContent = formatMoney(price);
    const changeEl = $('modal-change');
    changeEl.textContent = formatPct(change);
    changeEl.className = 'mono modal-change ' +
        (change >= 0 ? 'positive' : 'negative');

    // Calculate order details
    const quantity = Math.max(0, parseInt($('input-quantity').value) || 0);
    const isLimit = state.orderType === 'limit';
    const execPrice = isLimit
        ? Math.max(0, parseFloat($('input-limit-price').value) || 0)
        : price;
    const total = quantity * execPrice;
    const heldShares = state.holdings[ticker]?.shares || 0;
    const isBuying = state.tradeDirection === 'buy';

    // Order summary
    $('order-summary').innerHTML = `
        <div class="summary-row">
            <span>${isLimit ? 'Limit Price' : 'Market Price'}</span>
            <span>${formatMoney(execPrice)}</span>
        </div>
        <div class="summary-row">
            <span>Shares</span>
            <span>${quantity}</span>
        </div>
        <div class="summary-row total">
            <span>Est. Total</span>
            <span>${formatMoney(total)}</span>
        </div>
        <div class="summary-row">
            <span>Cash Available</span>
            <span>${formatMoney(state.cash)}</span>
        </div>
        <div class="summary-row">
            <span>Shares Held</span>
            <span>${heldShares}</span>
        </div>
    `;

    // Update execute button
    const btn = $('btn-execute');
    if (isBuying) {
        const label = quantity > 0
            ? (isLimit ? `Set Limit Buy · ${formatMoney(total)}` : `Buy ${quantity} share${quantity > 1 ? 's' : ''} · ${formatMoney(total)}`)
            : 'Enter quantity';
        btn.textContent = label;
        btn.className = 'btn-execute buy';
        btn.disabled = total > state.cash || quantity <= 0;
    } else {
        const label = quantity > 0
            ? (isLimit ? `Set Limit Sell · ${formatMoney(total)}` : `Sell ${quantity} share${quantity > 1 ? 's' : ''} · ${formatMoney(total)}`)
            : 'Enter quantity';
        btn.textContent = label;
        btn.className = 'btn-execute sell';
        btn.disabled = (!isLimit && quantity > heldShares) || quantity <= 0;
    }

    $('trade-error').classList.add('hidden');
}

/** Set quantity based on percentage of available cash or shares */
function applyPercentage(pct) {
    const ticker = state.selectedTicker;
    if (!ticker) return;

    const price = stocks[ticker].price;
    let quantity;

    if (state.tradeDirection === 'buy') {
        quantity = Math.floor(state.cash * pct / 100 / price);
    } else {
        quantity = Math.floor((state.holdings[ticker]?.shares || 0) * pct / 100);
    }

    $('input-quantity').value = Math.max(0, quantity);
    syncTradeModal();
}

/** Execute the current trade */
function executeTrade() {
    const ticker = state.selectedTicker;
    if (!ticker) return;

    const stock = stocks[ticker];
    const quantity = Math.max(0, parseInt($('input-quantity').value) || 0);
    if (quantity <= 0) return;

    // Handle limit orders
    if (state.orderType === 'limit') {
        const limitPrice = parseFloat($('input-limit-price').value) || 0;
        if (limitPrice <= 0) {
            showTradeError('Invalid limit price');
            return;
        }
        state.limitOrders.push({
            ticker,
            direction: state.tradeDirection,
            quantity,
            limitPrice,
        });
        showToast('📋',
            `Limit ${state.tradeDirection === 'buy' ? 'Buy' : 'Sell'}: ${quantity} ${ticker}`,
            `@ ${formatMoney(limitPrice)}`
        );
        renderOrders();
        syncTradeModal();
        return;
    }

    // Market order execution
    const price = stock.price;

    if (state.tradeDirection === 'buy') {
        const cost = quantity * price;
        if (cost > state.cash) {
            showTradeError('Insufficient funds');
            return;
        }

        state.cash -= cost;
        if (!state.holdings[ticker]) {
            state.holdings[ticker] = { shares: 0, totalCost: 0 };
        }
        state.holdings[ticker].totalCost += cost;
        state.holdings[ticker].shares += quantity;

        logTrade('buy', ticker, quantity, price, cost);
        showToast('✅', `Bought ${quantity} ${ticker}`, formatMoney(cost));

    } else {
        const holding = state.holdings[ticker];
        if (!holding || quantity > holding.shares) {
            showTradeError('Not enough shares');
            return;
        }

        const revenue = quantity * price;
        const costBasis = (holding.totalCost / holding.shares) * quantity;
        const profit = revenue - costBasis;

        state.cash += revenue;
        holding.shares -= quantity;
        holding.totalCost -= costBasis;
        if (holding.shares <= 0) delete state.holdings[ticker];

        logTrade('sell', ticker, quantity, price, revenue, profit);

        if (profit >= 0) state.wins++; else state.losses++;

        showToast(
            profit >= 0 ? '💰' : '📉',
            `Sold ${quantity} ${ticker}`,
            `P&L: ${profit >= 0 ? '+' : ''}${formatMoney(profit)}`
        );

        if (profit >= 500) unlockAchievement('big_win');
    }

    syncTradeModal();
    renderEverything();
}


/* ==========================================================================
   14. ACHIEVEMENTS
   ========================================================================== */

function checkAchievements(totalValue) {
    if (totalValue >= 20000) unlockAchievement('double_up');
    if (totalValue >= 50000) unlockAchievement('five_x');
    if (totalValue >= 100000) unlockAchievement('ten_x');
    if (countPositions() >= 5) unlockAchievement('diversified');
    if (state.totalDividends >= 500) unlockAchievement('div_collect');

    if (state.monthsElapsed > 24 &&
        totalValue / state.startingCash > state.sp500Value / state.startingCash) {
        unlockAchievement('beat_sp500');
    }
}

function unlockAchievement(id) {
    if (state.achievements.has(id)) return;
    state.achievements.add(id);

    const achievement = ACHIEVEMENTS[id];
    if (!achievement) return;

    showToast(achievement.icon, achievement.title, achievement.desc);
    renderAwards();
}


/* ==========================================================================
   15. RENDER FUNCTIONS
   ========================================================================== */

/** Master render function — updates every part of the UI */
function renderEverything(totalValue) {
    if (totalValue === undefined) totalValue = getTotalValue();

    const returnPct = ((totalValue - state.startingCash) / state.startingCash) * 100;
    const sp500Pct = ((state.sp500Value - state.startingCash) / state.startingCash) * 100;
    const alphaPct = returnPct - sp500Pct;

    renderHeader(totalValue, returnPct);
    renderPortfolioPanel(totalValue, returnPct, sp500Pct, alphaPct);
    renderMainChart();
    renderAllocation(totalValue);
    renderPositions();
    renderOrders();
    renderStockCards();
    renderNewsFeed();
    renderTradeHistory();

    // Keep trade modal in sync if open
    if (state.selectedTicker) syncTradeModal();
}

function renderHeader(totalValue, returnPct) {
    $('kpi-cash').textContent = formatMoney(state.cash);
    $('kpi-holdings').textContent = formatMoney(getHoldingsValue());

    const totalEl = $('kpi-total');
    totalEl.textContent = formatMoney(totalValue);
    totalEl.style.color = returnPct >= 0 ? 'var(--green)' : 'var(--red)';

    const retEl = $('kpi-return');
    retEl.textContent = formatPct(returnPct);
    retEl.style.color = returnPct >= 0 ? 'var(--green)' : 'var(--red)';

    $('kpi-dividends').textContent = formatMoney(state.totalDividends);

    $('display-date').textContent = formatDate(state.currentDate);
    $('progress-fill').style.width = (state.monthsElapsed / 120 * 100) + '%';
    $('display-year').textContent =
        `Yr ${Math.min(Math.floor(state.monthsElapsed / 12) + 1, 10)}/10`;
}

function renderPortfolioPanel(totalValue, returnPct, sp500Pct, alphaPct) {
    $('portfolio-value').textContent = formatMoney(totalValue);

    const retEl = $('portfolio-return');
    retEl.textContent = formatPct(returnPct);
    retEl.className = 'hero-return mono ' +
        (returnPct > 0 ? 'positive' : returnPct < 0 ? 'negative' : 'neutral');

    const spEl = $('stat-sp500');
    spEl.textContent = formatPct(sp500Pct);
    spEl.style.color = sp500Pct >= 0 ? 'var(--green)' : 'var(--red)';

    const alphaEl = $('stat-alpha');
    alphaEl.textContent = formatPct(alphaPct);
    alphaEl.style.color = alphaPct >= 0 ? 'var(--green)' : 'var(--red)';

    $('stat-drawdown').textContent = (state.maxDrawdown * 100).toFixed(2) + '%';
    $('stat-drawdown').style.color = 'var(--red)';

    const totalClosed = state.wins + state.losses;
    $('stat-winrate').textContent = totalClosed > 0
        ? ((state.wins / totalClosed) * 100).toFixed(0) + '%'
        : '—';

    $('stat-trades').textContent = state.tradeCount;
    $('stat-dividends').textContent = formatMoney(state.totalDividends);
}

function renderMainChart() {
    if (!mainChart) return;
    mainChart.update([
        { data: state.portfolioHistory, color: '#16a34a', width: 2 },
        { data: state.sp500History, color: '#d97706', width: 1.5 },
    ]);
    mainChart.fillIndices = [0];
}

function renderAllocation(totalValue) {
    const slices = [];
    const cashPct = state.cash / totalValue;
    slices.push({ color: '#94a3b8', pct: cashPct, label: 'Cash', value: state.cash });

    const held = Object.keys(state.holdings).filter(
        tk => state.holdings[tk] && state.holdings[tk].shares > 0
    );
    held.forEach(ticker => {
        const val = state.holdings[ticker].shares * stocks[ticker].price;
        slices.push({ color: stocks[ticker].color, pct: val / totalValue, label: ticker, value: val });
    });

    drawAllocationPie($('canvas-allocation'), slices);

    $('allocation-legend').innerHTML = slices.map(s => `
        <div class="alloc-item">
            <div class="alloc-dot" style="background:${s.color}"></div>
            <span>${s.label}</span>
            <span class="alloc-value mono">${(s.pct * 100).toFixed(0)}%</span>
        </div>
    `).join('');
}

function renderPositions() {
    const held = Object.keys(state.holdings).filter(
        tk => state.holdings[tk] && state.holdings[tk].shares > 0
    );
    $('positions-count').textContent = held.length;
    const container = $('positions-list');

    if (!held.length) {
        container.innerHTML = '<p class="empty-message">No open positions</p>';
        return;
    }

    container.innerHTML = held.map(ticker => {
        const h = state.holdings[ticker];
        const stock = stocks[ticker];
        const value = h.shares * stock.price;
        const pnl = value - h.totalCost;
        const pnlPct = h.totalCost > 0 ? (pnl / h.totalCost) * 100 : 0;

        return `
            <div class="position-row">
                <div class="position-left">
                    <div class="position-dot" style="background:${stock.color}"></div>
                    <div>
                        <div class="position-ticker">${ticker}</div>
                        <div class="position-shares">${h.shares} shr</div>
                    </div>
                </div>
                <div class="position-right">
                    <div class="position-value">${formatMoney(value)}</div>
                    <div class="position-pnl ${pnl >= 0 ? 'positive' : 'negative'}">
                        ${pnl >= 0 ? '+' : ''}${formatMoney(pnl)} (${formatPct(pnlPct)})
                    </div>
                </div>
            </div>
        `;
    }).join('');
}

function renderOrders() {
    $('orders-count').textContent = state.limitOrders.length;
    const container = $('orders-list');

    if (!state.limitOrders.length) {
        container.innerHTML = '<p class="empty-message">No pending orders</p>';
        return;
    }

    container.innerHTML = state.limitOrders.map((order, i) => `
        <div class="order-row">
            <div class="order-info">
                <span style="color:${order.direction === 'buy' ? 'var(--green)' : 'var(--red)'};font-weight:700">
                    ${order.direction.toUpperCase()}
                </span>
                ${order.quantity} ${order.ticker} @ ${formatMoney(order.limitPrice)}
            </div>
            <button class="order-cancel" data-index="${i}">Cancel</button>
        </div>
    `).join('');
}

function renderStockCards() {
    const grid = $('stock-grid');

    grid.innerHTML = COMPANIES.map(company => {
        const stock = stocks[company.ticker];
        if (!stock) return '';

        const change = ((stock.price - stock.previousPrice) / stock.previousPrice) * 100;
        const isUp = change >= 0;
        const holding = state.holdings[company.ticker];

        return `
            <div class="stock-card" data-ticker="${company.ticker}">
                <div class="card-top">
                    <div class="card-identity">
                        <div class="card-color" style="background:${company.color}"></div>
                        <div>
                            <span class="card-ticker">${company.ticker}</span>
                            <span class="card-sector">${company.sector}</span>
                        </div>
                    </div>
                    <div class="card-price-group">
                        <span class="card-price">${formatMoney(stock.price)}</span>
                        <span class="card-change ${isUp ? 'positive' : 'negative'}">
                            ${isUp ? '▲+' : '▼'}${Math.abs(change).toFixed(2)}%
                        </span>
                    </div>
                </div>

                <div class="card-name">${company.name}</div>

                <div class="card-chart">
                    <canvas id="spark-${company.ticker}"></canvas>
                </div>

                <div class="card-stats">
                    <span>H ${formatMoney(stock.dayHigh)}</span>
                    <span>L ${formatMoney(stock.dayLow)}</span>
                    ${stock.dividendYield > 0
                        ? `<span class="card-dividend-tag">${(stock.dividendYield * 100).toFixed(1)}% div</span>`
                        : ''}
                </div>

                <div class="card-holding">
                    ${holding && holding.shares
                        ? `📦 ${holding.shares} shr · ${formatMoney(holding.shares * stock.price)}`
                        : ''}
                </div>

                <div class="card-actions">
                    <button class="card-btn buy">Buy</button>
                    <button class="card-btn sell">Sell</button>
                </div>
            </div>
        `;
    }).join('');

    // Draw sparklines
    COMPANIES.forEach(company => {
        const canvas = document.getElementById('spark-' + company.ticker);
        if (!canvas || !stocks[company.ticker]) return;

        const data = stocks[company.ticker].priceHistory.slice(-24);
        const color = data.length > 1 && data[data.length - 1] >= data[0]
            ? '#16a34a' : '#dc2626';
        drawSparkline(canvas, data, color);
    });
}

function renderNewsFeed() {
    const container = $('news-list');

    if (!state.newsLog.length) {
        container.innerHTML = '<p class="empty-message">Market opens shortly…</p>';
        return;
    }

    container.innerHTML = state.newsLog.slice(0, 30).map(item => `
        <div class="news-item">
            <div class="news-top">
                <span class="news-title">${item.title}</span>
                <span class="news-time">${item.time}</span>
            </div>
            <div class="news-body">${item.body}</div>
            <div class="news-tags">
                ${item.tags.map(tag =>
                    `<span class="news-tag ${tag.type}">${tag.text}</span>`
                ).join('')}
            </div>
        </div>
    `).join('');
}

function renderTradeHistory() {
    const container = $('history-list');

    if (!state.tradeLog.length) {
        container.innerHTML = '<p class="empty-message">No trades yet</p>';
        return;
    }

    container.innerHTML = state.tradeLog.slice().reverse().slice(0, 50).map(trade => `
        <div class="history-item">
            <div>
                <span class="history-type ${trade.type}">${trade.type.toUpperCase()}</span>
                <span class="history-info">
                    <strong>${trade.quantity} ${trade.ticker}</strong>
                    @ ${formatMoney(trade.price)} · ${formatDate(trade.date)}
                </span>
            </div>
            <div class="history-value">
                ${formatMoney(trade.total)}
                ${trade.profit !== undefined
                    ? `<br><span style="color:${trade.profit >= 0 ? 'var(--green)' : 'var(--red)'};font-size:9px">
                        ${trade.profit >= 0 ? '+' : ''}${formatMoney(trade.profit)}
                       </span>`
                    : ''}
            </div>
        </div>
    `).join('');
}

function renderAwards() {
    const container = $('awards-list');
    container.innerHTML = Object.entries(ACHIEVEMENTS).map(([id, ach]) => {
        const unlocked = state.achievements.has(id);
        return `
            <div class="award-item ${unlocked ? '' : 'locked'}">
                <span class="award-icon">${ach.icon}</span>
                <div class="award-info">
                    <strong>${ach.title}</strong>
                    <span>${ach.desc}</span>
                </div>
                ${unlocked ? '<span class="award-check">✓</span>' : ''}
            </div>
        `;
    }).join('');
}


/* ==========================================================================
   16. END GAME
   ========================================================================== */

function endGame() {
    state.ended = true;
    clearInterval(state.tickTimer);

    showScreen('screen-end');

    const finalValue = getTotalValue();
    const totalReturn = ((finalValue - state.startingCash) / state.startingCash) * 100;
    const sp500Return = ((state.sp500Value - state.startingCash) / state.startingCash) * 100;
    const beatMarket = totalReturn > sp500Return;
    const annualReturn = (Math.pow(finalValue / state.startingCash, 1 / 10) - 1) * 100;

    // Title
    $('end-title').textContent = beatMarket
        ? '🎉 You Beat the Market!'
        : 'Simulation Complete';
    $('end-subtitle').textContent = beatMarket
        ? `Portfolio: ${formatPct(totalReturn)} vs S&P: ${formatPct(sp500Return)}. Outstanding!`
        : `Portfolio: ${formatPct(totalReturn)} vs S&P: ${formatPct(sp500Return)}.`;

    // Final chart
    finalChart = new LineChart($('canvas-final'), {
        datasets: [
            { data: state.portfolioHistory, color: '#16a34a', width: 2.5 },
            { data: state.sp500History, color: '#d97706', width: 1.5 },
        ],
        fill: [0],
        padding: { top: 10, right: 10, bottom: 14, left: 42 },
    });

    // KPIs
    const sells = state.tradeLog.filter(t => t.type === 'sell' && t.profit !== undefined);
    const bestTrade = sells.length ? Math.max(...sells.map(t => t.profit)) : null;
    const worstTrade = sells.length ? Math.min(...sells.map(t => t.profit)) : null;
    const winRate = state.wins + state.losses > 0
        ? ((state.wins / (state.wins + state.losses)) * 100).toFixed(0) + '%'
        : '—';

    $('end-kpis').innerHTML = `
        <div class="end-kpi hero">
            <label>Final Portfolio</label>
            <span class="value">${formatMoney(finalValue)}</span>
            <span class="subvalue ${totalReturn >= 0 ? 'positive' : 'negative'}">
                ${formatPct(totalReturn)} total · ${formatPct(annualReturn)} ann.
            </span>
        </div>
        <div class="end-kpi"><label>S&P 500</label><span class="value ${sp500Return >= 0 ? 'positive' : 'negative'}">${formatPct(sp500Return)}</span></div>
        <div class="end-kpi"><label>Trades</label><span class="value">${state.tradeCount}</span></div>
        <div class="end-kpi"><label>Win Rate</label><span class="value">${winRate}</span></div>
        <div class="end-kpi"><label>Dividends</label><span class="value positive">${formatMoney(state.totalDividends)}</span></div>
        <div class="end-kpi"><label>Max Drawdown</label><span class="value negative">−${(state.maxDrawdown * 100).toFixed(1)}%</span></div>
        <div class="end-kpi"><label>Best Trade</label><span class="value ${bestTrade !== null && bestTrade >= 0 ? 'positive' : 'negative'}">${bestTrade !== null ? formatMoney(bestTrade) : '—'}</span></div>
        <div class="end-kpi"><label>Worst Trade</label><span class="value ${worstTrade !== null && worstTrade >= 0 ? 'positive' : 'negative'}">${worstTrade !== null ? formatMoney(worstTrade) : '—'}</span></div>
        <div class="end-kpi"><label>Achievements</label><span class="value">${state.achievements.size}/${Object.keys(ACHIEVEMENTS).length}</span></div>
    `;

    // Profile
    const profile = buildInvestorProfile(finalValue, totalReturn, sp500Return);
    const grade = calculateGrade(totalReturn, sp500Return);

    $('end-profile').innerHTML = `
        <h3>Investor Profile</h3>
        <div class="profile-icon">${profile.icon}</div>
        <div class="profile-name">${profile.name}</div>
        <p class="profile-desc">${profile.description}</p>
        <div class="profile-bars">
            <div class="profile-bar-item">
                <label>Risk</label>
                <div class="profile-bar-track"><div class="profile-bar-fill" id="bar-risk"></div></div>
            </div>
            <div class="profile-bar-item">
                <label>Diversity</label>
                <div class="profile-bar-track"><div class="profile-bar-fill" id="bar-diversity"></div></div>
            </div>
            <div class="profile-bar-item">
                <label>Activity</label>
                <div class="profile-bar-track"><div class="profile-bar-fill" id="bar-activity"></div></div>
            </div>
            <div class="profile-bar-item">
                <label>Timing</label>
                <div class="profile-bar-track"><div class="profile-bar-fill" id="bar-timing"></div></div>
            </div>
        </div>
        <div class="grade-section">
            <h4>Grade</h4>
            <div class="grade-circle ${grade.cssClass}">${grade.letter}</div>
            <p class="grade-message">${grade.message}</p>
        </div>
    `;

    // Animate bars after a short delay
    setTimeout(() => {
        const bars = { 'bar-risk': profile.risk, 'bar-diversity': profile.diversity,
                       'bar-activity': profile.activity, 'bar-timing': profile.timing };
        for (const [id, value] of Object.entries(bars)) {
            const el = document.getElementById(id);
            if (el) el.style.width = value + '%';
        }
    }, 300);
}

function buildInvestorProfile(totalValue, totalReturn, sp500Return) {
    const posCount = countPositions();
    const cashPct = (state.cash / totalValue) * 100;

    const risk = Math.round(clamp(30 + state.maxDrawdown * 120, 5, 100));
    const diversity = Math.round(clamp(posCount * 14, 5, 100));
    const activity = Math.round(clamp(state.tradeCount * 1.1, 5, 100));
    const timing = Math.round(clamp(50 + (totalReturn - sp500Return) * 1.2, 5, 100));

    let icon, name, description;

    if (state.tradeCount <= 3) {
        icon = '🦥'; name = 'The Observer';
        description = 'You barely participated. Markets reward action — capital sitting idle earns nothing.';
    } else if (state.tradeCount > 80) {
        icon = '⚡'; name = 'The Day Trader';
        description = 'Constant trading defined your style. High energy, but frequent trades can erode returns.';
    } else if (posCount >= 6) {
        icon = '🌐'; name = 'The Architect';
        description = 'A well-diversified portfolio across sectors. Professional-grade risk management.';
    } else if (cashPct > 55) {
        icon = '🐢'; name = 'The Conservative';
        description = 'Cash-heavy approach. Safe, but missed opportunities for growth.';
    } else if (posCount <= 2 && getHoldingsValue() > state.startingCash * 0.5) {
        icon = '🎯'; name = 'The Concentrated Bet';
        description = 'High conviction on few picks. Bold when it works, painful when it doesn\'t.';
    } else if (totalReturn > sp500Return * 1.5 && totalReturn > 20) {
        icon = '🦊'; name = 'The Alpha Hunter';
        description = 'You found returns the market missed. Exceptional stock selection and timing.';
    } else if (totalReturn > 0) {
        icon = '🐝'; name = 'The Compounder';
        description = 'Steady growth through discipline. The hallmark of successful long-term investing.';
    } else {
        icon = '🐻'; name = 'The Bear Veteran';
        description = 'Tough markets tested your resolve. The experience gained will serve you well.';
    }

    return { icon, name, description, risk, diversity, activity, timing };
}

function calculateGrade(totalReturn, sp500Return) {
    if (totalReturn >= 400 && totalReturn > sp500Return + 30)
        return { letter: 'A+', cssClass: 'grade-a', message: 'Legendary. Wall Street-caliber performance.' };
    if (totalReturn >= 150 && totalReturn > sp500Return)
        return { letter: 'A', cssClass: 'grade-a', message: 'You beat the market convincingly. Outstanding.' };
    if (totalReturn >= 80 && totalReturn > sp500Return - 10)
        return { letter: 'A-', cssClass: 'grade-a', message: 'Excellent returns over the decade.' };
    if (totalReturn >= 40)
        return { letter: 'B+', cssClass: 'grade-b', message: 'Strong growth. Well above average.' };
    if (totalReturn >= 15)
        return { letter: 'B', cssClass: 'grade-b', message: 'Solid positive returns.' };
    if (totalReturn >= 0)
        return { letter: 'C+', cssClass: 'grade-c', message: 'Capital preserved, but minimal growth.' };
    if (totalReturn >= -15)
        return { letter: 'C', cssClass: 'grade-c', message: 'Small losses. Markets are hard.' };
    if (totalReturn >= -40)
        return { letter: 'D', cssClass: 'grade-d', message: 'Significant losses. Diversify next time.' };
    return { letter: 'F', cssClass: 'grade-f', message: 'A painful decade. Learn and try again.' };
}


/* ==========================================================================
   17. BOOT
   ========================================================================== */

initApp();