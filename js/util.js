// Utilidades sin estado: localStorage, fechas, ids y rutas

export const LS_CFG = 'entreno.cfg';
export const LS_DRAFT = 'entreno.draft';
export const lsGet = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
export const lsSet = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch {} };
export const uid = () => Math.random().toString(36).slice(2, 10);
export const isoLocal = (d) => { const x = new Date(d); x.setMinutes(x.getMinutes() - x.getTimezoneOffset()); return x.toISOString().slice(0, 10); };
export const today = () => isoLocal(new Date());
// Rutas: cada vista tiene su dirección (#/historial…), así funcionan
// el botón Atrás, recargar la página y los accesos directos.
export const ROUTES = { inicio: 'home', entrenar: 'entrenar', sesion: 'session', historial: 'history', rutinas: 'rutinas', ejercicios: 'ejercicios', progreso: 'progreso', registro: 'registro', ajustes: 'ajustes' };
// Grupos musculares: lista fija (texto libre generaba duplicados como isquios/isquiotibiales/piernas)
export const GRUPOS = ['pecho', 'espalda', 'hombros', 'bíceps', 'tríceps', 'antebrazos', 'abdomen',
  'cuádriceps', 'isquios', 'glúteos', 'gemelos', 'aductores', 'abductores', 'otros'];
export const SLUG = Object.fromEntries(Object.entries(ROUTES).map(([k, v]) => [v, k]));
export const mondayOf = (d) => { const x = new Date(d); x.setDate(x.getDate() - (x.getDay() + 6) % 7); return isoLocal(x); };
