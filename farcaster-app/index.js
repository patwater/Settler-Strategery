const http = require('http');
const { simulate } = require('./simulation');

const PORT = process.env.PORT || 3000;

function svgImage(text) {
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='400' height='400'>\n    <style>text{font-size:24px;}</style>\n    <text x='20' y='40'>${text}</text>\n  </svg>`;
  return `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`;
}

function baseFrame(imageData, buttonLabel, postUrl) {
  return `<!DOCTYPE html><html><head>
  <meta property='fc:frame' content='vNext'/>
  <meta property='og:image' content='${imageData}'/>
  <meta property='fc:button:1' content='${buttonLabel}'/>
  <meta property='fc:post_url' content='${postUrl}'/>
</head><body></body></html>`;
}

const server = http.createServer((req, res) => {
  if (req.method === 'POST' && req.url === '/run') {
    const result = simulate();
    const image = svgImage(`Basket chance: ${(result.probability * 100).toFixed(1)}%`);
    const html = baseFrame(image, 'Run Again', '/run');
    res.writeHead(200, { 'Content-Type': 'text/html' });
    res.end(html);
  } else {
    const image = svgImage('Run Catan Simulation');
    const html = baseFrame(image, 'Run Simulation', '/run');
    res.writeHead(200, { 'Content-Type': 'text/html' });
    res.end(html);
  }
});

if (require.main === module) {
  server.listen(PORT, () => {
    console.log(`Farcaster mini app listening on port ${PORT}`);
  });
}

module.exports = server;
