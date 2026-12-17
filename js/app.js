// Punto de entrada: arma app() con los módulos y arranca Alpine.
// Sin build: módulos nativos del navegador. Para agregar un módulo nuevo,
// crear su archivo con `export default { …métodos }` y sumarlo a `partes`.
import Alpine from 'https://cdn.jsdelivr.net/npm/alpinejs@3.14.1/dist/module.esm.js';
import collapse from 'https://cdn.jsdelivr.net/npm/@alpinejs/collapse@3.14.1/dist/module.esm.js';
import nucleo, { estado } from './nucleo.js';
import inicio from './inicio.js';
import sesion from './sesion.js';
import historial from './historial.js';
import rutinas from './rutinas.js';
import ejercicios from './ejercicios.js';
import biblioteca from './biblioteca.js';
import superseries from './superseries.js';
import progreso from './progreso.js';

const partes = [nucleo, inicio, sesion, historial, rutinas, ejercicios, biblioteca, superseries, progreso];

// Une los objetos copiando descriptores (no evalúa nada al combinar)
const combinar = (...objs) => objs.reduce((o, p) => Object.defineProperties(o, Object.getOwnPropertyDescriptors(p)), {});

// Nombres repetidos entre módulos pisarían métodos en silencio: mejor fallar fuerte
const vistos = new Set();
for (const p of [estado(), ...partes]) for (const k of Object.keys(p)) {
  if (vistos.has(k)) throw new Error('Nombre repetido entre módulos: ' + k);
  vistos.add(k);
}

window.app = () => combinar(estado(), ...partes);
Alpine.plugin(collapse);
window.Alpine = Alpine;
Alpine.start();
