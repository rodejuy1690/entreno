// Núcleo: estado de la app, arranque, rutas, datos y utilidades de formato
import { LS_CFG, LS_DRAFT, lsGet, lsSet, isoLocal, today, ROUTES, SLUG, GRUPOS } from './util.js';
import { MUSCULOS } from './biblioteca.js';
import { ICONS, ART } from './arte.js';
import { regVacio } from './registros.js';

// Estado inicial: se crea uno nuevo cada vez que Alpine monta app()
export const estado = () => ({
    ICONS,
    sb: null, user: null, view: 'login', busy: false,
    cfg: lsGet(LS_CFG) || { url: '', key: '' },
    login: { email: '', password: '' },
    toast: { msg: '', type: 'ok' },
    ejercicios: [], rutinas: [], history: [], pendingKnee: null,
    draft: lsGet(LS_DRAFT),
    editRutina: null,
    newEx: { nombre: '', grupo_muscular: '', equipo: 'maquina', carga_rodilla: false, imagen: null, video_url: null },
    swap: { open: false, index: -1, motivo: null, q: '', aplicar: false },
    ficha: { open: false, id: null, nombre: '', imagen: null, video_url: '', edit: false, q: '', explorar: false, musculo: '', limite: 40 },
    MUSCULOS, GRUPOS,
    refDb: { estado: null, items: [] },
    // Progreso: filtro de tiempo y sesiones cargadas (version sube en cada recarga)
    exp: { open: false, que: null, rango: 'mes', desde: '', hasta: '', tipos: 'ambos', busy: false },
    reg: regVacio(), regHoy: [], regBusy: false, regSemana: { lunes: null, filas: [] },
    priv: { abierto: false, lista: [], dias: 30, modo: null, pin: '', pin2: '', error: '', password: '', estado: null },
    prog: { rango: 'mes', desde: '', hasta: '', ejercicio: null, estado: null, sesiones: [], version: 0, todosRecords: false },
    motivos: { plan: 'Plan', ocupada: 'Ocupada', molestia: 'Molestia', otro: 'Otro' },
    modos: [['total', 'Total'], ['por_lado', 'Por lado'], ['por_brazo', 'Por brazo']],
    mode: lsGet('entreno.modo') || 'light',
    now: Date.now(), restStart: null, fechaNueva: today(),
    dialog: { open: false, titulo: '', texto: '', ok: 'Aceptar', cancelar: 'Cancelar' },
    navItems: [
      { id: 'home', label: 'Inicio', icon: ICONS.home, tab: true },
      { id: 'entrenar', label: 'Entrenar', icon: ICONS.entrenar, tab: true },
      { id: 'history', label: 'Historial', icon: ICONS.history, tab: true },
      { id: 'progreso', label: 'Progreso', icon: ICONS.progreso },
      { id: 'registro', label: 'Registro', icon: ICONS.alimentacion },
      { id: 'rutinas', label: 'Rutinas', icon: ICONS.rutinas, tab: true },
      { id: 'ejercicios', label: 'Ejercicios', icon: ICONS.ejercicios, tab: true },
      { id: 'ajustes', label: 'Ajustes', icon: ICONS.ajustes },
    ],
    // Módulos del inicio. Los "pronto" son la segunda etapa de la spec:
    // al implementarlos, se saca el flag y se agrega su vista.
    modules: [
      { id: 'entrenar', titulo: 'Entrenar', art: ART.entrenar, icon: ICONS.entrenar },
      { id: 'history', titulo: 'Historial', art: ART.history, icon: ICONS.history },
      { id: 'rutinas', titulo: 'Rutinas', art: ART.rutinas, icon: ICONS.rutinas },
      { id: 'ejercicios', titulo: 'Ejercicios', art: ART.ejercicios, icon: ICONS.ejercicios },
      { id: 'progreso', titulo: 'Progreso', art: ART.progreso, icon: ICONS.progreso, desc: 'Fuerza, volumen, rodilla y récords' },
      { id: 'medidas', titulo: 'Medidas', art: ART.medidas, icon: ICONS.medidas, pronto: true, desc: 'Peso y cintura' },
      { id: 'registro', titulo: 'Registro diario', art: ART.alimentacion, icon: ICONS.alimentacion, desc: 'Comidas, bebidas y eventos' },
      { id: 'ajustes', titulo: 'Ajustes', art: ART.ajustes, icon: ICONS.ajustes },
    ],
    setMode(m) { this.mode = m; document.documentElement.dataset.mode = m; lsSet('entreno.modo', m); },
});

