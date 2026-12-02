const fs = require('fs');
const path = require('path');
const yaml = require('js-yaml');

const spec = yaml.load(fs.readFileSync(path.join(__dirname, '..', 'openapi.yaml'), 'utf8'));
const specJson = JSON.stringify(spec);

const html = [
    '<!DOCTYPE html>',
    '<html lang="en">',
    '<head>',
    '  <meta charset="UTF-8">',
    '  <title>Setu4Livelihood IVR API</title>',
    '  <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/swagger-ui-dist@5/swagger-ui.css">',
    '  <style>body { margin: 0; background: #fafafa; }</style>',
    '</head>',
    '<body>',
    '  <div id="swagger-ui"></div>',
    '  <script src="https://cdn.jsdelivr.net/npm/swagger-ui-dist@5/swagger-ui-bundle.js"></script>',
    '  <script>',
    '    window.onload = function () {',
    '      window.ui = SwaggerUIBundle({',
    '        spec: ' + specJson + ',',
    "        dom_id: '#swagger-ui',",
    '        presets: [SwaggerUIBundle.presets.apis],',
    "        layout: 'BaseLayout'",
    '      });',
    '    };',
    '  </script>',
    '</body>',
    '</html>',
    '',
].join('\n');

const outPath = path.join(__dirname, '..', 'api-docs.html');
fs.writeFileSync(outPath, html);
console.log('Updated', outPath, '-', fs.statSync(outPath).size, 'bytes');
