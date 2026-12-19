// Sesión en curso: borrador, series, descanso y guardado
import { LS_DRAFT, lsSet, uid, today } from './util.js';
import { letrasSuperserie, juntoDesdeLetras } from './superseries.js';

export default {
    // ---------- Sesión ----------
    async startSession(r) {
      if (this.draft && !await this.ask({
        titulo: '¿Empezar otra sesión?',
        texto: `Tenés ${this.draft.rutina_nombre || 'una sesión libre'} en curso con ${this.seriesTxt(this.doneSeries())}. Si empezás otra, esa se descarta.`,
        ok: 'Descartar y empezar',
      })) return;
      const base = r ? [...(r.rutina_ejercicios || [])].sort((a, b) => a.orden - b.orden) : [];
      this.draft = {
        rutina_id: r?.id || null, rutina_nombre: r?.nombre || null, inicio: Date.now(),
        // retro: carga de un día anterior. Se fija al empezar (no comparando con hoy),
        // así una sesión que cruza la medianoche no pierde el cronómetro.
        fecha: this.fechaNueva, retro: this.fechaNueva < today(),
        rodilla_durante: null, notas: '',
        items: base.map((re, k) => ({ ...this.newItem(re.ejercicio_id, re.series_default, re.reps_default), junto: juntoDesdeLetras(base)[k] })),
      };
      this.restStart = null;
      this.persistDraft(); this.go('session');
      this.draft.items.forEach(it => this.loadUltima(it));
    },
    // Editar una sesión guardada: se abre en la misma pantalla de entrenamiento, con sus
    // series marcadas. draft.edita guarda el id original; al guardar se graba la versión
    // nueva y recién después se borra la vieja (si se corta a mitad, queda duplicada, no perdida).
    async editSession(s) {
      if (this.draft && !await this.ask({
        titulo: this.draft.edita ? '¿Dejar la otra edición?' : '¿Descartar la sesión en curso?',
        texto: `Tenés ${this.draft.rutina_nombre || 'una sesión libre'} abierta con ${this.seriesTxt(this.doneSeries())}. Para editar esta, esa se descarta.`,
        ok: 'Descartar y editar',
      })) return;
      const { data, error } = await this.sb.from('sesiones')
        .select('id, fecha, rutina_id, notas, rodilla_durante, rodilla_dia_siguiente, rutinas(nombre), sesion_ejercicios(orden, ejercicio_id, reemplaza_ejercicio_id, motivo_cambio, notas, superserie, series(numero, reps, peso_kg, modo_peso))')
        .eq('id', s.id).single();
      if (error) return this.notify('No se pudo abrir la sesión: ' + error.message, 'error');
      const base = [...(data.sesion_ejercicios || [])].sort((a, b) => a.orden - b.orden);
      const juntos = juntoDesdeLetras(base);
      this.draft = {
        edita: data.id, rutina_id: data.rutina_id, rutina_nombre: data.rutinas?.nombre || null,
        inicio: null, fecha: data.fecha, retro: true,
        rodilla_durante: data.rodilla_durante, rodilla_dia_siguiente: data.rodilla_dia_siguiente, notas: data.notas || '',
        items: base.map((se, k) => {
          const series = [...(se.series || [])].sort((a, b) => a.numero - b.numero);
          return {
            ...this.newItem(se.ejercicio_id, 0, series[0]?.reps ?? 10),
            reemplaza_ejercicio_id: se.reemplaza_ejercicio_id, reemplaza_nombre: se.reemplaza_ejercicio_id ? this.exName(se.reemplaza_ejercicio_id) : null,
            motivo_cambio: se.motivo_cambio, notas: se.notas || '', modo_peso: series[0]?.modo_peso || 'total', junto: juntos[k], guardado: true,
            series: series.map(x => ({ reps: x.reps, peso_kg: Number(x.peso_kg), hecha: true })),
          };
        }),
      };
      this.restStart = null;
      this.persistDraft(); this.go('session');
      this.draft.items.forEach(it => this.loadUltima(it));
    },
    newItem(ejercicio_id, nSeries = 3, reps = 10) {
      return {
        key: uid(), ejercicio_id, nombre: this.exName(ejercicio_id),
        reemplaza_ejercicio_id: null, reemplaza_nombre: null, motivo_cambio: null,
        modo_peso: 'total', notas: '', ultima: null, reps_default: reps, junto: false,
        // pr / pp: reps / peso precargados que todavía no tocaste (se ven más claros)
        series: Array.from({ length: nSeries }, () => ({ reps, peso_kg: null, hecha: false, pr: true, pp: false })),
      };
    },
    async loadUltima(it) {
      // Al editar, "Última vez" no puede ser esta misma sesión
      const { data, error } = await this.sb.rpc('ultima_vez', { p_ejercicio: it.ejercicio_id, p_excluir_sesion: this.draft?.edita || null });
      if (error) return;
      it.ultima = data || [];
      // Un ejercicio que viene de la sesión guardada conserva su modo de peso
      if (it.ultima.length && !it.guardado) {
        it.modo_peso = it.ultima[0].modo_peso || 'total';
        it.series.forEach((se, j) => {
          if (se.peso_kg == null && !se.hecha) { se.peso_kg = Number((it.ultima[j] || it.ultima[it.ultima.length - 1]).peso_kg); se.pp = true; }
        });
      }
      this.persistDraft();
    },
    // En una superserie el descanso arranca recién al terminar la vuelta (último ejercicio del grupo)
    toggleSerie(se, i) {
      se.hecha = !se.hecha;
      if (se.hecha) {
        const g = this.ss(this.draft.items, i);
        if (!g || g.ultimo) { if (!this.draft.retro) this.restStart = Date.now(); }
        else { this.restStart = null; if (!this.draft.retro) this.notify('Seguí con ' + this.draft.items[i + 1].nombre); }
      }
      this.persistDraft();
    },
    isComplete(it) { return it.series.length > 0 && it.series.every(s => s.hecha); },
    // Al editar reps o peso de una serie, el valor baja a las siguientes que "la venían
    // siguiendo" (mismo valor que tenía antes, o vacías). Corta en la primera distinta
    // y nunca toca series ya marcadas. Las anteriores no se modifican.
    cascade(it, j, campo, el) {
      const vacio = (x) => x === null || x === undefined || x === '';
      const igual = (a, b) => (vacio(a) && vacio(b)) || Number(a) === Number(b);
      const nuevo = el.value === '' ? null : Number(el.value);
      const viejo = el._old, marca = campo === 'reps' ? 'pr' : 'pp';
      it.series[j][marca] = false;
      for (let k = j + 1; k < it.series.length; k++) {
        const s = it.series[k];
        if (s.hecha) continue;
        if (!igual(s[campo], viejo) && !vacio(s[campo])) break;
        s[campo] = nuevo; s[marca] = false;
      }
      el._old = nuevo;
      this.persistDraft();
    },
    addSerie(it) {
      const last = it.series[it.series.length - 1];
      it.series.push({ reps: last?.reps ?? it.reps_default, peso_kg: last?.peso_kg ?? null, hecha: false, pr: last ? last.pr : true, pp: !!last?.pp });
      this.persistDraft();
    },
    moveItem(i, d) { this.moveIn(this.draft.items, i, d); this.persistDraft(); },
    async removeItem(i) {
      const it = this.draft.items[i], n = it.series.filter(s => s.hecha).length;
      if (!await this.ask({ titulo: '¿Quitar ' + it.nombre + '?', texto: n ? `Se ${n === 1 ? 'pierde la serie' : `pierden las ${n} series`} que marcaste.` : '', ok: 'Quitar' })) return;
      this.draft.items.splice(this.draft.items.indexOf(it), 1); this.persistDraft();
    },
    // destino: 'sesion' (agregar o cambiar en la sesión) o 'rutina' (agregar al editar una rutina)
    openSwap(i, destino = 'sesion') { this.swap = { open: true, index: i, motivo: null, q: '', aplicar: false, destino }; },
    async applyToRutina(prevId, newId) {
      const { error } = await this.sb.from('rutina_ejercicios').update({ ejercicio_id: newId })
        .eq('rutina_id', this.draft.rutina_id).eq('ejercicio_id', prevId);
      if (error) return this.notify('No se pudo actualizar la rutina: ' + error.message, 'error');
      this.notify('Rutina ' + this.draft.rutina_nombre + ' actualizada');
      this.loadCatalog();
    },
    pickExercise(e) {
      if (this.swap.destino === 'rutina') { this.addToRutina(e.id); this.swap.open = false; return; }
      if (this.swap.index >= 0) {
        const it = this.draft.items[this.swap.index];
        if (this.swap.aplicar && this.draft.rutina_id && it.ejercicio_id !== e.id) this.applyToRutina(it.ejercicio_id, e.id);
        if (!it.reemplaza_ejercicio_id) { it.reemplaza_ejercicio_id = it.ejercicio_id; it.reemplaza_nombre = it.nombre; }
        if (it.reemplaza_ejercicio_id === e.id) { it.reemplaza_ejercicio_id = null; it.reemplaza_nombre = null; it.motivo_cambio = null; }
        else it.motivo_cambio = this.swap.motivo;
        it.ejercicio_id = e.id; it.nombre = e.nombre; it.ultima = null; it.modo_peso = 'total'; it.guardado = false;
        it.series.forEach(se => { if (!se.hecha) se.peso_kg = null; });
        this.loadUltima(it);
      } else {
        this.soltarUltimo(this.draft.items);
        this.draft.items.push(this.newItem(e.id, 3, 10));
        this.loadUltima(this.draft.items[this.draft.items.length - 1]);
      }
      this.swap.open = false; this.persistDraft();
    },
    doneSeries() { return this.draft ? this.draft.items.reduce((n, it) => n + it.series.filter(s => s.hecha).length, 0) : 0; },
    totalSeries() { return this.draft ? this.draft.items.reduce((n, it) => n + it.series.length, 0) : 0; },
    elapsed() { return this.draft?.inicio && !this.draft.retro ? this.fmtDur(this.now - this.draft.inicio) : ''; },
    progressLabel() { return this.draft?.retro ? this.fmtDate(this.draft.fecha) : this.elapsed(); },
    liveLabel() { if (this.draft?.edita) return 'Editando el ' + this.fmtDate(this.draft.fecha); return this.draft?.retro ? 'Carga del ' + this.fmtDate(this.draft.fecha) : 'En curso · ' + this.elapsed(); },
    hoy() { return today(); },
    ayer() { return this.daysAgo(1); },
    pickDate(input) { try { input.showPicker(); } catch { input.focus(); } },
    // Cambio de fecha dentro de la sesión: nunca a futuro; si queda en el pasado, pasa a carga atrasada
    setFecha() {
      if (!this.draft.fecha || this.draft.fecha > today()) this.draft.fecha = today();
      this.draft.retro = !!this.draft.edita || this.draft.fecha < today();
      if (this.draft.retro) this.restStart = null;
      this.persistDraft();
    },
    persistDraft() { if (this.draft) this.soltarUltimo(this.draft.items); lsSet(LS_DRAFT, this.draft); },
    async discardSession() {
      if (this.draft.edita) {
        if (await this.ask({ titulo: '¿Descartar los cambios?', texto: 'La sesión guardada queda como estaba.', ok: 'Descartar', cancelar: 'Seguir editando' })) this.closeDraft('history');
        return;
      }
      const n = this.doneSeries();
      if (!await this.ask({
        titulo: '¿Abandonar el entrenamiento?',
        texto: n ? `Se ${n === 1 ? 'pierde la serie' : `pierden las ${n} series`} que marcaste${this.elapsed() ? ' en ' + this.elapsed() : ''}. No se puede deshacer.` : 'Todavía no marcaste ninguna serie.',
        ok: 'Abandonar', cancelar: 'Seguir entrenando',
      })) return;
      this.closeDraft();
    },
    // Sale de la sesión y borra el borrador. La plantilla de la sesión usa su
    // propia referencia (d), así que no lee el draft en null mientras se desarma.
    closeDraft(destino = 'home') {
      lsSet(LS_DRAFT, null); this.restStart = null; this.go(destino);
      this.draft = null;
    },
    // Series hechas con valores probablemente mal tipeados: más de 40 reps, o un peso
    // de más del doble de la mejor serie de "Última vez" (ej.: 225 en vez de 22,5).
    seriesRaras(items) {
      const MAX_REPS = 40, out = [];
      items.forEach(it => {
        const previo = Math.max(0, ...(it.ultima || []).map(u => Number(u.peso_kg) || 0));
        it.series.forEach((s, j) => {
          if (!s.hecha || !(s.reps > 0)) return;
          const quien = `${it.nombre} · serie ${j + 1}: `;
          if (s.reps > MAX_REPS) out.push(quien + s.reps + ' repeticiones');
          if (previo > 0 && Number(s.peso_kg) > previo * 2) out.push(quien + `${s.peso_kg} ${this.unit(it.modo_peso)} (la última vez, ${previo})`);
        });
      });
      return out;
    },
    async finishSession() {
      const letrasAll = letrasSuperserie(this.draft.items);
      const items = this.draft.items.map((it, k) => ({ ...it, grupo: letrasAll[k], done: it.series.filter(s => s.hecha && s.reps > 0) })).filter(it => it.done.length);
      // Si se saltó un ejercicio de la superserie, el grupo se recalcula con los que sí se hicieron
      items.forEach((it, k) => { it.junto = !!(it.grupo && items[k + 1]?.grupo === it.grupo); });
      const letras = letrasSuperserie(items);
      if (!items.length) return this.notify('Marcá con ✓ al menos una serie', 'error');
      // Si hubo ejercicios que cargan la rodilla, la escala es obligatoria (0 es un dato válido)
      if (this.draft.rodilla_durante == null && items.some(it => this.ejercicios.find(e => e.id === it.ejercicio_id)?.carga_rodilla)) {
        document.getElementById('fin-sesion')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        return this.notify('Marcá cómo estuvo la rodilla (0 = nada)', 'error');
      }
      const raras = this.seriesRaras(items);
      if (raras.length && !await this.ask({
        titulo: raras.length === 1 ? '¿Está bien este valor?' : '¿Están bien estos valores?',
        texto: raras.join('\n'),
        ok: 'Guardar igual', cancelar: 'Corregir',
      })) return;
      this.busy = true;
      try {
        const { data: ses, error: e1 } = await this.sb.from('sesiones').insert({
          fecha: this.draft.fecha, rutina_id: this.draft.rutina_id,
          rodilla_durante: this.draft.rodilla_durante, rodilla_dia_siguiente: this.draft.rodilla_dia_siguiente ?? null, notas: this.draft.notas || null,
        }).select().single();
        if (e1) throw e1;
        const { data: ses_ej, error: e2 } = await this.sb.from('sesion_ejercicios').insert(items.map((it, i) => ({
          sesion_id: ses.id, ejercicio_id: it.ejercicio_id, orden: i + 1,
          reemplaza_ejercicio_id: it.reemplaza_ejercicio_id, motivo_cambio: it.motivo_cambio, notas: it.notas || null, superserie: letras[i],
        }))).select('id, orden');
        if (e2) throw e2;
        const byOrden = Object.fromEntries(ses_ej.map(r => [r.orden, r.id]));
        const rows = items.flatMap((it, i) => it.done.map((s, j) => ({
          sesion_ejercicio_id: byOrden[i + 1], numero: j + 1, reps: s.reps,
          peso_kg: s.peso_kg ?? 0, modo_peso: it.modo_peso,
        })));
        const { error: e3 } = await this.sb.from('series').insert(rows);
        if (e3) throw e3;
        // Edición: la versión nueva ya está completa; recién ahora se borra la vieja (en cascada)
        if (this.draft.edita) {
          const { error: e4 } = await this.sb.from('sesiones').delete().eq('id', this.draft.edita);
          if (e4) { this.notify('Se guardó la versión nueva, pero no se pudo borrar la anterior: eliminala desde el Historial', 'error'); this.closeDraft('history'); return; }
          this.notify('Cambios guardados'); this.closeDraft('history'); return;
        }
        this.notify('Sesión guardada 💪'); this.closeDraft();
      } catch (e) {
        this.notify('No se pudo guardar (la sesión sigue en el teléfono): ' + e.message, 'error');
      } finally { this.busy = false; }
    },
    async deleteSession(s) {
      if (!await this.ask({
        titulo: '¿Eliminar esta sesión?',
        texto: `${s.rutinas?.nombre || 'Sesión libre'} del ${this.fmtDate(s.fecha)}. Se borra del historial y no se puede recuperar.`,
        ok: 'Eliminar',
      })) return;
      const { error } = await this.sb.from('sesiones').delete().eq('id', s.id);
      if (error) return this.notify(error.message, 'error');
      this.loadHistory();
    },
};
