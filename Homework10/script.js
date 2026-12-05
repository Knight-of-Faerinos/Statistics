// ==========================================================
// EXERCISE 1: HOMOGENEOUS POISSON PROCESS SIMULATION
// ==========================================================
document.getElementById('runPoissonBtn').addEventListener('click', simulatePoissonProcess);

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

function gammaPDF(s, k, lambda) {
    if (s < 0) return 0;
    if (s === 0) return k === 1 ? lambda : 0;
    const logVal = k * Math.log(lambda) + (k - 1) * Math.log(s) - lambda * s - logGamma(k);
    return Math.exp(logVal);
}

function computeMeanAndVariance(arr) {
    const n = arr.length;
    const mean = arr.reduce((a, b) => a + b, 0) / n;
    const variance = arr.reduce((acc, v) => acc + Math.pow(v - mean, 2), 0) / (n - 1);
    return { mean, variance };
}

function simulatePoissonProcess() {
    const lambda = Math.max(0.05, parseFloat(document.getElementById('poissonLambda').value) || 2.0);
    const k = Math.max(1, Math.min(40, parseInt(document.getElementById('poissonK').value) || 5));
    const M = Math.max(100, Math.min(20000, parseInt(document.getElementById('poissonM').value) || 3000));

    let interarrivalTimes = [];
    let kthArrivalTimes = [];

    // Generate M independent realizations of the first k events
    for (let m = 0; m < M; m++) {
        let arrivalSum = 0;
        for (let i = 1; i <= k; i++) {
            // Inverse transform sampling for Exponential(lambda): T = -ln(1 - U) / lambda
            let u = 0;
            while (u === 0) u = Math.random();
            const t = -Math.log(1 - u) / lambda;
            interarrivalTimes.push(t);
            arrivalSum += t;
        }
        kthArrivalTimes.push(arrivalSum);
    }

    // Empirical vs Theoretical Moments
    const interStats = computeMeanAndVariance(interarrivalTimes);
    const arrStats = computeMeanAndVariance(kthArrivalTimes);

    const theoInterMean = 1 / lambda;
    const theoInterVar = 1 / (lambda * lambda);
    const theoArrMean = k / lambda;
    const theoArrVar = k / (lambda * lambda);

    document.getElementById('inter-emp-out').innerText =
        `Mean = ${interStats.mean.toFixed(4)},  Var = ${interStats.variance.toFixed(4)}`;
    document.getElementById('inter-theo-out').innerText =
        `1/λ = ${theoInterMean.toFixed(4)},  1/λ² = ${theoInterVar.toFixed(4)}`;

    document.getElementById('arr-emp-out').innerText =
        `Mean = ${arrStats.mean.toFixed(4)},  Var = ${arrStats.variance.toFixed(4)}`;
    document.getElementById('arr-theo-out').innerText =
        `k/λ = ${theoArrMean.toFixed(4)},  k/λ² = ${theoArrVar.toFixed(4)}`;

    const baseLayout = {
        plot_bgcolor: '#252533',
        paper_bgcolor: '#1e1e29',
        font: { color: '#d1d1e0', family: 'Courier New' },
        margin: { l: 55, r: 25, t: 40, b: 50 },
        legend: { orientation: 'h', x: 0.5, xanchor: 'center', y: 1.15 }
    };

    // Plot 1A: Interarrival Times vs Exponential(lambda)
    const maxT = Math.max(...interarrivalTimes);
    let expX = [], expY = [];
    const gridSteps = 250;
    for (let i = 0; i <= gridSteps; i++) {
        const t = (i / gridSteps) * maxT;
        expX.push(t);
        expY.push(lambda * Math.exp(-lambda * t));
    }

    Plotly.newPlot('chartInterarrival', [
        {
            x: interarrivalTimes,
            type: 'histogram',
            histnorm: 'probability density',
            name: 'Empirical Interarrivals',
            marker: { color: 'rgba(139, 233, 253, 0.55)', line: { color: '#1e1e29', width: 1 } }
        },
        {
            x: expX,
            y: expY,
            mode: 'lines',
            name: `Theoretical Exp(λ=${lambda})`,
            line: { color: '#ff79c6', width: 3 }
        }
    ], {
        ...baseLayout,
        xaxis: { gridcolor: '#444', title: 'Interarrival Time (t)' },
        yaxis: { gridcolor: '#444', title: 'Probability Density' }
    });

    // Plot 1B: k-th Arrival Time vs Gamma(k, lambda)
    const maxS = Math.max(...kthArrivalTimes);
    let gamX = [], gamY = [];
    for (let i = 0; i <= gridSteps; i++) {
        const s = (i / gridSteps) * maxS;
        gamX.push(s);
        gamY.push(gammaPDF(s, k, lambda));
    }

    Plotly.newPlot('chartArrival', [
        {
            x: kthArrivalTimes,
            type: 'histogram',
            histnorm: 'probability density',
            name: `Empirical S_${k}`,
            marker: { color: 'rgba(189, 147, 249, 0.55)', line: { color: '#1e1e29', width: 1 } }
        },
        {
            x: gamX,
            y: gamY,
            mode: 'lines',
            name: `Theoretical Gamma(k=${k}, λ=${lambda})`,
            line: { color: '#50fa7b', width: 3 }
        }
    ], {
        ...baseLayout,
        xaxis: { gridcolor: '#444', title: `Arrival Time of Event #${k} (s)` },
        yaxis: { gridcolor: '#444', title: 'Probability Density' }
    });
}

