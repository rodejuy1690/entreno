// Registro diario: comidas, bebidas y eventos (tabla flexible `registros`).
// Registrar es rápido y sin PIN. Los eventos son privados: se guardan con
// privado = true y recién se descargan después de poner el PIN; al salir de la
// vista o de la app se bloquean y se borran de memoria.
import { lsGet, lsSet, today, isoLocal, mondayOf } from './util.js';

const LS_PIN = 'entreno.pin';
const INTENTOS = 5;

export const TIPOS_REG = [
  { id: 'comida', label: 'Comida' },
  { id: 'bebida', label: 'Bebida' },
  { id: 'novedad', label: 'Evento' },
];
export const CATEGORIAS = {
  comida: [['desayuno', 'Desayuno'], ['almuerzo', 'Almuerzo'], ['merienda', 'Merienda'], ['cena', 'Cena'], ['colacion', 'Colación']],
  bebida: [['agua', 'Agua'], ['cafe', 'Café'], ['mate', 'Mate'], ['gaseosa', 'Gaseosa'], ['jugo', 'Jugo'], ['alcohol', 'Alcohol'], ['otra', 'Otra']],
  novedad: [['reflujo', 'Reflujo'], ['bano', 'Baño'], ['dolor', 'Dolor'], ['rodilla', 'Rodilla'], ['otro', 'Otro']],
};
const etiqueta = (tipo, cat) => (CATEGORIAS[tipo] || []).find(([k]) => k === cat)?.[1] || cat || '';
const sumarDias = (iso, n) => { const d = new Date(iso + 'T12:00'); d.setDate(d.getDate() + n); return isoLocal(d); };
const DIAS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
const ahora = () => { const d = new Date(); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };

// Huella del PIN (SHA-256 con sal). Es un bloqueo de pantalla de este dispositivo,
// no cifra los datos: lo que los protege en la base es el login + RLS.
const huella = async (pin, sal) => {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(sal + ':' + pin));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
};

export const regVacio = (tipo = 'comida') => ({
  tipo, categoria: '', descripcion: '', cantidad: null, unidad: tipo === 'bebida' ? 'ml' : '', valor: null,
  fecha: today(), hora: '', otraFecha: false,
});