export default {
    // ---------- Arranque ----------
    async init() {
      document.documentElement.dataset.mode = this.mode;
      if (!this._tick) {
        this._tick = setInterval(() => { this.now = Date.now(); }, 1000);
        window.addEventListener('hashchange', () => this.applyRoute());
      }
      this.cfg.url = (this.cfg.url || '').trim().replace(/\/+(rest|auth)\/v1\/?.*$/, '').replace(/\/+$/, '');
      this.cfg.key = (this.cfg.key || '').trim();
      lsSet(LS_CFG, this.cfg);
      if (!this.cfg.url || !this.cfg.key) { this.view = 'config'; return; }
      try {
        this.sb = supabase.createClient(this.cfg.url, this.cfg.key);
      } catch (e) { this.view = 'config'; this.notify('Configuración inválida', 'error'); return; }
      const { data } = await this.sb.auth.getSession();
      this.user = data.session?.user || null;
      this.sb.auth.onAuthStateChange((_ev, session) => { this.user = session?.user || null; if (!this.user) this.view = 'login'; });
      if (this.user) await this.afterLogin(); else this.view = 'login';
    },
    saveConfig() {
      this.cfg.url = this.cfg.url.trim().replace(/\/+(rest|auth)\/v1\/?.*$/, '').replace(/\/+$/, '');
      this.cfg.key = this.cfg.key.trim();
      lsSet(LS_CFG, this.cfg);
      this.init();
    },
    async doLogin() {
      if (!this.sb) return this.notify('Falta configurar Supabase', 'error');
      this.busy = true;
      const { data, error } = await this.sb.auth.signInWithPassword({ email: this.login.email.trim(), password: this.login.password });
      this.busy = false;
      if (error) return this.notify('No se pudo entrar: ' + error.message, 'error');
      this.user = data.user; this.login.password = '';
      await this.afterLogin();
    },
    async afterLogin() {
      if (!location.hash.startsWith('#/')) history.replaceState(null, '', '#/' + (this.draft ? 'sesion' : 'inicio'));
      this.applyRoute(false);
      await Promise.all([this.loadCatalog(), this.loadHistory()]);
      // Si se entró directo a #/rutinas/<id>, recién ahora están las rutinas para abrirla
      if (/^#\/rutinas\/./.test(location.hash) && !this.editRutina) this.applyRoute(false);
    },
    async logout() { this.privBloquear(); await this.sb.auth.signOut(); this.user = null; this.view = 'login'; },
    // Navegar: agrega una entrada al historial del navegador y muestra la vista
    go(v, sub) {
      const h = '#/' + SLUG[v] + (sub ? '/' + sub : '');
      if (location.hash !== h) history.pushState(null, '', h);
      this.applyRoute();
    },
    // Lee la dirección actual y muestra la vista que corresponde
    applyRoute(load = true) {
      if (!this.user) return;
      this.swap.open = false; this.ficha.open = false; this.exp.open = false;
      if (this.dialog.open) this.answer(false);
      const [slug, sub] = location.hash.replace(/^#\/?/, '').split('/');
      let v = ROUTES[slug] || 'home';
      if (v === 'session' && !this.draft) v = 'home';
      const h = '#/' + SLUG[v] + (v === 'rutinas' && sub ? '/' + sub : '');
      if (location.hash !== h) history.replaceState(null, '', h);
      if (v !== 'registro' && (this.priv.abierto || this.priv.modo)) this.privBloquear();
      this.view = v; this.editRutina = null;
      if (v === 'entrenar') this.fechaNueva = today();
      if (v === 'rutinas' && sub) {
        const r = this.rutinas.find(x => x.id === sub);
        if (sub === 'nueva' || r) this.editRutina = this.rutinaForm(r || null);
      }
      this.scrollTop();
      if (load && (v === 'history' || v === 'home')) this.loadHistory();
      if (v === 'progreso' && this.sb) this.loadProgreso();
      if (v === 'registro' && this.sb) { this.reg = regVacio(this.reg.tipo); this.loadRegistros(); }
    },
    // Diálogo de confirmación propio: devuelve una promesa con true/false
    ask(opts) {
      return new Promise(resolve => {
        this._resolve = resolve;
        this.dialog = { open: true, titulo: '', texto: '', ok: 'Aceptar', cancelar: 'Cancelar', ...opts };
      });
    },
    // Clic fuera del diálogo: se ignora (hay que elegir un botón) y se avisa con un sacudón
    nudge() { this.dialog.nudge = false; requestAnimationFrame(() => { this.dialog.nudge = true; setTimeout(() => { this.dialog.nudge = false; }, 350); }); },
    answer(v) { this.dialog.open = false; const r = this._resolve; this._resolve = null; if (r) r(v); },
    scrollTop() { window.scrollTo({ top: 0 }); },

    // ---------- Datos ----------
    async loadCatalog() {
      const [ex, ru] = await Promise.all([
        this.sb.from('ejercicios').select('*').order('nombre'),
        this.sb.from('rutinas').select('*, rutina_ejercicios(*)').order('orden'),
      ]);
      if (ex.error || ru.error) return this.notify('Error cargando datos: ' + (ex.error || ru.error).message, 'error');
      this.ejercicios = ex.data; this.rutinas = ru.data;
    },
    async loadHistory() {
      const { data, error } = await this.sb.from('sesiones')
        .select('id, fecha, rutina_id, notas, rodilla_durante, rodilla_dia_siguiente, created_at, rutinas(nombre), sesion_ejercicios(id, orden, superserie, motivo_cambio, ejercicio:ejercicios!sesion_ejercicios_ejercicio_id_fkey(nombre), series(numero, reps, peso_kg, modo_peso))')
        .order('fecha', { ascending: false }).order('created_at', { ascending: false }).limit(60);
      if (error) return this.notify('Error cargando historial: ' + error.message, 'error');
      this.history = data;
      this.pendingKnee = data.find(s => s.rodilla_dia_siguiente === null && s.fecha < today() && s.fecha >= this.daysAgo(3)) || null;
    },
    daysAgo(n) { const d = new Date(); d.setDate(d.getDate() - n); return isoLocal(d); },
    async saveNextDayKnee(v) {
      const { error } = await this.sb.from('sesiones').update({ rodilla_dia_siguiente: v }).eq('id', this.pendingKnee.id);
      if (error) return this.notify(error.message, 'error');
      this.notify('Guardado'); this.loadHistory();
    },

    // ---------- Utilidades ----------
    sortByOrden(a) { return [...(a || [])].sort((x, y) => x.orden - y.orden); },
    unit(m) { return { total: 'kg', por_lado: 'kg/lado', por_brazo: 'kg/brazo' }[m] || 'kg'; },
    seriesText(series) {
      const s = [...(series || [])].sort((a, b) => a.numero - b.numero);
      if (!s.length) return '';
      return s.map(x => `${x.reps}×${Number(x.peso_kg)}`).join('  ') + '  ' + this.unit(s[0].modo_peso);
    },
    fmtDate(d) { if (!d) return ''; const [y, m, dd] = d.split('-'); return `${dd}/${m}/${y.slice(2)}`; },
    fmtDur(ms) {
      const t = Math.max(0, Math.floor(ms / 1000)), h = Math.floor(t / 3600), m = Math.floor(t % 3600 / 60), s = t % 60;
      const p = (n) => String(n).padStart(2, '0');
      return h ? `${h}:${p(m)}:${p(s)}` : `${m}:${p(s)}`;
    },
    seriesTxt(n) { return n === 1 ? '1 serie hecha' : n + ' series hechas'; },
    kneeColor(n) { return n <= 2 ? 'k-ok' : n <= 4 ? 'k-warn' : 'k-bad'; },
    notify(msg, type = 'ok') { this.toast = { msg, type }; clearTimeout(this._t); this._t = setTimeout(() => this.toast.msg = '', 3500); },
};
