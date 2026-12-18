// Progreso: dashboard con filtro de tiempo. Todo se calcula en el navegador a partir
// de las sesiones guardadas; los gráficos son HTML + SVG propios (sin librerías):
// el SVG dibuja solo las líneas (se estira) y puntos y textos son HTML (no se deforman).
import { today, isoLocal, mondayOf } from './util.js';

// [clave, etiqueta, días] — "rango" usa las fechas elegidas a mano
const RANGOS = [['semana', 'Semana', 7], ['mes', 'Mes', 30], ['tres', '3 meses', 91], ['anio', 'Año', 365], ['rango', 'Rango', 0]];

const sumarDias = (iso, n) => { const d = new Date(iso + 'T12:00'); d.setDate(d.getDate() + n); return isoLocal(d); };
const diasEntre = (a, b) => Math.round((new Date(b + 'T12:00') - new Date(a + 'T12:00')) / 864e5) + 1;
// Por lado / por brazo: el peso anotado se mueve dos veces
const factor = (modo) => (modo === 'por_lado' || modo === 'por_brazo' ? 2 : 1);
// Fuerza estimada (1RM, fórmula de Epley): cuánto podrías levantar una sola vez.
// Solo tiene sentido con peso libre (barra, mancuerna). En máquinas, poleas y el resto
// (palancas, topes) se usa la mejor serie: el peso más alto y, a igual peso, más reps.
const usaE1rm = (e) => e?.equipo === 'barra' || e?.equipo === 'mancuerna';
const mejorSerie = (a, x) => (+x.peso_kg > +a.peso_kg || (+x.peso_kg === +a.peso_kg && x.reps > a.reps) ? x : a);
const SERIES_MAX = 25; // escala de las barras de músculos (series por semana)
const e1rm = (s) => (s.peso_kg > 0 && s.reps > 0 ? (s.reps === 1 ? +s.peso_kg : s.peso_kg * (1 + s.reps / 30)) : 0);
const redondear = (n, d = 1) => Math.round(n * 10 ** d) / 10 ** d;
const num = (n, d = 1) => redondear(n, d).toLocaleString('es-AR');
const fmtKg = (n) => (n >= 10000 ? num(n / 1000) + ' t' : Math.round(n).toLocaleString('es-AR') + ' kg');
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const corto = (iso) => { const [, m, d] = iso.split('-'); return `${+d}/${+m}`; };
const colorRodilla = (v) => (v <= 2 ? 'k-ok' : v <= 4 ? 'k-warn' : 'k-bad');

// ---------- Gráficos (devuelven HTML para x-html) ----------
// Eje Y con valores redondos
const escala = (min, max, pasos = 4) => {
  if (min === max) { min -= 1; max += 1; }
  const crudo = (max - min) / pasos, mag = 10 ** Math.floor(Math.log10(crudo));
  const paso = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((p) => p >= crudo);
  const lo = Math.floor(min / paso) * paso, hi = Math.ceil(max / paso) * paso, marcas = [];
  for (let v = lo; v <= hi + paso / 2; v += paso) marcas.push(redondear(v, 2));
  return { lo, hi, marcas };
};
const xPos = (i, n) => (n === 1 ? 50 : (i / (n - 1)) * 100);
const ejeY = ({ lo, hi, marcas }) => marcas.map((v) => {
  const y = 100 - ((v - lo) / (hi - lo)) * 100;
  return `<i class="ch-grid" style="top:${y}%"></i><span class="ch-y" style="top:${y}%">${v.toLocaleString('es-AR')}</span>`;
}).join('');
// Hasta 6 fechas repartidas en el eje X
const ejeX = (fechas) => {
  const n = fechas.length, cada = Math.max(1, Math.ceil(n / 6));
  return fechas.map((f, i) => ((i % cada === 0 && (n - 1 - i >= cada / 2 || i === n - 1)) || i === n - 1
    ? `<span class="ch-x" style="left:${xPos(i, n)}%">${corto(f)}</span>` : '')).join('');
};