export default {
  // ---------- Registro ----------
  regTipos() { return TIPOS_REG; },
  // Los eventos no muestran opciones: solo intensidad y texto
  regCategorias() { return this.reg.tipo === 'novedad' ? [] : CATEGORIAS[this.reg.tipo] || []; },
  regEtiqueta(r) { return etiqueta(r.tipo, r.categoria) || { comida: 'Comida', bebida: 'Bebida', novedad: 'Evento' }[r.tipo] || ''; },
  // Cambiar de pestaña conserva el día y la hora elegidos
  regSetTipo(t) { const { fecha, hora, otraFecha } = this.reg; this.reg = { ...regVacio(t), fecha, hora, otraFecha }; },
  regSetCategoria(k) {
    this.reg.categoria = this.reg.categoria === k ? '' : k;
    if (this.reg.tipo === 'bebida' && this.reg.categoria === 'mate') this.reg.unidad = 'mates';
    else if (this.reg.tipo === 'bebida' && this.reg.unidad === 'mates') this.reg.unidad = 'ml';
  },
  regHora(r) { return r.hora ? r.hora.slice(0, 5) : ''; },
  async loadRegistros() {
    const { data, error } = await this.sb.from('registros')
      .select('id, fecha, hora, tipo, categoria, descripcion, cantidad, unidad, valor')
      .eq('fecha', today()).eq('privado', false)
      .order('hora', { ascending: true, nullsFirst: true }).order('created_at', { ascending: true });
    if (error) return this.notify('No se pudo cargar el registro: ' + error.message, 'error');
    this.regHoy = data || [];
    this.loadSemana();
  },

  // ---------- Semana (tabla de comidas y bebidas, sin privados) ----------
  async loadSemana(lunes = this.regSemana.lunes || mondayOf(today())) {
    const { data, error } = await this.sb.from('registros')
      .select('fecha, hora, tipo, categoria, descripcion, cantidad, unidad')
      .eq('privado', false).in('tipo', ['comida', 'bebida'])
      .gte('fecha', lunes).lte('fecha', sumarDias(lunes, 6))
      .order('fecha').order('hora', { ascending: true, nullsFirst: true });
    if (error) return this.notify('No se pudo cargar la semana: ' + error.message, 'error');
    this.regSemana = { lunes, filas: data || [] };
  },
  semanaMover(n) {
    const lunes = sumarDias(this.regSemana.lunes, 7 * n);
    if (lunes > mondayOf(today())) return;
    this.loadSemana(lunes);
  },
  semanaEsActual() { return this.regSemana.lunes === mondayOf(today()); },
  semanaTitulo() {
    const l = this.regSemana.lunes; if (!l) return '';
    return this.semanaEsActual() ? 'Esta semana' : `${this.fmtDate(l)} al ${this.fmtDate(sumarDias(l, 6))}`;
  },
  // Columnas: las categorías del tipo, y "Otro" solo si hay algo sin categoría o con una desconocida
  semanaColumnas() {
    const t = this.reg.tipo, base = CATEGORIAS[t] || [];
    const extra = this.regSemana.filas.some((r) => r.tipo === t && !base.some(([k]) => k === r.categoria));
    const cols = t === 'bebida' ? base.filter(([k]) => k !== 'otra') : base;
    return [...cols, ...(extra || t === 'bebida' ? [['_otro', 'Otro']] : [])];
  },
  semanaDias() {
    const l = this.regSemana.lunes, hoy = today();
    if (!l) return [];
    return DIAS.map((nombre, i) => { const f = sumarDias(l, i); return { f, nombre, num: +f.slice(8), hoy: f === hoy, futuro: f > hoy }; });
  },
  // Celda: comida = lo que comiste; bebida = totales por unidad (o cantidad de veces)
  semanaCelda(fecha, col) {
    const t = this.reg.tipo, base = (CATEGORIAS[t] || []).map(([k]) => k);
    const rs = this.regSemana.filas.filter((r) => r.fecha === fecha && r.tipo === t &&
      (col === '_otro' ? !base.includes(r.categoria) || r.categoria === 'otra' : r.categoria === col));
    if (!rs.length) return '';
    if (t === 'comida') return rs.map((r) => r.descripcion || '✓').join(' · ');
    const tot = {}; let sinCant = 0;
    rs.forEach((r) => { if (r.cantidad) tot[r.unidad || ''] = (tot[r.unidad || ''] || 0) + Number(r.cantidad); else sinCant++; });
    const partes = Object.entries(tot).map(([u, n]) => (u === 'ml' && n >= 1000 ? (n / 1000).toLocaleString('es-AR') + ' l' : n.toLocaleString('es-AR') + (u ? ' ' + u : '')));
    if (sinCant) partes.push('×' + sinCant);
    return partes.join(' · ');
  },
  semanaVacia() { return !this.regSemana.filas.some((r) => r.tipo === this.reg.tipo); },
  regAguaHoy() {
    return this.regHoy.filter((r) => r.tipo === 'bebida' && r.categoria === 'agua' && r.unidad === 'ml')
      .reduce((n, r) => n + (Number(r.cantidad) || 0), 0);
  },
  async regGuardar() {
    const r = this.reg;
    if (r.tipo === 'comida' && !r.categoria && !r.descripcion.trim()) return this.notify('Elegí el momento o escribí qué comiste', 'error');
    if (r.tipo === 'bebida' && !r.categoria) return this.notify('Elegí qué tomaste', 'error');
    if (r.tipo === 'novedad' && r.valor == null && !r.descripcion.trim()) return this.notify('Poné la intensidad o qué pasó', 'error');
    // Sin tocar la fecha vale la de HOY al guardar (la app pudo quedar abierta desde ayer)
    if (!r.otraFecha || !r.fecha || r.fecha > today()) r.fecha = today();
    // Hora posterior a la actual con fecha de hoy: es de anoche (ej.: 23:50 cargado a las 00:10)
    let ayer = false;
    if (r.fecha === today() && r.hora && r.hora > ahora()) { r.fecha = this.daysAgo(1); ayer = true; }
    const privado = r.tipo === 'novedad';
    this.regBusy = true;
    const { error } = await this.sb.from('registros').insert({
      fecha: r.fecha, hora: r.hora || (r.fecha === today() ? ahora() : null), tipo: r.tipo,
      categoria: r.categoria || null, descripcion: r.descripcion.trim() || null,
      cantidad: r.cantidad === '' || r.cantidad == null ? null : Number(r.cantidad), unidad: r.cantidad ? r.unidad || null : null,
      valor: r.valor, privado,
    });
    this.regBusy = false;
    if (error) return this.notify('No se pudo guardar: ' + error.message, 'error');
    this.notify(ayer ? `Guardado para ayer a las ${r.hora}` : 'Guardado');
    this.reg = regVacio(r.tipo);
    if (privado) { if (this.priv.abierto) this.privCargar(); } else this.loadRegistros();
  },
  async regBorrar(r, privado = false) {
    if (!await this.ask({ titulo: '¿Borrar este registro?', texto: `${this.regEtiqueta(r)}${r.descripcion ? ' · ' + r.descripcion : ''}. No se puede deshacer.`, ok: 'Borrar' })) return;
    const { error } = await this.sb.from('registros').delete().eq('id', r.id);
    if (error) return this.notify(error.message, 'error');
    privado ? this.privCargar() : this.loadRegistros();
  },

  // ---------- Eventos privados (PIN) ----------
  privTienePin() { return !!lsGet(LS_PIN)?.hash; },
  privEmpezar() {
    this.priv = { ...this.priv, pin: '', pin2: '', error: '', password: '', modo: this.privTienePin() ? 'pedir' : 'crear' };
  },
  async privPin() {
    const p = this.priv, pin = String(p.pin || '').trim();
    if (!/^\d{4,8}$/.test(pin)) { p.error = 'El PIN tiene que ser de 4 a 8 números'; return; }
    if (p.modo === 'crear') {
      if (!p.pin2) { p.pin2 = pin; p.pin = ''; p.error = ''; return; } // primer paso: repetirlo
      if (pin !== p.pin2) { p.pin = ''; p.pin2 = ''; p.error = 'No coinciden. Probá de nuevo.'; return; }
      const sal = crypto.getRandomValues(new Uint32Array(2)).join('-');
      lsSet(LS_PIN, { sal, hash: await huella(pin, sal), fallos: 0 });
      return this.privAbrir();
    }
    const g = lsGet(LS_PIN);
    if (g.hash === await huella(pin, g.sal)) { lsSet(LS_PIN, { ...g, fallos: 0 }); return this.privAbrir(); }
    g.fallos = (g.fallos || 0) + 1; lsSet(LS_PIN, g); p.pin = '';
    if (g.fallos >= INTENTOS) { p.modo = 'olvido'; p.error = 'Demasiados intentos. Confirmá con la contraseña de tu cuenta.'; }
    else p.error = `PIN incorrecto (${INTENTOS - g.fallos} intento${INTENTOS - g.fallos === 1 ? '' : 's'} más)`;
  },
  // Olvido o bloqueo: la contraseña de la cuenta permite crear un PIN nuevo
  async privConfirmarPassword() {
    const p = this.priv;
    if (!p.password) { p.error = 'Escribí la contraseña'; return; }
    const { error } = await this.sb.auth.signInWithPassword({ email: this.user.email, password: p.password });
    p.password = '';
    if (error) { p.error = 'Contraseña incorrecta'; return; }
    lsSet(LS_PIN, null);
    this.priv = { ...p, modo: 'crear', pin: '', pin2: '', error: '' };
  },
  privAbrir() {
    this.priv = { ...this.priv, abierto: true, modo: null, pin: '', pin2: '', error: '' };
    // Si la app pasa a segundo plano, se bloquea sola
    this._privOculto ||= () => { if (document.hidden) this.privBloquear(); };
    document.addEventListener('visibilitychange', this._privOculto);
    this.privCargar();
  },
  async privCargar() {
    this.priv.estado = 'cargando';
    const { data, error } = await this.sb.from('registros')
      .select('id, fecha, hora, tipo, categoria, descripcion, valor')
      .eq('privado', true).gte('fecha', this.daysAgo(this.priv.dias))
      .order('fecha', { ascending: false }).order('hora', { ascending: false, nullsFirst: false });
    if (!this.priv.abierto) return; // se bloqueó mientras cargaba
    if (error) { this.priv.estado = 'error'; return this.notify(error.message, 'error'); }
    this.priv.lista = data || []; this.priv.estado = 'ok';
  },
  privPorDia() {
    const g = [];
    this.priv.lista.forEach((r) => { let d = g.find((x) => x.fecha === r.fecha); if (!d) g.push(d = { fecha: r.fecha, items: [] }); d.items.push(r); });
    return g;
  },
  privBloquear() {
    if (this._privOculto) document.removeEventListener('visibilitychange', this._privOculto);
    this.priv = { ...this.priv, abierto: false, lista: [], modo: null, pin: '', pin2: '', error: '', password: '', estado: null };
  },
};
