function simulate() {
  const rolls = 5;
  const basket = [1, 1, 1, 0, 0];
  const production = [
    [5, 9],    // wood
    [4, 6],    // wheat
    [3, 11],   // brick
    [8],       // ore
    [10]       // sheep
  ];
  const resources = production.length;
  const iteration = 1000;

  const histograms = Array.from({ length: resources }, () => Array(rolls * 10).fill(0));
  let basketCount = 0;
  for (let k = 0; k < iteration; k++) {
    const numObtained = Array(resources).fill(0);
    for (let i = 0; i < rolls; i++) {
      const dieSum = Math.floor(Math.random() * 6) + Math.floor(Math.random() * 6) + 2;
      for (let j = 0; j < resources; j++) {
        if (production[j].includes(dieSum)) {
          numObtained[j] += 1;
        }
      }
    }
    for (let j = 0; j < resources; j++) {
      histograms[j][numObtained[j]] += 1;
    }
    let ok = true;
    for (let j = 0; j < resources; j++) {
      if (numObtained[j] < basket[j]) {
        ok = false;
        break;
      }
    }
    if (ok) basketCount += 1;
  }
  return {
    histograms,
    probability: basketCount / iteration,
  };
}

if (require.main === module) {
  console.log(simulate());
}

module.exports = { simulate };