const graficoLinea = (puntos) => {
  const sc = escala(Math.min(...puntos.map((p) => p.v)), Math.max(...puntos.map((p) => p.v)));
  const y = (v) => 100 - ((v - sc.lo) / (sc.hi - sc.lo)) * 100, n = puntos.length;
  const linea = n > 1 ? `<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><polyline vector-effect="non-scaling-stroke" points="${puntos.map((p, i) => `${xPos(i, n)},${y(p.v)}`).join(' ')}"/></svg>` : '';
  const puntosHtml = puntos.map((p, i) => `<span class="ch-dot" style="left:${xPos(i, n)}%;top:${y(p.v)}%" title="${esc(corto(p.fecha) + ' · ' + p.det)}"></span>`).join('');
  return `<div class="chart"><div class="plot">${ejeY(sc)}${linea}${puntosHtml}${ejeX(puntos.map((p) => p.fecha))}</div></div>`;
};

// Rodilla: barras = series que cargan la rodilla (relativas); puntos = escala 0–10
const graficoRodilla = (filas) => {
  const n = filas.length, maxC = Math.max(1, ...filas.map((f) => f.carga)), ancho = Math.min(8, 70 / n);
  const y = (v) => 100 - v * 10;
  const barras = filas.map((f, i) => `<span class="ch-bar" style="left:${xPos(i, n)}%;height:${(f.carga / maxC) * 100}%;width:${ancho}%" title="${corto(f.fecha)} · ${f.carga} series con carga de rodilla"></span>`).join('');
  const durante = filas.map((f, i) => (f.durante == null ? '' : `<span class="ch-dot ${colorRodilla(f.durante)}" style="left:${xPos(i, n)}%;top:${y(f.durante)}%" title="${corto(f.fecha)} · durante: ${f.durante}"></span>`)).join('');
  const siguiente = filas.map((f, i) => (f.siguiente == null ? '' : `<span class="ch-ring ${colorRodilla(f.siguiente)}" style="left:${xPos(i, n)}%;top:${y(f.siguiente)}%" title="${corto(f.fecha)} · día siguiente: ${f.siguiente}"></span>`)).join('');
  return `<div class="chart"><div class="plot">${ejeY({ lo: 0, hi: 10, marcas: [0, 2, 4, 6, 8, 10] })}${barras}${durante}${siguiente}${ejeX(filas.map((f) => f.fecha))}</div></div>`;
};

// Calendario: columnas = semanas (lunes a domingo)
const calendario = (desde, hasta, porDia) => {
  const hoy = today(), fin = sumarDias(mondayOf(hasta), 6);
  let html = '';
  for (let d = mondayOf(desde); d <= fin; d = sumarDias(d, 1)) {
    const n = porDia[d] || 0, fuera = d < desde || d > hasta;
    html += `<i class="cal-d${n ? ' on' : ''}${fuera ? ' out' : ''}${d === hoy ? ' hoy' : ''}" title="${corto(d)}${n ? ' · ' + (n === 1 ? '1 sesión' : n + ' sesiones') : ''}"></i>`;
  }
  return `<div class="cal-wrap"><div class="cal-dias"><i>L</i><i></i><i>M</i><i></i><i>V</i><i></i><i>D</i></div><div class="cal">${html}</div></div>`;
};

// Los cálculos se memorizan fuera del estado reactivo: Alpine evalúa las
// expresiones muchas veces y no hace falta recalcular si nada cambió.
let memo = null;

