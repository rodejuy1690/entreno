// Exportar a CSV (formato "largo": una fila por evento), armado en el navegador.
// - series:    una fila por serie de entrenamiento (series.csv)
// - registros: comidas y bebidas, nunca lo privado (registros.csv)
// - eventos:   registros privados; solo con el PIN desbloqueado (eventos.csv)
import { today } from './util.js';

const RANGOS_EXP = [
  { k: 'mes', label: 'Último mes', dias: 30 },
  { k: 'tres', label: '3 meses', dias: 91 },
  { k: 'todo', label: 'Todo' },
  { k: 'rango', label: 'Rango' },
];
const POR_PAGINA = 1000; // tope de filas por consulta en Supabase

// Celda CSV: comillas si hace falta; números con punto decimal
const celda = (v) => {
  if (v === null || v === undefined) return '';
  const s = String(v);
  return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
};
const csv = (cols, filas) => [cols.join(','), ...filas.map((f) => cols.map((c) => celda(f[c])).join(','))].join('\r\n');

// Descarga un archivo de texto (BOM para que Excel lea bien los acentos)
const descargar = (nombre, texto) => {
  const url = URL.createObjectURL(new Blob(['\ufeff' + texto], { type: 'text/csv;charset=utf-8' }));
  const a = Object.assign(document.createElement('a'), { href: url, download: nombre });
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};

const COLS_SERIES = ['fecha', 'sesion_id', 'rutina', 'orden', 'ejercicio', 'grupo_muscular', 'equipo', 'carga_rodilla', 'superserie',
  'reemplaza', 'motivo_cambio', 'serie', 'reps', 'peso_kg', 'modo_peso', 'peso_total_kg', 'rir',
  'rodilla_durante', 'rodilla_dia_siguiente', 'nota', 'nota_sesion'];
const COLS_REG = ['fecha', 'hora', 'tipo', 'categoria', 'descripcion', 'cantidad', 'unidad', 'valor', 'nota'];

export default {
  // ---------- Exportar ----------
  expRangos() { return RANGOS_EXP; },
  // que: 'series' | 'registros' | 'eventos'
  openExport(que) {
    if (que === 'eventos' && !this.priv.abierto) return;
    this.exp = { open: true, que, rango: 'mes', desde: this.daysAgo(30), hasta: today(), tipos: 'ambos', busy: false };
  },
  expTitulo() { return { series: 'Exportar entrenamientos', registros: 'Exportar comidas y bebidas', eventos: 'Exportar' }[this.exp.que] || ''; },
  expSetRango(k) {
    const r = RANGOS_EXP.find((x) => x.k === k);
    this.exp.rango = k;
    if (r?.dias) { this.exp.desde = this.daysAgo(r.dias); this.exp.hasta = today(); }
  },
  expPeriodo() {
    let { rango, desde, hasta } = this.exp;
    if (rango === 'todo') return { desde: '1900-01-01', hasta: today(), texto: 'todo' };
    if (!hasta || hasta > today()) hasta = today();
    if (!desde) desde = hasta;
    if (desde > hasta) [desde, hasta] = [hasta, desde];
    return { desde, hasta, texto: desde + '_' + hasta };
  },
  // Trae todas las filas del período, de a 1000
  async expTraer(armar) {
    const out = [];
    for (let i = 0; ; i += POR_PAGINA) {
      const { data, error } = await armar().range(i, i + POR_PAGINA - 1);
      if (error) throw error;
      out.push(...data);
      if (data.length < POR_PAGINA) return out;
    }
  },
  async runExport() {
    const e = this.exp, per = this.expPeriodo();
    if (e.que === 'eventos' && !this.priv.abierto) return;
    e.busy = true;
    try {
      let nombre, texto, n;
      if (e.que === 'series') {
        const ses = await this.expTraer(() => this.sb.from('sesiones')
          .select('id, fecha, notas, rodilla_durante, rodilla_dia_siguiente, rutinas(nombre), sesion_ejercicios(orden, ejercicio_id, reemplaza_ejercicio_id, motivo_cambio, notas, superserie, series(numero, reps, peso_kg, modo_peso, rir))')
          .gte('fecha', per.desde).lte('fecha', per.hasta).order('fecha').order('created_at'));
        const ex = Object.fromEntries(this.ejercicios.map((x) => [x.id, x]));
        const filas = ses.flatMap((s) => [...(s.sesion_ejercicios || [])].sort((a, b) => a.orden - b.orden).flatMap((se) =>
          [...(se.series || [])].sort((a, b) => a.numero - b.numero).map((x) => ({
            fecha: s.fecha, sesion_id: s.id, rutina: s.rutinas?.nombre || 'Sesión libre', orden: se.orden,
            ejercicio: ex[se.ejercicio_id]?.nombre, grupo_muscular: ex[se.ejercicio_id]?.grupo_muscular,
            equipo: ex[se.ejercicio_id]?.equipo, carga_rodilla: ex[se.ejercicio_id]?.carga_rodilla ? 1 : 0, superserie: se.superserie,
            reemplaza: se.reemplaza_ejercicio_id ? ex[se.reemplaza_ejercicio_id]?.nombre : null, motivo_cambio: se.motivo_cambio,
            serie: x.numero, reps: x.reps, peso_kg: Number(x.peso_kg), modo_peso: x.modo_peso,
            peso_total_kg: Number(x.peso_kg) * (x.modo_peso === 'total' ? 1 : 2), rir: x.rir,
            rodilla_durante: s.rodilla_durante, rodilla_dia_siguiente: s.rodilla_dia_siguiente, nota: se.notas, nota_sesion: s.notas,
          }))));
        nombre = `series_${per.texto}.csv`; texto = csv(COLS_SERIES, filas); n = filas.length;
      } else {
        const privado = e.que === 'eventos';
        const filas = await this.expTraer(() => {
          let q = this.sb.from('registros').select(COLS_REG.join(', '))
            .eq('privado', privado).gte('fecha', per.desde).lte('fecha', per.hasta);
          if (!privado && e.tipos !== 'ambos') q = q.eq('tipo', e.tipos);
          if (!privado) q = q.in('tipo', ['comida', 'bebida']);
          return q.order('fecha').order('hora', { ascending: true, nullsFirst: true });
        });
        filas.forEach((f) => { if (f.hora) f.hora = f.hora.slice(0, 5); });
        nombre = `${privado ? 'eventos' : 'registros'}_${per.texto}.csv`; texto = csv(COLS_REG, filas); n = filas.length;
      }
      if (!n) return this.notify('No hay datos en ese período', 'error');
      descargar(nombre, texto);
      this.exp.open = false;
      this.notify(`Exportado: ${n} fila${n === 1 ? '' : 's'}`);
    } catch (err) {
      this.notify('No se pudo exportar: ' + err.message, 'error');
    } finally { this.exp.busy = false; }
  },
};
