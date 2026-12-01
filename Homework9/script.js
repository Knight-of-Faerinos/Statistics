// ==========================================================
// PRESET BIVARIATE DATASETS
// ==========================================================
const presets = {
    positive: `12, 24.5
18, 31.2
25, 38.0
30, 44.8
36, 49.1
42, 57.5
48, 61.0
55, 69.4
60, 73.2
68, 82.6
74, 88.0
80, 95.3`,

    negative: `1, 48
2, 42
3, 45
4, 34
5, 37
6, 28
7, 30
8, 21
9, 25
10, 16
11, 19
12, 12`,

    independent: `10, 42
15, 18
20, 35
25, 12
30, 48
35, 22
40, 39
45, 15
50, 44
55, 27
60, 31
65, 21`,

    nonlinear: `-3, 9
-2, 4
-1, 1
0, 0
1, 1
2, 4
3, 9`,

    outlier: `10, 12
12, 11
14, 13
15, 12
16, 14
18, 13
20, 15
22, 14
24, 15
85, 92`
};

// ==========================================================
// EVENT LISTENERS (Presets, Synthetic Generator, CSV & Plot)
// ==========================================================
document.getElementById('presetSelect').addEventListener('change', (e) => {
    const selected = e.target.value;
    if (presets[selected]) {
        document.getElementById('datasetInput').value = presets[selected];
        analyzeBivariateData();
    }
});

document.getElementById('datasetInput').addEventListener('input', () => {
    document.getElementById('presetSelect').value = 'custom';
});

document.getElementById('genRho').addEventListener('input', (e) => {
    document.getElementById('genRhoVal').innerText = parseFloat(e.target.value).toFixed(2);
});

document.getElementById('generateBtn').addEventListener('click', generateSyntheticBivariate);
document.getElementById('analyzeBtn').addEventListener('click', analyzeBivariateData);
document.getElementById('showResidualsCheck').addEventListener('change', analyzeBivariateData);

document.getElementById('csvFileInput').addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
        let lines = event.target.result.split(/\r?\n/).filter(l => l.trim() !== '');
        if (document.getElementById('hasHeaderCheck').checked && lines.length > 0) {
            lines.shift();
        }
        document.getElementById('datasetInput').value = lines.join('\n');
        document.getElementById('presetSelect').value = 'custom';
        analyzeBivariateData();
    };
    reader.readAsText(file);
});

// ==========================================================
// SYNTHETIC BIVARIATE GAUSSIAN GENERATOR
// ==========================================================
function boxMullerNormal() {
    let u1 = 0, u2 = 0;
    while (u1 === 0) u1 = Math.random();
    while (u2 === 0) u2 = Math.random();
    return Math.sqrt(-2.0 * Math.log(u1)) * Math.cos(2.0 * Math.PI * u2);
}

function generateSyntheticBivariate() {
    const n = Math.max(5, Math.min(1000, parseInt(document.getElementById('genN').value) || 60));
    const rho = Math.max(-0.99, Math.min(0.99, parseFloat(document.getElementById('genRho').value) || 0));

    // Use distinct scales (sdX = 10, sdY = 20) so both regression slopes visibly differ when |r| < 1
    const muX = 50, sdX = 10;
    const muY = 100, sdY = 20;
    const sqrtOneMinusRho2 = Math.sqrt(1 - rho * rho);

    let rows = [];
    for (let i = 0; i < n; i++) {
        const z1 = boxMullerNormal();
        const z2 = boxMullerNormal();
        const x = muX + sdX * z1;
        const y = muY + sdY * (rho * z1 + sqrtOneMinusRho2 * z2);
        rows.push(`${x.toFixed(3)}, ${y.toFixed(3)}`);
    }

    document.getElementById('datasetInput').value = rows.join('\n');
    document.getElementById('presetSelect').value = 'custom';
    analyzeBivariateData();
}