export default {
  // Trae todas las sesiones (de a 1000, el máximo por consulta de Supabase)
  async loadProgreso() {
    if (!this.prog.sesiones.length) this.prog.estado = 'cargando';
    const todas = [];
    for (let desde = 0; ; desde += 1000) {
      const { data, error } = await this.sb.from('sesiones')
        .select('id, fecha, rodilla_durante, rodilla_dia_siguiente, sesion_ejercicios(ejercicio_id, series(reps, peso_kg, modo_peso))')
        .order('fecha').order('created_at').range(desde, desde + 999);
      if (error) { this.prog.estado = 'error'; return this.notify('Error cargando progreso: ' + error.message, 'error'); }
      todas.push(...data);
      if (data.length < 1000) break;
    }
    this.prog.sesiones = todas; this.prog.version++; this.prog.estado = 'ok';
  },
  progRangos() { return RANGOS; },
  setRango(r) {
    this.prog.rango = r;
    if (r === 'rango' && !this.prog.desde) { this.prog.desde = this.daysAgo(29); this.prog.hasta = today(); }
  },
  progPeriodo() {
    const hoy = today(), p = this.prog;
    let desde, hasta = hoy;
    if (p.rango === 'rango') {
      desde = p.desde || this.daysAgo(29);
      hasta = p.hasta && p.hasta <= hoy ? p.hasta : hoy;
      if (desde > hasta) [desde, hasta] = [hasta, desde];
    } else desde = sumarDias(hoy, -(RANGOS.find((r) => r[0] === p.rango)[2] - 1));
    const dias = diasEntre(desde, hasta);
    return { desde, hasta, dias, prevDesde: sumarDias(desde, -dias), prevHasta: sumarDias(desde, -1) };
  },
  progPeriodoTexto() {
    const p = this.progPeriodo();
    return `Del ${this.fmtDate(p.desde)} al ${this.fmtDate(p.hasta)} · se compara con los ${p.dias} días anteriores`;
  },

  // Todos los números del período
  progDatos() {
    const per = this.progPeriodo();
    const clave = [per.desde, per.hasta, this.prog.version, this.ejercicios.length].join('|');
    if (memo?.clave === clave) return memo.val;

    const exById = Object.fromEntries(this.ejercicios.map((e) => [e.id, e]));
    const ses = this.prog.sesiones;
    const en = ses.filter((s) => s.fecha >= per.desde && s.fecha <= per.hasta);
    const prev = ses.filter((s) => s.fecha >= per.prevDesde && s.fecha <= per.prevHasta);
    const resumen = (lista) => {
      let series = 0; const rod = [];
      lista.forEach((s) => {
        if (s.rodilla_durante != null) rod.push(s.rodilla_durante);
        s.sesion_ejercicios.forEach((se) => { series += se.series.length; });
      });
      return { sesiones: lista.length, series, porSesion: lista.length ? series / lista.length : null, rodilla: rod.length ? rod.reduce((a, b) => a + b, 0) / rod.length : null };
    };

    // Series por músculo: promedio por semana ENTRENADA (dividir por todas las semanas
    // del período diluye el número si entrenaste solo algunas)
    const mus = {};
    en.forEach((s) => s.sesion_ejercicios.forEach((se) => {
      const g = exById[se.ejercicio_id]?.grupo_muscular || 'otros';
      mus[g] = (mus[g] || 0) + se.series.length;
    }));
    const semanasActivas = new Set(en.map((s) => mondayOf(s.fecha))).size;
    const semanas = Math.max(1, semanasActivas);
    const musculos = Object.entries(mus).map(([g, n]) => ({ g, n, sem: n / semanas })).sort((a, b) => b.n - a.n);

    // Rodilla por sesión
    const rodilla = en.map((s) => ({
      fecha: s.fecha, durante: s.rodilla_durante, siguiente: s.rodilla_dia_siguiente,
      carga: s.sesion_ejercicios.reduce((a, se) => a + (exById[se.ejercicio_id]?.carga_rodilla ? se.series.length : 0), 0),
    }));

    // Días entrenados
    const porDia = {};
    en.forEach((s) => { porDia[s.fecha] = (porDia[s.fecha] || 0) + 1; });

    // Ejercicios hechos en el período, del más frecuente al menos (para el selector)
    const cuenta = {};
    en.forEach((s) => s.sesion_ejercicios.forEach((se) => { if (se.series.length) cuenta[se.ejercicio_id] = (cuenta[se.ejercicio_id] || 0) + 1; }));
    const total = {};
    ses.forEach((s) => s.sesion_ejercicios.forEach((se) => { if (se.series.length) total[se.ejercicio_id] = (total[se.ejercicio_id] || 0) + 1; }));
    const ejercicios = Object.entries(cuenta).sort((a, b) => b[1] - a[1] || (total[b[0]] || 0) - (total[a[0]] || 0)).map(([id, n]) => ({ id, n, nombre: exById[id]?.nombre || '…' }));

    // Récords históricos: no dependen del filtro. Barra y mancuerna: fuerza estimada;
    // el resto: mejor serie (peso, y a igual peso más reps); sin peso: repeticiones.
    // "Primera vez" = la marca es de la primera sesión con ese ejercicio (no superó nada);
    // "Nuevo" = superó una marca anterior dentro del período.
    const mejor = {}, primera = {};
    ses.forEach((s) => s.sesion_ejercicios.forEach((se) => se.series.forEach((x) => {
      primera[se.ejercicio_id] ||= s.fecha;
      const maq = !usaE1rm(exById[se.ejercicio_id]);
      const sinPeso = !(x.peso_kg > 0), val = sinPeso ? x.reps : maq ? +x.peso_kg + x.reps / 1000 : e1rm(x), m = mejor[se.ejercicio_id];
      if (!m || (m.sinPeso && !sinPeso) || (m.sinPeso === sinPeso && val > m.val)) mejor[se.ejercicio_id] = { val, sinPeso, maq, fecha: s.fecha, serie: x };
    })));
    const records = Object.entries(mejor)
      .map(([id, m]) => {
        const esPrimera = m.fecha === primera[id];
        return { id, nombre: exById[id]?.nombre || '…', ...m, primera: esPrimera, nuevo: !esPrimera && m.fecha >= per.desde && m.fecha <= per.hasta };
      })
      .sort((a, b) => b.fecha.localeCompare(a.fecha) || a.nombre.localeCompare(b.nombre));

    // Constancia: se mide desde la primera sesión registrada (no castiga semanas de antes)
    const inicio = ses.length && ses[0].fecha > per.desde ? ses[0].fecha : per.desde;
    const semanasDesde = Math.max(1, Math.round((new Date(mondayOf(per.hasta)) - new Date(mondayOf(inicio))) / 6048e5) + 1);
    const conSesion = new Set(ses.map((s) => mondayOf(s.fecha)));
    let racha = 0;
    for (let lunes = mondayOf(today()), k = 0; ; lunes = mondayOf(sumarDias(lunes, -1)), k++) {
      if (conSesion.has(lunes)) racha++;
      else if (k > 0) break; // la semana en curso sin sesiones todavía no corta la racha
    }

    const val = {
      per, r: resumen(en), rp: resumen(prev), musculos, escalaMus: Math.max(SERIES_MAX, Math.ceil(Math.max(0, ...musculos.map((m) => m.sem)))),
      rodilla, porDia, ejercicios, records, semanasActivas, semanasDesde, racha,
    };
    memo = { clave, val };
    return val;
  },

  // ---------- Resumen ----------
  progValor(campo) {
    const r = this.progDatos().r;
    if (campo === 'porSesion') return r.porSesion == null ? '—' : num(r.porSesion);
    if (campo === 'rodilla') return r.rodilla == null ? '—' : num(r.rodilla);
    return r[campo].toLocaleString('es-AR');
  },
  progDelta(campo) {
    const { r, rp } = this.progDatos();
    if (r[campo] == null) return 'Sin datos en el período';
    if (rp[campo] == null) return 'Sin período anterior para comparar';
    if (!rp.sesiones && !r.sesiones) return 'Sin sesiones';
    const d = r[campo] - rp[campo];
    if (Math.abs(d) < 0.05) return 'Igual que el período anterior';
    const signo = d > 0 ? '+' : '−', abs = Math.abs(d);
    const txt = campo === 'rodilla' || campo === 'porSesion' ? num(abs) : abs.toLocaleString('es-AR');
    return `${signo}${txt} vs. período anterior`;
  },

  // ---------- Progreso por ejercicio ----------
  progEjercicio() {
    const lista = this.progDatos().ejercicios;
    return lista.some((e) => e.id === this.prog.ejercicio) ? this.prog.ejercicio : lista[0]?.id || null;
  },
  progSerie() {
    const id = this.progEjercicio(), { per } = this.progDatos();
    if (!id) return null;
    const ses = this.prog.sesiones.filter((s) => s.fecha >= per.desde && s.fecha <= per.hasta);
    const filas = ses.map((s) => ({ fecha: s.fecha, series: s.sesion_ejercicios.filter((se) => se.ejercicio_id === id).flatMap((se) => se.series) }))
      .filter((f) => f.series.length);
    const sinPeso = filas.every((f) => f.series.every((x) => !(x.peso_kg > 0)));
    const maq = !sinPeso && !usaE1rm(this.ejercicios.find((e) => e.id === id));
    // Tonelaje del ejercicio en el período (por lado / por brazo cuentan doble)
    const tonelaje = filas.reduce((t, f) => t + f.series.reduce((a, x) => a + x.reps * x.peso_kg * factor(x.modo_peso), 0), 0);
    const puntos = filas.map((f) => {
      if (sinPeso) { const m = Math.max(...f.series.map((x) => x.reps)); return { fecha: f.fecha, v: m, det: m + ' reps' }; }
      if (maq) {
        const top = f.series.reduce(mejorSerie);
        return { fecha: f.fecha, v: redondear(+top.peso_kg), det: `${num(top.peso_kg, 2)} kg × ${top.reps}` };
      }
      const top = f.series.reduce((a, x) => (e1rm(x) > e1rm(a) ? x : a));
      return { fecha: f.fecha, v: redondear(e1rm(top)), det: `${num(e1rm(top))} kg est. (${top.reps}×${num(top.peso_kg, 2)})` };
    });
    if (!puntos.length) return null;
    const primero = puntos[0], ultimo = puntos[puntos.length - 1];
    const cambio = puntos.length > 1 && primero.v ? ((ultimo.v - primero.v) / primero.v) * 100 : null;
    return { puntos, sinPeso, maq, tonelaje, primero, ultimo, cambio, unidad: sinPeso ? 'reps' : 'kg' };
  },
  progCambioTexto(s) {
    if (!s || s.cambio == null) return 'Hace falta más de una sesión con este ejercicio para ver la tendencia';
    const c = Math.round(s.cambio);
    return (c === 0 ? 'Sin cambios' : (c > 0 ? '+' : '−') + Math.abs(c) + '%') + ` desde el ${corto(s.primero.fecha)}`;
  },
  progGraficoEjercicio() { const s = this.progSerie(); return s ? graficoLinea(s.puntos) : ''; },

  // ---------- Rodilla, músculos y constancia ----------
  progGraficoRodilla() { return graficoRodilla(this.progDatos().rodilla); },
  progRodillaSinCarga() { return !this.ejercicios.some((e) => e.carga_rodilla); },
  progMusculoTexto(m) { return num(m.sem) + ' / sem'; },
  progMusculoBanda() { const e = this.progDatos().escalaMus; return `left:${(10 / e) * 100}%;width:${(10 / e) * 100}%`; },
  progMusculoAncho(m) { return Math.min(100, (m.sem / this.progDatos().escalaMus) * 100); },
  progTonelaje(s) { return s && !s.sinPeso ? 'Volumen en el período: ' + fmtKg(s.tonelaje) + ' (peso × reps)' : ''; },
  progRecordsVisibles() { const r = this.progDatos().records; return this.prog.todosRecords ? r : r.slice(0, 5); },
  progCalendario() { const d = this.progDatos(); return calendario(d.per.desde, d.per.hasta, d.porDia); },
  progConstanciaTexto() {
    const d = this.progDatos();
    const racha = d.racha ? ` · racha: ${d.racha} semana${d.racha === 1 ? '' : 's'} seguida${d.racha === 1 ? '' : 's'}` : '';
    return `${num(d.r.sesiones / d.semanasDesde)} sesiones por semana · entrenaste ${d.semanasActivas} de ${d.semanasDesde} semana${d.semanasDesde === 1 ? '' : 's'}${racha}`;
  },

  // ---------- Récords ----------
  progRecordValor(rec) { return rec.sinPeso ? rec.val + ' reps' : rec.maq ? num(rec.serie.peso_kg, 2) + ' kg' : num(rec.val) + ' kg'; },
  progRecordDetalle(rec) {
    return (rec.sinPeso ? '' : `${rec.serie.reps}×${num(rec.serie.peso_kg, 2)} ${this.unit(rec.serie.modo_peso)} · `) + this.fmtDate(rec.fecha);
  },
};
