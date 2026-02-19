/**
 * Catanalytics - Interactive UI Application
 */
(function () {
    'use strict';

    // Chart.js defaults for dark theme
    Chart.defaults.color = '#8899aa';
    Chart.defaults.borderColor = '#2a3a4a';
    Chart.defaults.font.family = '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';

    const RESOURCE_COLORS = {
        wood: '#6fbf73',
        wheat: '#ffd54f',
        brick: '#e57373',
        ore: '#90a4ae',
        sheep: '#81c784'
    };

    // Track Chart.js instances to destroy before re-creating
    const charts = {};

    function destroyChart(id) {
        if (charts[id]) { charts[id].destroy(); delete charts[id]; }
    }

    // ===================== TAB NAVIGATION =====================
    document.querySelectorAll('.nav-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
            document.querySelectorAll('.tab-panel').forEach(p => p.classList.remove('active'));
            btn.classList.add('active');
            document.getElementById(btn.dataset.tab).classList.add('active');
        });
    });

    // ===================== TAB 1: DICE PROBABILITY CHART =====================
    (function initDiceChart() {
        const labels = [];
        const data = [];
        const bgColors = [];
        for (let n = 2; n <= 12; n++) {
            labels.push(String(n));
            data.push(parseFloat((CatanEngine.prob(n) * 100).toFixed(2)));
            bgColors.push(n === 6 || n === 8 ? '#c4883a' : (n === 7 ? '#e57373' : '#4fc3f7'));
        }

        charts['dice-chart'] = new Chart(document.getElementById('dice-chart'), {
            type: 'bar',
            data: {
                labels,
                datasets: [{
                    label: 'Probability (%)',
                    data,
                    backgroundColor: bgColors,
                    borderRadius: 4
                }]
            },
            options: {
                responsive: true,
                plugins: {
                    legend: { display: false },
                    title: { display: true, text: 'Dice Roll Probability Distribution', color: '#f0c060' }
                },
                scales: {
                    y: {
                        beginAtZero: true,
                        title: { display: true, text: 'Probability (%)' },
                        grid: { color: '#1e2e3e' }
                    },
                    x: {
                        title: { display: true, text: 'Dice Sum' },
                        grid: { display: false }
                    }
                }
            }
        });
    })();

    // ===================== TAB 2: MONTE CARLO SIMULATOR =====================
    document.getElementById('mc-run').addEventListener('click', function () {
        const btn = this;
        btn.disabled = true;
        const statusEl = document.getElementById('mc-status');
        statusEl.style.display = 'block';
        statusEl.textContent = 'Running simulation...';

        // Defer to allow UI update
        setTimeout(() => {
            const production = {
                wood: CatanEngine.parseNumbers(document.getElementById('mc-wood').value),
                wheat: CatanEngine.parseNumbers(document.getElementById('mc-wheat').value),
                brick: CatanEngine.parseNumbers(document.getElementById('mc-brick').value),
                ore: CatanEngine.parseNumbers(document.getElementById('mc-ore').value),
                sheep: CatanEngine.parseNumbers(document.getElementById('mc-sheep').value)
            };
            const turns = parseInt(document.getElementById('mc-turns').value, 10) || 60;
            const iterations = parseInt(document.getElementById('mc-iterations').value, 10) || 10000;

            const results = CatanEngine.simulateResources(production, turns, iterations);

            // Stats
            const statsEl = document.getElementById('mc-stats');
            statsEl.innerHTML = '';
            for (const res of ['wood', 'wheat', 'brick', 'ore', 'sheep']) {
                const r = results[res];
                const hexNums = production[res].join(', ') || 'none';
                statsEl.innerHTML += `
                    <div class="stat-card">
                        <div class="stat-label" style="color:${RESOURCE_COLORS[res]}">${res}</div>
                        <div class="stat-value">${r.mean.toFixed(1)}</div>
                        <div class="stat-sub">avg per game | std: ${r.std.toFixed(1)}</div>
                        <div class="stat-sub">hexes: ${hexNums}</div>
                    </div>`;
            }

            // Charts
            for (const res of ['wood', 'wheat', 'brick', 'ore', 'sheep']) {
                const chartId = 'mc-chart-' + res;
                destroyChart(chartId);

                const hist = results[res].histogram;
                const keys = Object.keys(hist).map(Number).sort((a, b) => a - b);
                const labels = keys.map(String);
                const data = keys.map(k => hist[k]);

                charts[chartId] = new Chart(document.getElementById(chartId), {
                    type: 'bar',
                    data: {
                        labels,
                        datasets: [{
                            label: `${res} frequency`,
                            data,
                            backgroundColor: RESOURCE_COLORS[res] + '99',
                            borderColor: RESOURCE_COLORS[res],
                            borderWidth: 1,
                            borderRadius: 2
                        }]
                    },
                    options: {
                        responsive: true,
                        plugins: {
                            legend: { display: false },
                            title: { display: true, text: `${res.charAt(0).toUpperCase() + res.slice(1)} — Distribution over ${iterations.toLocaleString()} games`, color: RESOURCE_COLORS[res] }
                        },
                        scales: {
                            y: { beginAtZero: true, title: { display: true, text: 'Games' }, grid: { color: '#1e2e3e' } },
                            x: { title: { display: true, text: 'Total produced in ' + turns + ' turns' }, grid: { display: false } }
                        }
                    }
                });
            }

            document.getElementById('mc-results').style.display = 'block';
            statusEl.textContent = `Simulation complete: ${iterations.toLocaleString()} games of ${turns} turns each.`;
            btn.disabled = false;
        }, 50);
    });

    // ===================== TAB 3: NUMBER COMPARISON =====================
    document.getElementById('cmp-run').addEventListener('click', function () {
        const btn = this;
        btn.disabled = true;
        const statusEl = document.getElementById('cmp-status');
        statusEl.style.display = 'block';
        statusEl.textContent = 'Running comparison...';

        setTimeout(() => {
            const numbersA = CatanEngine.parseNumbers(document.getElementById('cmp-a').value);
            const numbersB = CatanEngine.parseNumbers(document.getElementById('cmp-b').value);
            const turns = parseInt(document.getElementById('cmp-turns').value, 10) || 60;
            const iterations = parseInt(document.getElementById('cmp-iterations').value, 10) || 10000;

            if (numbersA.length === 0 || numbersB.length === 0) {
                statusEl.textContent = 'Please enter valid dice numbers for both strategies.';
                btn.disabled = false;
                return;
            }

            const result = CatanEngine.compareNumbers(numbersA, numbersB, turns, iterations);

            // Stats
            const statsEl = document.getElementById('cmp-stats');
            const aLabel = numbersA.join('+');
            const bLabel = numbersB.join('+');
            const aPips = CatanEngine.pipScore(numbersA);
            const bPips = CatanEngine.pipScore(numbersB);
            statsEl.innerHTML = `
                <div class="stat-card">
                    <div class="stat-label" style="color:#4fc3f7">A: ${aLabel}</div>
                    <div class="stat-value">${result.a.mean.toFixed(1)}</div>
                    <div class="stat-sub">avg hits | ${aPips} pips | std: ${result.a.std.toFixed(1)}</div>
                </div>
                <div class="stat-card">
                    <div class="stat-label" style="color:#ff8a65">B: ${bLabel}</div>
                    <div class="stat-value">${result.b.mean.toFixed(1)}</div>
                    <div class="stat-sub">avg hits | ${bPips} pips | std: ${result.b.std.toFixed(1)}</div>
                </div>
                <div class="stat-card">
                    <div class="stat-label">A Wins</div>
                    <div class="stat-value">${(result.aWins / iterations * 100).toFixed(1)}%</div>
                    <div class="stat-sub">${result.aWins.toLocaleString()} games</div>
                </div>
                <div class="stat-card">
                    <div class="stat-label">B Wins</div>
                    <div class="stat-value">${(result.bWins / iterations * 100).toFixed(1)}%</div>
                    <div class="stat-sub">${result.bWins.toLocaleString()} games</div>
                </div>
                <div class="stat-card">
                    <div class="stat-label">Ties</div>
                    <div class="stat-value">${(result.ties / iterations * 100).toFixed(1)}%</div>
                    <div class="stat-sub">${result.ties.toLocaleString()} games</div>
                </div>`;

            // Overlay histogram chart
            destroyChart('cmp-chart');
            const allKeys = new Set();
            for (const k of Object.keys(result.a.histogram)) allKeys.add(Number(k));
            for (const k of Object.keys(result.b.histogram)) allKeys.add(Number(k));
            const sorted = [...allKeys].sort((a, b) => a - b);
            const labelsArr = sorted.map(String);
            const dataA = sorted.map(k => result.a.histogram[k] || 0);
            const dataB = sorted.map(k => result.b.histogram[k] || 0);

            charts['cmp-chart'] = new Chart(document.getElementById('cmp-chart'), {
                type: 'bar',
                data: {
                    labels: labelsArr,
                    datasets: [
                        { label: `A: ${aLabel}`, data: dataA, backgroundColor: '#4fc3f766', borderColor: '#4fc3f7', borderWidth: 1, borderRadius: 2 },
                        { label: `B: ${bLabel}`, data: dataB, backgroundColor: '#ff8a6566', borderColor: '#ff8a65', borderWidth: 1, borderRadius: 2 }
                    ]
                },
                options: {
                    responsive: true,
                    plugins: {
                        title: { display: true, text: 'Hit Distribution Comparison', color: '#f0c060' }
                    },
                    scales: {
                        y: { beginAtZero: true, title: { display: true, text: 'Games' }, grid: { color: '#1e2e3e' } },
                        x: { title: { display: true, text: `Total hits in ${turns} turns` }, grid: { display: false } }
                    }
                }
            });

            // Insight
            const insightEl = document.getElementById('cmp-insight');
            const diff = Math.abs(result.a.mean - result.b.mean);
            let verdict;
            if (diff < 0.5) {
                verdict = `<strong>Verdict: Near-identical.</strong> The two strategies produce almost the same results (difference of ${diff.toFixed(2)} hits on average). This is essentially a coin flip.`;
            } else if (result.a.mean > result.b.mean) {
                verdict = `<strong>Verdict: Strategy A (${aLabel}) is stronger</strong> by ${diff.toFixed(1)} hits on average per game. A wins ${(result.aWins / iterations * 100).toFixed(1)}% of simulated games.`;
            } else {
                verdict = `<strong>Verdict: Strategy B (${bLabel}) is stronger</strong> by ${diff.toFixed(1)} hits on average per game. B wins ${(result.bWins / iterations * 100).toFixed(1)}% of simulated games.`;
            }
            const aVar = result.a.std, bVar = result.b.std;
            let varianceNote = '';
            if (Math.abs(aVar - bVar) > 0.5) {
                const higher = aVar > bVar ? 'A' : 'B';
                const lower = aVar > bVar ? 'B' : 'A';
                varianceNote = ` Strategy ${higher} has more variance (std: ${Math.max(aVar, bVar).toFixed(1)} vs ${Math.min(aVar, bVar).toFixed(1)}), meaning it's less consistent but can have bigger payoff turns. ${lower} is more predictable.`;
            }
            insightEl.innerHTML = `<h4>Analysis</h4><p>${verdict}${varianceNote}</p>
                <p style="margin-top:0.5rem;color:#6a7a8a">Theoretical pips: A=${aPips}, B=${bPips}. Theoretical expected hits per 36 rolls: A=${aPips}, B=${bPips}.</p>`;

            document.getElementById('cmp-results').style.display = 'block';
            statusEl.textContent = `Comparison complete: ${iterations.toLocaleString()} games of ${turns} turns.`;
            btn.disabled = false;
        }, 50);
    });

    // ===================== TAB 4: BUILD CALCULATOR =====================
    // Preset buttons
    document.querySelectorAll('.preset-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('.preset-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            document.getElementById('bk-wood-need').value = btn.dataset.wood;
            document.getElementById('bk-wheat-need').value = btn.dataset.wheat;
            document.getElementById('bk-brick-need').value = btn.dataset.brick;
            document.getElementById('bk-ore-need').value = btn.dataset.ore;
            document.getElementById('bk-sheep-need').value = btn.dataset.sheep;
        });
    });

    document.getElementById('bk-run').addEventListener('click', function () {
        const btn = this;
        btn.disabled = true;
        const statusEl = document.getElementById('bk-status');
        statusEl.style.display = 'block';
        statusEl.textContent = 'Calculating build timeline...';

        setTimeout(() => {
            const production = {
                wood: CatanEngine.parseNumbers(document.getElementById('bk-wood-prod').value),
                wheat: CatanEngine.parseNumbers(document.getElementById('bk-wheat-prod').value),
                brick: CatanEngine.parseNumbers(document.getElementById('bk-brick-prod').value),
                ore: CatanEngine.parseNumbers(document.getElementById('bk-ore-prod').value),
                sheep: CatanEngine.parseNumbers(document.getElementById('bk-sheep-prod').value)
            };
            const target = {
                wood: parseInt(document.getElementById('bk-wood-need').value, 10) || 0,
                wheat: parseInt(document.getElementById('bk-wheat-need').value, 10) || 0,
                brick: parseInt(document.getElementById('bk-brick-need').value, 10) || 0,
                ore: parseInt(document.getElementById('bk-ore-need').value, 10) || 0,
                sheep: parseInt(document.getElementById('bk-sheep-need').value, 10) || 0
            };
            const maxTurns = parseInt(document.getElementById('bk-turns').value, 10) || 15;
            const iterations = parseInt(document.getElementById('bk-iterations').value, 10) || 10000;

            const totalNeeded = Object.values(target).reduce((s, v) => s + v, 0);
            if (totalNeeded === 0) {
                statusEl.textContent = 'Please set a target build cost (at least 1 resource needed).';
                btn.disabled = false;
                return;
            }

            const probs = CatanEngine.simulateBasket(production, target, maxTurns, iterations);

            // Chart
            destroyChart('bk-chart');
            const labels = [];
            const data = [];
            for (let t = 0; t < probs.length; t++) {
                labels.push('Turn ' + (t + 1));
                data.push(parseFloat((probs[t] * 100).toFixed(1)));
            }

            charts['bk-chart'] = new Chart(document.getElementById('bk-chart'), {
                type: 'line',
                data: {
                    labels,
                    datasets: [{
                        label: 'Probability of affording build (%)',
                        data,
                        borderColor: '#c4883a',
                        backgroundColor: '#c4883a22',
                        fill: true,
                        tension: 0.3,
                        pointRadius: 4,
                        pointBackgroundColor: '#f0c060'
                    }]
                },
                options: {
                    responsive: true,
                    plugins: {
                        title: { display: true, text: 'Cumulative Probability of Affording Build', color: '#f0c060' }
                    },
                    scales: {
                        y: { beginAtZero: true, max: 100, title: { display: true, text: 'Probability (%)' }, grid: { color: '#1e2e3e' } },
                        x: { title: { display: true, text: 'Turn' }, grid: { display: false } }
                    }
                }
            });

            // Stats: find turn where 50%, 75%, 90% achieved
            const statsEl = document.getElementById('bk-stats');
            const thresholds = [50, 75, 90];
            let statsHtml = '';
            for (const thresh of thresholds) {
                const turnIdx = probs.findIndex(p => p * 100 >= thresh);
                const turnLabel = turnIdx >= 0 ? `Turn ${turnIdx + 1}` : `>${maxTurns} turns`;
                statsHtml += `
                    <div class="stat-card">
                        <div class="stat-label">${thresh}% Chance</div>
                        <div class="stat-value">${turnLabel}</div>
                        <div class="stat-sub">to afford this build</div>
                    </div>`;
            }
            // Final turn probability
            statsHtml += `
                <div class="stat-card">
                    <div class="stat-label">At Turn ${maxTurns}</div>
                    <div class="stat-value">${(probs[probs.length - 1] * 100).toFixed(1)}%</div>
                    <div class="stat-sub">chance of affording build</div>
                </div>`;
            // Build cost summary
            const costParts = [];
            for (const res of ['wood', 'wheat', 'brick', 'ore', 'sheep']) {
                if (target[res] > 0) costParts.push(`${target[res]} ${res}`);
            }
            statsHtml += `
                <div class="stat-card">
                    <div class="stat-label">Build Cost</div>
                    <div class="stat-value" style="font-size:1rem">${costParts.join(', ')}</div>
                    <div class="stat-sub">total: ${totalNeeded} resources</div>
                </div>`;
            statsEl.innerHTML = statsHtml;

            document.getElementById('bk-results').style.display = 'block';
            statusEl.textContent = `Calculated over ${iterations.toLocaleString()} simulations, ${maxTurns} turns max.`;
            btn.disabled = false;
        }, 50);
    });

    // ===================== TAB 5: PLACEMENT ADVISOR =====================
    let spotCount = 2;

    document.getElementById('add-spot').addEventListener('click', () => {
        spotCount++;
        const container = document.getElementById('placement-spots');
        const spot = document.createElement('div');
        spot.className = 'placement-spot';
        spot.dataset.spot = spotCount;
        spot.innerHTML = `
            <h3>Spot ${spotCount} <button class="btn-secondary" style="float:right;padding:0.2rem 0.5rem;font-size:0.75rem" onclick="this.closest('.placement-spot').remove()">Remove</button></h3>
            <div class="spot-hexes">
                ${[0, 1, 2].map(() => `
                    <div class="hex-entry">
                        <select class="hex-resource">
                            <option value="wood">Wood</option>
                            <option value="wheat">Wheat</option>
                            <option value="brick">Brick</option>
                            <option value="ore">Ore</option>
                            <option value="sheep">Sheep</option>
                            <option value="desert">Desert</option>
                        </select>
                        <input type="number" class="hex-number" min="2" max="12" value="6" placeholder="#">
                    </div>`).join('')}
            </div>`;
        container.appendChild(spot);
    });

    document.getElementById('placement-run').addEventListener('click', () => {
        const spots = document.querySelectorAll('.placement-spot');
        const analyses = [];

        spots.forEach((spot, idx) => {
            const hexEntries = spot.querySelectorAll('.hex-entry');
            const hexes = [];
            hexEntries.forEach(entry => {
                const resource = entry.querySelector('.hex-resource').value;
                const number = parseInt(entry.querySelector('.hex-number').value, 10);
                if (resource === 'desert' || (number >= 2 && number <= 12)) {
                    hexes.push({ resource, number: resource === 'desert' ? 0 : number });
                }
            });
            const analysis = CatanEngine.analyzePlacement(hexes);
            analysis.label = `Spot ${idx + 1}`;
            analyses.push(analysis);
        });

        if (analyses.length === 0) return;

        // Find best
        const maxPips = Math.max(...analyses.map(a => a.totalPips));

        // Bar chart comparing pip scores
        destroyChart('placement-chart');
        charts['placement-chart'] = new Chart(document.getElementById('placement-chart'), {
            type: 'bar',
            data: {
                labels: analyses.map(a => a.label),
                datasets: [
                    { label: 'Wood', data: analyses.map(a => a.resourcePips.wood || 0), backgroundColor: RESOURCE_COLORS.wood },
                    { label: 'Wheat', data: analyses.map(a => a.resourcePips.wheat || 0), backgroundColor: RESOURCE_COLORS.wheat },
                    { label: 'Brick', data: analyses.map(a => a.resourcePips.brick || 0), backgroundColor: RESOURCE_COLORS.brick },
                    { label: 'Ore', data: analyses.map(a => a.resourcePips.ore || 0), backgroundColor: RESOURCE_COLORS.ore },
                    { label: 'Sheep', data: analyses.map(a => a.resourcePips.sheep || 0), backgroundColor: RESOURCE_COLORS.sheep }
                ]
            },
            options: {
                responsive: true,
                plugins: {
                    title: { display: true, text: 'Production Pips by Resource (Stacked)', color: '#f0c060' }
                },
                scales: {
                    x: { stacked: true, grid: { display: false } },
                    y: { stacked: true, beginAtZero: true, title: { display: true, text: 'Pips (expected hits per 36 rolls)' }, grid: { color: '#1e2e3e' } }
                }
            }
        });

        // Cards
        const cardsEl = document.getElementById('placement-cards');
        cardsEl.innerHTML = '';
        for (const a of analyses) {
            const isBest = a.totalPips === maxPips && analyses.length > 1;
            const resNames = ['wood', 'wheat', 'brick', 'ore', 'sheep'];
            const maxResPips = Math.max(...resNames.map(r => a.resourcePips[r] || 0), 1);
            const barsHtml = resNames.map(r => {
                const pips = a.resourcePips[r] || 0;
                const pct = (pips / maxResPips * 100).toFixed(0);
                return `<div class="res-bar">
                    <span style="width:50px;color:${RESOURCE_COLORS[r]}">${r}</span>
                    <div style="flex:1;background:#0f1923;border-radius:4px;height:8px;">
                        <div class="res-bar-fill" style="width:${pct}%;background:${RESOURCE_COLORS[r]}"></div>
                    </div>
                    <span style="width:30px;text-align:right">${pips}</span>
                </div>`;
            }).join('');

            cardsEl.innerHTML += `
                <div class="placement-card ${isBest ? 'best' : ''}">
                    <h4>${a.label} ${isBest ? '(Best)' : ''}</h4>
                    <div class="score" style="color:${isBest ? '#f0c060' : '#bcc'}">${a.totalPips} pips</div>
                    <div class="details">
                        ${a.uniqueResources} resource type${a.uniqueResources !== 1 ? 's' : ''} |
                        ${a.uniqueNumbers} unique number${a.uniqueNumbers !== 1 ? 's' : ''} |
                        Diversity: ${(a.diversityScore * 100).toFixed(0)}%
                    </div>
                    <div class="res-breakdown">${barsHtml}</div>
                    <div class="details" style="margin-top:0.5rem">
                        Hexes: ${a.hexes.filter(h => h.resource !== 'desert').map(h => `${h.resource}(${h.number})`).join(', ')}
                    </div>
                </div>`;
        }

        document.getElementById('placement-results').style.display = 'block';
    });

    // ===================== TAB 6: WEIRD GAMES =====================
    document.getElementById('weird-run').addEventListener('click', function () {
        const btn = this;
        btn.disabled = true;
        const statusEl = document.getElementById('weird-status');
        statusEl.style.display = 'block';
        statusEl.textContent = 'Simulating weird games...';

        setTimeout(() => {
            const underdogNum = parseInt(document.getElementById('weird-low').value, 10);
            const favoriteNum = parseInt(document.getElementById('weird-high').value, 10);
            const turns = parseInt(document.getElementById('weird-turns').value, 10) || 60;
            const iterations = parseInt(document.getElementById('weird-iterations').value, 10) || 100000;

            if (underdogNum < 2 || underdogNum > 12 || favoriteNum < 2 || favoriteNum > 12) {
                statusEl.textContent = 'Please enter valid dice numbers (2-12).';
                btn.disabled = false;
                return;
            }

            const result = CatanEngine.simulateWeirdGames(underdogNum, favoriteNum, turns, iterations);

            // Stats
            const statsEl = document.getElementById('weird-stats');
            const underdogPips = CatanEngine.dots(underdogNum);
            const favoritePips = CatanEngine.dots(favoriteNum);
            statsEl.innerHTML = `
                <div class="stat-card">
                    <div class="stat-label">Weird Games</div>
                    <div class="stat-value">${result.weirdPct}%</div>
                    <div class="stat-sub">${result.weirdCount.toLocaleString()} of ${iterations.toLocaleString()}</div>
                </div>
                <div class="stat-card">
                    <div class="stat-label">Underdog (${underdogNum})</div>
                    <div class="stat-value">${result.underdogAvg}</div>
                    <div class="stat-sub">avg hits/game | ${underdogPips} pip${underdogPips !== 1 ? 's' : ''}</div>
                </div>
                <div class="stat-card">
                    <div class="stat-label">Favorite (${favoriteNum})</div>
                    <div class="stat-value">${result.favoriteAvg}</div>
                    <div class="stat-sub">avg hits/game | ${favoritePips} pip${favoritePips !== 1 ? 's' : ''}</div>
                </div>
                <div class="stat-card">
                    <div class="stat-label">Pip Difference</div>
                    <div class="stat-value">${Math.abs(favoritePips - underdogPips)}</div>
                    <div class="stat-sub">${favoriteNum} has ${favoritePips - underdogPips} more pip${Math.abs(favoritePips - underdogPips) !== 1 ? 's' : ''}</div>
                </div>`;

            // Frequency histogram for both numbers
            destroyChart('weird-chart-freq');
            const uHist = {}, fHist = {};
            const allVals = new Set();
            for (let i = 0; i < result.underdogTotals.length; i++) {
                const u = result.underdogTotals[i], f = result.favoriteTotals[i];
                uHist[u] = (uHist[u] || 0) + 1;
                fHist[f] = (fHist[f] || 0) + 1;
                allVals.add(u); allVals.add(f);
            }
            const sortedVals = [...allVals].sort((a, b) => a - b);
            charts['weird-chart-freq'] = new Chart(document.getElementById('weird-chart-freq'), {
                type: 'bar',
                data: {
                    labels: sortedVals.map(String),
                    datasets: [
                        { label: `${underdogNum} (underdog)`, data: sortedVals.map(v => uHist[v] || 0), backgroundColor: '#ff8a6566', borderColor: '#ff8a65', borderWidth: 1 },
                        { label: `${favoriteNum} (favorite)`, data: sortedVals.map(v => fHist[v] || 0), backgroundColor: '#4fc3f766', borderColor: '#4fc3f7', borderWidth: 1 }
                    ]
                },
                options: {
                    responsive: true,
                    plugins: { title: { display: true, text: `Hit counts per game: ${underdogNum} vs ${favoriteNum}`, color: '#f0c060' } },
                    scales: {
                        y: { beginAtZero: true, title: { display: true, text: 'Games' }, grid: { color: '#1e2e3e' } },
                        x: { title: { display: true, text: 'Times rolled in a game' }, grid: { display: false } }
                    }
                }
            });

            // Difference histogram
            destroyChart('weird-chart-dist');
            const diffKeys = Object.keys(result.diffHistogram).map(Number).sort((a, b) => a - b);
            const diffColors = diffKeys.map(k => k > 0 ? '#ff8a6599' : (k < 0 ? '#4fc3f799' : '#c4883a99'));
            charts['weird-chart-dist'] = new Chart(document.getElementById('weird-chart-dist'), {
                type: 'bar',
                data: {
                    labels: diffKeys.map(String),
                    datasets: [{
                        label: `${underdogNum} - ${favoriteNum} difference`,
                        data: diffKeys.map(k => result.diffHistogram[k]),
                        backgroundColor: diffColors,
                        borderRadius: 2
                    }]
                },
                options: {
                    responsive: true,
                    plugins: {
                        legend: { display: false },
                        title: { display: true, text: `Difference (${underdogNum} hits minus ${favoriteNum} hits)`, color: '#f0c060' }
                    },
                    scales: {
                        y: { beginAtZero: true, title: { display: true, text: 'Games' }, grid: { color: '#1e2e3e' } },
                        x: { title: { display: true, text: `Positive = ${underdogNum} rolled more ("weird")` }, grid: { display: false } }
                    }
                }
            });

            // Insight
            const insightEl = document.getElementById('weird-insight');
            insightEl.innerHTML = `
                <h4>Analysis</h4>
                <p>In <strong>${result.weirdPct}%</strong> of ${iterations.toLocaleString()} simulated ${turns}-turn games,
                <strong>${underdogNum}</strong> (${underdogPips} pip${underdogPips !== 1 ? 's' : ''}) was rolled more often than
                <strong>${favoriteNum}</strong> (${favoritePips} pip${favoritePips !== 1 ? 's' : ''}).</p>
                <p style="margin-top:0.5rem">The average hits per game: ${underdogNum} averaged <strong>${result.underdogAvg}</strong> vs
                ${favoriteNum} at <strong>${result.favoriteAvg}</strong>. While the favorite wins on average, individual games
                frequently deviate from expected values. ${parseFloat(result.weirdPct) > 10
                    ? 'This is surprisingly common — variance in dice outcomes is a major factor in Catan.'
                    : 'This is relatively rare, which makes sense given the large pip difference.'}</p>`;

            document.getElementById('weird-results').style.display = 'block';
            statusEl.textContent = `Simulation complete: ${iterations.toLocaleString()} games of ${turns} turns.`;
            btn.disabled = false;
        }, 50);
    });

})();