// ==========================================================
// MAIN REGRESSION & CORRELATION ENGINE
// ==========================================================
function analyzeBivariateData() {
    const rawText = document.getElementById('datasetInput').value.trim();
    const lines = rawText.split(/\r?\n/);

    let xs = [];
    let ys = [];

    // 1. PARSE NUMERIC PAIRS (X, Y)
    for (let line of lines) {
        line = line.trim();
        if (!line) continue;

        let parts = line.includes(',') ? line.split(',') :
                    line.includes(';') ? line.split(';') :
                    line.split(/\s+/);

        if (parts.length >= 2) {
            const xVal = parseFloat(parts[0].trim());
            const yVal = parseFloat(parts[1].trim());
            if (!isNaN(xVal) && !isNaN(yVal)) {
                xs.push(xVal);
                ys.push(yVal);
            }
        }
    }

    const n = xs.length;
    if (n < 2) {
        alert("Please enter at least 2 valid numeric (x, y) pairs.");
        return;
    }

    // 2. SAMPLE MEANS (CENTROID)
    const meanX = xs.reduce((acc, v) => acc + v, 0) / n;
    const meanY = ys.reduce((acc, v) => acc + v, 0) / n;

    // 3. SUMS OF SQUARES & CROSS-PRODUCTS (Sxx, Syy, Sxy)
    let sxx = 0;
    let syy = 0;
    let sxy = 0;

    for (let i = 0; i < n; i++) {
        const dx = xs[i] - meanX;
        const dy = ys[i] - meanY;
        sxx += dx * dx;
        syy += dy * dy;
        sxy += dx * dy;
    }

    if (sxx === 0 || syy === 0) {
        alert("Both X and Y must have non-zero variance to compute both regression lines and Pearson correlation.");
        return;
    }

    const sdX = Math.sqrt(sxx / (n - 1));
    const sdY = Math.sqrt(syy / (n - 1));
    const covXY = sxy / (n - 1);

    // 4. BOTH OLS REGRESSION LINES
    // Line 1: Y on X -> y_hat = a_yx + b_yx * x
    const bYX = sxy / sxx;
    const aYX = meanY - bYX * meanX;

    // Line 2: X on Y -> x_hat = a_xy + b_xy * y
    const bXY = sxy / syy;
    const aXY = meanX - bXY * meanY;

    // 5. PEARSON CORRELATION & GEOMETRIC AVERAGE VERIFICATION
    const rDirect = sxy / Math.sqrt(sxx * syy);
    const rSquared = rDirect * rDirect;

    const sign = bYX >= 0 ? 1 : -1;
    const rGeomMean = sign * Math.sqrt(Math.max(0, bYX * bXY));
    const verificationDiff = Math.abs(rDirect - rGeomMean);

    // 6. ANOVA VARIANCE DECOMPOSITION (Y on X) & T-TEST FOR H0: rho = 0
    const tss = syy;
    const ess = bYX * bYX * sxx;
    const rss = Math.max(0, tss - ess);

    let tStatText = "N/A (n ≤ 2)";
    if (n > 2) {
        if (Math.abs(rDirect) >= 0.9999999999) {
            tStatText = "t = ±∞, p-value = 0.0000 (Exact Linear Fit)";
        } else {
            const df = n - 2;
            const tStat = rDirect * Math.sqrt(df / (1 - rSquared));
            const pVal = studentTTwoSidedPValue(Math.abs(tStat), df);
            const pStr = pVal < 0.0001 ? pVal.toExponential(4) : pVal.toFixed(4);
            tStatText = `t = ${tStat.toFixed(4)} (df = ${df}), p-value = ${pStr}`;
        }
    }

    // 7. UPDATE NUMERICAL SUMMARY IN DOM
    document.getElementById('centroid-out').innerText =
        `n = ${n}  |  (x̄, ȳ) = (${meanX.toFixed(4)}, ${meanY.toFixed(4)})`;

    document.getElementById('spread-out').innerText =
        `sₓ = ${sdX.toFixed(4)},  sᵧ = ${sdY.toFixed(4)},  Cov(X, Y) = ${covXY.toFixed(4)}`;

    const signBYX = bYX >= 0 ? '+' : '−';
    document.getElementById('line-yx-out').innerText =
        `ŷ = ${aYX.toFixed(4)} ${signBYX} ${Math.abs(bYX).toFixed(4)}·x   (slope bᵧ|ₓ = ${bYX.toFixed(4)})`;

    const signBXY = bXY >= 0 ? '+' : '−';
    document.getElementById('line-xy-out').innerText =
        `x̂ = ${aXY.toFixed(4)} ${signBXY} ${Math.abs(bXY).toFixed(4)}·y   (slope bₓ|ᵧ = ${bXY.toFixed(4)})`;

    document.getElementById('pearson-r-out').innerText =
        `r = ${rDirect.toFixed(6)}   (R² = ${rSquared.toFixed(4)})`;

    document.getElementById('geom-mean-out').innerText =
        `r_geom = ${rGeomMean.toFixed(6)}`;

    document.getElementById('verify-diff-out').innerText =
        `${verificationDiff.toExponential(2)} (Exact Algebraic Match)`;

    document.getElementById('anova-out').innerText =
        `TSS = ${tss.toFixed(2)}  |  ESS = ${ess.toFixed(2)}  |  RSS = ${rss.toFixed(2)}  (ESS / TSS = ${(ess / tss).toFixed(4)})`;

    document.getElementById('ttest-out').innerText = tStatText;

    // 8. PLOTLY SCATTER PLOT WITH BOTH REGRESSION LINES & RESIDUALS
    const showResiduals = document.getElementById('showResidualsCheck').checked;
    renderRegressionPlot(xs, ys, meanX, meanY, aYX, bYX, aXY, bXY, showResiduals);
}

