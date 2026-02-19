/**
 * Catanalytics Simulation Engine
 * Pure JavaScript Monte Carlo simulation for Settlers of Catan analytics.
 */

const CatanEngine = (() => {
    // Dice probability: number of ways to roll each sum with 2d6
    const DICE_COMBOS = {
        2: 1, 3: 2, 4: 3, 5: 4, 6: 5, 7: 6,
        8: 5, 9: 4, 10: 3, 11: 2, 12: 1
    };
    const TOTAL_COMBOS = 36;

    /**
     * Get the probability of rolling a specific number with 2d6.
     */
    function prob(n) {
        return (DICE_COMBOS[n] || 0) / TOTAL_COMBOS;
    }

    /**
     * Get the number of "dots" (combinations) for a dice number.
     */
    function dots(n) {
        return DICE_COMBOS[n] || 0;
    }

    /**
     * Roll two dice and return the sum.
     */
    function rollDice() {
        return Math.floor(Math.random() * 6) + 1 + Math.floor(Math.random() * 6) + 1;
    }

    /**
     * Parse a comma-separated string of numbers into an array of integers.
     * Filters out invalid entries.
     */
    function parseNumbers(str) {
        if (!str || str.trim() === '') return [];
        return str.split(',')
            .map(s => parseInt(s.trim(), 10))
            .filter(n => !isNaN(n) && n >= 2 && n <= 12);
    }

    /**
     * Run a Monte Carlo simulation for resource accumulation.
     *
     * @param {Object} production - Map of resource name to array of dice numbers
     *   e.g. { wood: [6, 9], wheat: [5, 10], brick: [8], ore: [4, 11], sheep: [3] }
     * @param {number} turns - Number of turns per game
     * @param {number} iterations - Number of games to simulate
     * @returns {Object} results per resource: { resource: { mean, std, min, max, histogram[] } }
     */
    function simulateResources(production, turns, iterations) {
        const resources = Object.keys(production);
        const results = {};

        for (const res of resources) {
            results[res] = {
                totals: new Float32Array(iterations),
                mean: 0, std: 0, min: Infinity, max: -Infinity,
                histogram: {}
            };
        }

        for (let i = 0; i < iterations; i++) {
            // Reset counts for this game
            const counts = {};
            for (const res of resources) counts[res] = 0;

            for (let t = 0; t < turns; t++) {
                const roll = rollDice();
                for (const res of resources) {
                    const hexes = production[res];
                    for (let h = 0; h < hexes.length; h++) {
                        if (hexes[h] === roll) counts[res]++;
                    }
                }
            }

            for (const res of resources) {
                const val = counts[res];
                results[res].totals[i] = val;
                if (val < results[res].min) results[res].min = val;
                if (val > results[res].max) results[res].max = val;
            }
        }

        // Compute stats and histograms
        for (const res of resources) {
            const arr = results[res].totals;
            let sum = 0;
            for (let i = 0; i < arr.length; i++) sum += arr[i];
            results[res].mean = sum / iterations;

            let sqSum = 0;
            for (let i = 0; i < arr.length; i++) {
                sqSum += (arr[i] - results[res].mean) ** 2;
            }
            results[res].std = Math.sqrt(sqSum / iterations);

            // Build histogram
            const hist = {};
            for (let i = 0; i < arr.length; i++) {
                const v = arr[i];
                hist[v] = (hist[v] || 0) + 1;
            }
            results[res].histogram = hist;
        }

        return results;
    }

    /**
     * Compare two number strategies head-to-head.
     *
     * @param {number[]} numbersA - Dice numbers for strategy A
     * @param {number[]} numbersB - Dice numbers for strategy B
     * @param {number} turns
     * @param {number} iterations
     * @returns {Object} { a: {mean, std, histogram, totals}, b: {...}, aWins, bWins, ties }
     */
    function compareNumbers(numbersA, numbersB, turns, iterations) {
        const aData = { totals: new Float32Array(iterations), mean: 0, std: 0, histogram: {} };
        const bData = { totals: new Float32Array(iterations), mean: 0, std: 0, histogram: {} };
        let aWins = 0, bWins = 0, ties = 0;

        for (let i = 0; i < iterations; i++) {
            let aCount = 0, bCount = 0;
            for (let t = 0; t < turns; t++) {
                const roll = rollDice();
                for (const n of numbersA) { if (n === roll) aCount++; }
                for (const n of numbersB) { if (n === roll) bCount++; }
            }
            aData.totals[i] = aCount;
            bData.totals[i] = bCount;
            if (aCount > bCount) aWins++;
            else if (bCount > aCount) bWins++;
            else ties++;
        }

        // Stats
        for (const data of [aData, bData]) {
            let sum = 0;
            for (let i = 0; i < data.totals.length; i++) sum += data.totals[i];
            data.mean = sum / iterations;
            let sqSum = 0;
            for (let i = 0; i < data.totals.length; i++) sqSum += (data.totals[i] - data.mean) ** 2;
            data.std = Math.sqrt(sqSum / iterations);
            const hist = {};
            for (let i = 0; i < data.totals.length; i++) {
                const v = data.totals[i];
                hist[v] = (hist[v] || 0) + 1;
            }
            data.histogram = hist;
        }

        return { a: aData, b: bData, aWins, bWins, ties };
    }

    /**
     * Simulate cumulative resource basket achievement over turns.
     *
     * @param {Object} production - Map of resource name to array of dice numbers
     * @param {Object} target - Map of resource name to required count (e.g. { wheat: 2, ore: 3 })
     * @param {number} maxTurns
     * @param {number} iterations
     * @returns {number[]} Array of length maxTurns, probability of having achieved target by each turn
     */
    function simulateBasket(production, target, maxTurns, iterations) {
        const resources = Object.keys(production);
        const cumulative = new Array(maxTurns).fill(0);

        for (let i = 0; i < iterations; i++) {
            const counts = {};
            for (const res of resources) counts[res] = 0;
            let achieved = false;

            for (let t = 0; t < maxTurns; t++) {
                const roll = rollDice();
                for (const res of resources) {
                    const hexes = production[res];
                    for (let h = 0; h < hexes.length; h++) {
                        if (hexes[h] === roll) counts[res]++;
                    }
                }

                if (!achieved) {
                    let met = true;
                    for (const res of resources) {
                        if ((target[res] || 0) > counts[res]) { met = false; break; }
                    }
                    if (met) achieved = true;
                }

                if (achieved) cumulative[t]++;
            }
        }

        return cumulative.map(c => c / iterations);
    }

    /**
     * Simulate "weird" games where an underdog number beats a favorite.
     *
     * @param {number} underdogNum - The less probable number
     * @param {number} favoriteNum - The more probable number
     * @param {number} turns
     * @param {number} iterations
     * @returns {Object} { weirdCount, weirdPct, underdogAvg, favoriteAvg, diffHistogram }
     */
    function simulateWeirdGames(underdogNum, favoriteNum, turns, iterations) {
        let weirdCount = 0;
        const underdogTotals = new Float32Array(iterations);
        const favoriteTotals = new Float32Array(iterations);
        const diffHist = {};

        for (let i = 0; i < iterations; i++) {
            let uCount = 0, fCount = 0;
            for (let t = 0; t < turns; t++) {
                const roll = rollDice();
                if (roll === underdogNum) uCount++;
                if (roll === favoriteNum) fCount++;
            }
            underdogTotals[i] = uCount;
            favoriteTotals[i] = fCount;
            if (uCount > fCount) weirdCount++;

            const diff = uCount - fCount;
            diffHist[diff] = (diffHist[diff] || 0) + 1;
        }

        let uSum = 0, fSum = 0;
        for (let i = 0; i < iterations; i++) { uSum += underdogTotals[i]; fSum += favoriteTotals[i]; }

        return {
            weirdCount,
            weirdPct: (weirdCount / iterations * 100).toFixed(2),
            underdogAvg: (uSum / iterations).toFixed(2),
            favoriteAvg: (fSum / iterations).toFixed(2),
            underdogTotals,
            favoriteTotals,
            diffHistogram: diffHist
        };
    }

    /**
     * Calculate the total "pip" (dot) score for an array of hex numbers.
     */
    function pipScore(numbers) {
        let score = 0;
        for (const n of numbers) score += dots(n);
        return score;
    }

    /**
     * Analyze a settlement placement spot.
     *
     * @param {Array} hexes - Array of { resource: string, number: number }
     * @returns {Object} { totalPips, resourceBreakdown, diversityScore, hexes }
     */
    function analyzePlacement(hexes) {
        let totalPips = 0;
        const resourcePips = {};
        const uniqueResources = new Set();
        const uniqueNumbers = new Set();

        for (const hex of hexes) {
            if (hex.resource === 'desert') continue;
            const d = dots(hex.number);
            totalPips += d;
            uniqueResources.add(hex.resource);
            uniqueNumbers.add(hex.number);
            resourcePips[hex.resource] = (resourcePips[hex.resource] || 0) + d;
        }

        // Diversity: 0-1 score based on unique resources (max 5) and unique numbers (max 3)
        const resDiversity = uniqueResources.size / 5;
        const numDiversity = uniqueNumbers.size / 3;
        const diversityScore = (resDiversity * 0.6 + numDiversity * 0.4);

        return {
            totalPips,
            resourcePips,
            uniqueResources: uniqueResources.size,
            uniqueNumbers: uniqueNumbers.size,
            diversityScore,
            hexes
        };
    }

    return {
        prob,
        dots,
        rollDice,
        parseNumbers,
        simulateResources,
        compareNumbers,
        simulateBasket,
        simulateWeirdGames,
        pipScore,
        analyzePlacement,
        DICE_COMBOS,
        TOTAL_COMBOS
    };
})();