// ==========================================================
// EXERCISE 2: PARABOLIC REGRESSION & R^2 VS PEARSON r^2
// ==========================================================
const polyPresets = {
    parabola_noisy: `-4, 19.8
-3, 13.5
-2, 8.4
-1, 4.1
0, 2.2
1, 1.1
2, 2.3
3, 4.9
4, 8.8
5, 14.6
6, 21.9`,

    parabola_symmetric: `-3, 9
-2, 4
-1, 1
0, 0
1, 1
2, 4
3, 9`,

    pure_linear: `1, 5
2, 7
3, 9
4, 11
5, 13
6, 15
7, 17
8, 19`,

    concave_curve: `0, 10.2
1, 15.4
2, 19.8
3, 23.6
4, 25.9
5, 27.5
6, 28.1
7, 27.4
8, 25.8
9, 23.1
10, 19.7`
};

document.getElementById('polyPresetSelect').addEventListener('change', (e) => {
    const sel = e.target.value;
    if (polyPresets[sel]) {
        document.getElementById('polyDatasetInput').value = polyPresets[sel];
        runParabolicRegression();
    }
});

document.getElementById('polyDatasetInput').addEventListener('input', () => {
    document.getElementById('polyPresetSelect').value = 'custom';
});

document.getElementById('runPolyBtn').addEventListener('click', runParabolicRegression);

document.getElementById('polyCsvInput').addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
        let lines = event.target.result.split(/\r?\n/).filter(l => l.trim() !== '');
        if (document.getElementById('polyHeaderCheck').checked && lines.length > 0) {
            lines.shift();
        }
        document.getElementById('polyDatasetInput').value = lines.join('\n');
        document.getElementById('polyPresetSelect').value = 'custom';
        runParabolicRegression();
    };
    reader.readAsText(file);
});

// Solve 3x3 linear system A * sol = b via Gaussian elimination with partial pivoting
function solve3x3(A, b) {
    let M = A.map((row, i) => [...row, b[i]]);
    for (let col = 0; col < 3; col++) {
        let maxRow = col;
        for (let row = col + 1; row < 3; row++) {
            if (Math.abs(M[row][col]) > Math.abs(M[maxRow][col])) maxRow = row;
        }
        [M[col], M[maxRow]] = [M[maxRow], M[col]];
        if (Math.abs(M[col][col]) < 1e-14) return null;

        for (let row = col + 1; row < 3; row++) {
            const factor = M[row][col] / M[col][col];
            for (let j = col; j <= 3; j++) {
                M[row][j] -= factor * M[col][j];
            }
        }
    }
    let sol = [0, 0, 0];
    for (let i = 2; i >= 0; i--) {
        let sum = M[i][3];
        for (let j = i + 1; j < 3; j++) sum -= M[i][j] * sol[j];
        sol[i] = sum / M[i][i];
    }
    return sol;
}