// ==========================================================
// PLOTLY VISUALIZATION
// ==========================================================
function renderRegressionPlot(xs, ys, meanX, meanY, aYX, bYX, aXY, bXY, showResiduals) {
    const minX = Math.min(...xs);
    const maxX = Math.max(...xs);
    const minY = Math.min(...ys);
    const maxY = Math.max(...ys);

    const padX = (maxX - minX) * 0.12 || 1;
    const padY = (maxY - minY) * 0.12 || 1;

    const xStart = minX - padX;
    const xEnd = maxX + padX;
    const yStart = minY - padY;
    const yEnd = maxY + padY;

    let traces = [];

    // Optional OLS Residual Segments (Vertical for Y|X, Horizontal for X|Y)
    if (showResiduals) {
        let vertX = [], vertY = [];
        let horizX = [], horizY = [];

        for (let i = 0; i < xs.length; i++) {
            const yHat = aYX + bYX * xs[i];
            vertX.push(xs[i], xs[i], null);
            vertY.push(ys[i], yHat, null);

            const xHat = aXY + bXY * ys[i];
            horizX.push(xs[i], xHat, null);
            horizY.push(ys[i], ys[i], null);
        }

        traces.push({
            x: vertX,
            y: vertY,
            mode: 'lines',
            type: 'scatter',
            name: 'Vertical Residuals (yᵢ − ŷᵢ)',
            line: { color: 'rgba(139, 233, 253, 0.38)', width: 1.2, dash: 'dot' },
            hoverinfo: 'none'
        });

        traces.push({
            x: horizX,
            y: horizY,
            mode: 'lines',
            type: 'scatter',
            name: 'Horizontal Residuals (xᵢ − x̂ᵢ)',
            line: { color: 'rgba(255, 184, 108, 0.38)', width: 1.2, dash: 'dot' },
            hoverinfo: 'none'
        });
    }

    // Line 1: Regression of Y on X -> y = aYX + bYX * x
    traces.push({
        x: [xStart, xEnd],
        y: [aYX + bYX * xStart, aYX + bYX * xEnd],
        mode: 'lines',
        type: 'scatter',
        name: 'Reg. Y on X (ŷ = a + bx)',
        line: { color: '#8be9fd', width: 2.5 }
    });

    // Line 2: Regression of X on Y -> x = aXY + bXY * y
    traces.push({
        x: [aXY + bXY * yStart, aXY + bXY * yEnd],
        y: [yStart, yEnd],
        mode: 'lines',
        type: 'scatter',
        name: 'Reg. X on Y (x̂ = c + dy)',
        line: { color: '#ffb86c', width: 2.5, dash: 'dash' }
    });

    // Observations scatter trace
    traces.push({
        x: xs,
        y: ys,
        mode: 'markers',
        type: 'scatter',
        name: 'Observations (xᵢ, yᵢ)',
        marker: { color: '#50fa7b', size: 8, line: { color: '#1a1a24', width: 1 } }
    });

    // Centroid marker (intersection of both regression lines)
    traces.push({
        x: [meanX],
        y: [meanY],
        mode: 'markers',
        type: 'scatter',
        name: `Centroid (${meanX.toFixed(2)}, ${meanY.toFixed(2)})`,
        marker: { color: '#ff5555', size: 13, symbol: 'diamond', line: { color: '#ffffff', width: 1.5 } }
    });

    const layout = {
        plot_bgcolor: '#252533',
        paper_bgcolor: '#1e1e29',
        font: { color: '#d1d1e0', family: 'Courier New' },
        xaxis: { gridcolor: '#444', zerolinecolor: '#666', title: 'Variable X', range: [xStart, xEnd] },
        yaxis: { gridcolor: '#444', zerolinecolor: '#666', title: 'Variable Y', range: [yStart, yEnd] },
        margin: { l: 55, r: 25, t: 55, b: 50 },
        legend: { orientation: 'h', x: 0.5, xanchor: 'center', y: 1.18 }
    };

    Plotly.newPlot('chartRegression', traces, layout);
}

