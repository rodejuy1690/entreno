// Correr ANTES de cada publicación:  node versionar.js
//
// GitHub Pages deja que el navegador guarde cada archivo hasta 10 minutos. Sin esto,
// el celular puede mezclar HTML nuevo con JS viejo. El script pone un número de versión
// nuevo (?v=…) en el CSS, en la entrada JS y, con un import map (nativo del navegador,
// sin build), en TODOS los módulos de js/. Así cada versión se baja completa.
const fs = require('fs');
const path = require('path');

const RAIZ = __dirname;
const INDEX = path.join(RAIZ, 'index.html');
const v = new Date().toISOString().replace(/\D/g, '').slice(0, 12); // AAAAMMDDhhmm (UTC)

const modulos = fs.readdirSync(path.join(RAIZ, 'js')).filter((f) => f.endsWith('.js')).sort();
const mapa = { imports: Object.fromEntries(modulos.map((f) => [`./js/${f}`, `./js/${f}?v=${v}`])) };
const bloque = [
  '<!-- versiones:inicio (lo escribe versionar.js, no editar a mano) -->',
  `  <link rel="stylesheet" href="css/estilos.css?v=${v}">`,
  '  <script type="importmap">',
  JSON.stringify(mapa, null, 2).replace(/^/gm, '  '),
  '  </script>',
  '  <!-- versiones:fin -->',
].join('\n');

let html = fs.readFileSync(INDEX, 'utf8');
const eol = html.includes('\r\n') ? '\r\n' : '\n';
html = html.replace(/\r\n/g, '\n');

const marcado = /<!-- versiones:inicio[\s\S]*?<!-- versiones:fin -->/;
if (marcado.test(html)) html = html.replace(marcado, bloque);
else if (/<link rel="stylesheet" href="css\/estilos\.css[^"]*">/.test(html)) html = html.replace(/<link rel="stylesheet" href="css\/estilos\.css[^"]*">/, bloque);
else throw new Error('No encontré dónde poner las versiones en index.html');

const entrada = /<script type="module" src="js\/app\.js[^"]*"><\/script>/;
if (!entrada.test(html)) throw new Error('No encontré <script type="module" src="js/app.js">');
html = html.replace(entrada, `<script type="module" src="js/app.js?v=${v}"></script>`);

fs.writeFileSync(INDEX, html.replace(/\n/g, eol));
console.log(`Versión ${v}: css, app.js y ${modulos.length} módulos.`);