function runParabolicRegression() {
    const rawText = document.getElementById('polyDatasetInput').value.trim();
    const lines = rawText.split(/\r?\n/);

    let xs = [], ys = [];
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
    const distinctX = new Set(xs).size;
    if (n < 3 || distinctX < 3) {
        alert("Please provide at least 3 observations with 3 distinct X values to fit a parabola.");
        return;
    }

    const meanX = xs.reduce((a, v) => a + v, 0) / n;
    const meanY = ys.reduce((a, v) => a + v, 0) / n;

    // Center u_i = x_i - meanX for numerical stability when solving the 3x3 normal equations
    let s1 = 0, s2 = 0, s3 = 0, s4 = 0;
    let t0 = 0, t1 = 0, t2 = 0;
    let sxx = 0, syy = 0, sxy = 0;

    for (let i = 0; i < n; i++) {
        const u = xs[i] - meanX;
        const u2 = u * u;
        const dy = ys[i] - meanY;

        s1 += u;
        s2 += u2;
        s3 += u2 * u;
        s4 += u2 * u2;

        t0 += ys[i];
        t1 += u * ys[i];
        t2 += u2 * ys[i];

        sxx += u2;
        syy += dy * dy;
        sxy += u * dy;
    }

    if (syy === 0) {
        alert("Variable Y has zero variance; R² is undefined.");
        return;
    }

    const centeredCoeffs = solve3x3(
        [
            [n,  s1, s2],
            [s1, s2, s3],
            [s2, s3, s4]
        ],
        [t0, t1, t2]
    );

    if (!centeredCoeffs) {
        alert("Singular design matrix: cannot uniquely determine parabolic coefficients.");
        return;
    }

    // Expand y_hat = alpha + beta*(x - meanX) + gamma*(x - meanX)^2 into a + b*x + c*x^2
    const [alpha, beta, gamma] = centeredCoeffs;
    const c = gamma;
    const b = beta - 2 * gamma * meanX;
    const a = alpha - beta * meanX + gamma * meanX * meanX;

    // Linear OLS line: y_hat_lin = a0 + b0*x
    const b0 = sxy / sxx;
    const a0 = meanY - b0 * meanX;

    // Compute TSS, RSS_quad, R^2_quad, Adjusted R^2, Pearson r^2, and r^2(Y, Y_hat_quad)
    let rssQuad = 0;
    let yHatsQuad = [];
    for (let i = 0; i < n; i++) {
        const yHat = a + b * xs[i] + c * xs[i] * xs[i];
        yHatsQuad.push(yHat);
        rssQuad += Math.pow(ys[i] - yHat, 2);
    }

    const tss = syy;
    const r2Quad = Math.max(0, Math.min(1, 1 - rssQuad / tss));
    const adjR2Quad = n > 3 ? (1 - (1 - r2Quad) * (n - 1) / (n - 3)) : NaN;

    const pearsonR = sxy / Math.sqrt(sxx * syy);
    const pearsonR2 = pearsonR * pearsonR;

    // Correlation between observed Y and fitted Y_hat_quad
    const meanYHat = yHatsQuad.reduce((acc, v) => acc + v, 0) / n;
    let syyHat = 0, syHatYHat = 0;
    for (let i = 0; i < n; i++) {
        syyHat += (ys[i] - meanY) * (yHatsQuad[i] - meanYHat);
        syHatYHat += Math.pow(yHatsQuad[i] - meanYHat, 2);
    }
    const rYYHat2 = syHatYHat > 0 ? Math.pow(syyHat / Math.sqrt(syy * syHatYHat), 2) : 0;

    const r2Diff = r2Quad - pearsonR2;

    // Format equations
    const signB = b >= 0 ? '+' : '−';
    const signC = c >= 0 ? '+' : '−';
    document.getElementById('poly-eq-out').innerText =
        `ŷ = ${a.toFixed(4)} ${signB} ${Math.abs(b).toFixed(4)}·x ${signC} ${Math.abs(c).toFixed(4)}·x²`;

    const signB0 = b0 >= 0 ? '+' : '−';
    document.getElementById('lin-eq-out').innerText =
        `ŷ_lin = ${a0.toFixed(4)} ${signB0} ${Math.abs(b0).toFixed(4)}·x`;

    document.getElementById('poly-r2-out').innerText = r2Quad.toFixed(6);
    document.getElementById('poly-adj-r2-out').innerText = isNaN(adjR2Quad) ? 'N/A (n = 3)' : adjR2Quad.toFixed(6);
    document.getElementById('lin-r2-out').innerText = `${pearsonR2.toFixed(6)}   (r = ${pearsonR.toFixed(4)})`;
    document.getElementById('yyhat-r2-out').innerText = `${rYYHat2.toFixed(6)}   (Matches R²_quad)`;

    const diffEl = document.getElementById('r2-diff-out');
    if (Math.abs(c) < 1e-9 || r2Diff < 1e-9) {
        diffEl.innerText = `${r2Diff.toExponential(2)} → Coincide (c ≈ 0, linear fit suffices)`;
        diffEl.className = "success-data";
    } else {
        diffEl.innerText = `+${r2Diff.toFixed(6)} → R²_quad > r² (c = ${c.toFixed(4)} captures curvature)`;
        diffEl.className = "highlight-data";
    }

    // Plot Scatter, Parabola Curve & Linear Line
    const minX = Math.min(...xs);
    const maxX = Math.max(...xs);
    const padX = (maxX - minX) * 0.1 || 1;
    const xStart = minX - padX;
    const xEnd = maxX + padX;

    let curveX = [], curveY = [];
    const steps = 200;
    for (let i = 0; i <= steps; i++) {
        const x = xStart + (i / steps) * (xEnd - xStart);
        curveX.push(x);
        curveY.push(a + b * x + c * x * x);
    }

    Plotly.newPlot('chartPolyRegression', [
        {
            x: xs,
            y: ys,
            mode: 'markers',
            type: 'scatter',
            name: 'Observations (xᵢ, yᵢ)',
            marker: { color: '#ff79c6', size: 9, line: { color: '#1a1a24', width: 1 } }
        },
        {
            x: curveX,
            y: curveY,
            mode: 'lines',
            type: 'scatter',
            name: `Parabola Fit (R² = ${r2Quad.toFixed(3)})`,
            line: { color: '#50fa7b', width: 3 }
        },
        {
            x: [xStart, xEnd],
            y: [a0 + b0 * xStart, a0 + b0 * xEnd],
            mode: 'lines',
            type: 'scatter',
            name: `Linear OLS Fit (r² = ${pearsonR2.toFixed(3)})`,
            line: { color: '#8be9fd', width: 2.5, dash: 'dash' }
        }
    ], {
        plot_bgcolor: '#252533',
        paper_bgcolor: '#1e1e29',
        font: { color: '#d1d1e0', family: 'Courier New' },
        xaxis: { gridcolor: '#444', zerolinecolor: '#666', title: 'Variable X' },
        yaxis: { gridcolor: '#444', zerolinecolor: '#666', title: 'Variable Y' },
        margin: { l: 55, r: 25, t: 45, b: 50 },
        legend: { orientation: 'h', x: 0.5, xanchor: 'center', y: 1.16 }
    });
}

// ==========================================================
// INITIALIZE ON PAGE LOAD
// ==========================================================
window.onload = () => {
    simulatePoissonProcess();
    document.getElementById('polyDatasetInput').value = polyPresets.parabola_noisy;
    runParabolicRegression();
};