// ==========================================================
// EXACT TWO-SIDED STUDENT-T P-VALUE (Regularized Beta)
// ==========================================================
function studentTTwoSidedPValue(tAbs, df) {
    const x = df / (df + tAbs * tAbs);
    return regularizedIncompleteBeta(df / 2, 0.5, x);
}

function logGamma(z) {
    const coeffs = [
        76.18009172947146, -86.50532032941677,
        24.01409824083091, -1.231739572450155,
        0.1208650973866179e-2, -0.5395239384953e-5
    ];
    let x = z;
    let y = z;
    let tmp = x + 5.5;
    tmp -= (x + 0.5) * Math.log(tmp);
    let ser = 1.000000000190015;
    for (let j = 0; j < coeffs.length; j++) {
        ser += coeffs[j] / ++y;
    }
    return -tmp + Math.log(2.5066282746310005 * ser / x);
}

function betacf(a, b, x) {
    const MAXIT = 200;
    const EPS = 3.0e-14;
    const FPMIN = 1.0e-30;
    const qab = a + b;
    const qap = a + 1.0;
    const qam = a - 1.0;
    let c = 1.0;
    let d = 1.0 - qab * x / qap;
    if (Math.abs(d) < FPMIN) d = FPMIN;
    d = 1.0 / d;
    let h = d;

    for (let m = 1; m <= MAXIT; m++) {
        const m2 = 2 * m;
        let aa = m * (b - m) * x / ((qam + m2) * (a + m2));
        d = 1.0 + aa * d;
        if (Math.abs(d) < FPMIN) d = FPMIN;
        c = 1.0 + aa / c;
        if (Math.abs(c) < FPMIN) c = FPMIN;
        d = 1.0 / d;
        h *= d * c;

        aa = -(a + m) * (qab + m) * x / ((a + m2) * (qap + m2));
        d = 1.0 + aa * d;
        if (Math.abs(d) < FPMIN) d = FPMIN;
        c = 1.0 + aa / c;
        if (Math.abs(c) < FPMIN) c = FPMIN;
        d = 1.0 / d;
        const del = d * c;
        h *= del;
        if (Math.abs(del - 1.0) < EPS) break;
    }
    return h;
}

function regularizedIncompleteBeta(a, b, x) {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    const bt = Math.exp(logGamma(a + b) - logGamma(a) - logGamma(b) + a * Math.log(x) + b * Math.log(1 - x));
    if (x < (a + 1.0) / (a + b + 2.0)) {
        return bt * betacf(a, b, x) / a;
    } else {
        return 1.0 - bt * betacf(b, a, 1.0 - x) / b;
    }
}

// ==========================================================
// INITIALIZE ON PAGE LOAD
// ==========================================================
window.onload = () => {
    document.getElementById('datasetInput').value = presets.positive;
    analyzeBivariateData();
};
