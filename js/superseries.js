// Superseries: letras derivadas de `junto`, grupos y movimientos

// Superseries: cada ítem lleva `junto` (va unido al siguiente). En la base se
// guarda una letra por grupo (A, B…); las letras se derivan, nunca se editan a mano.
export const letrasSuperserie = (items) => {
  const out = Array(items.length).fill(null); let code = 65;
  for (let i = 0; i < items.length; ) {
    let j = i;
    while (j < items.length - 1 && items[j].junto) j++;
    if (j > i) { for (let k = i; k <= j; k++) out[k] = String.fromCharCode(code); code++; }
    i = j + 1;
  }
  return out;
};
export const juntoDesdeLetras = (list) => list.map((x, i) => !!(x.superserie && list[i + 1]?.superserie === x.superserie));

export default {
    // Mover respetando superseries: dentro del grupo reordena (las uniones quedan en su lugar);
    // en el borde, el grupo entero se mueve como bloque por encima/debajo del vecino (suelto o grupo).
    moveIn(arr, i, d) {
      const bloque = (k) => { const g = this.ss(arr, k); const a = g ? k - g.pos + 1 : k; return [a, g ? a + g.total - 1 : k]; };
      const j = i + d;
      if (j < 0 || j >= arr.length) return;
      const [a, b] = bloque(i);
      if (j >= a && j <= b) {
        const ji = arr[i].junto, jj = arr[j].junto;
        [arr[i], arr[j]] = [arr[j], arr[i]]; arr[i].junto = ji; arr[j].junto = jj;
      } else {
        const [va, vb] = bloque(d < 0 ? a - 1 : b + 1);
        const mio = arr.slice(a, b + 1), otro = arr.slice(va, vb + 1);
        arr.splice(Math.min(a, va), mio.length + otro.length, ...(d < 0 ? [...mio, ...otro] : [...otro, ...mio]));
      }
      this.soltarUltimo(arr);
    },
    // Grupo de superserie del ítem i: { letra, pos, total, primero, ultimo } o null
    ss(items, i) {
      const l = letrasSuperserie(items);
      if (!l[i]) return null;
      let a = i, b = i;
      while (a > 0 && l[a - 1] === l[i]) a--;
      while (b < items.length - 1 && l[b + 1] === l[i]) b++;
      return { letra: l[i], pos: i - a + 1, total: b - a + 1, primero: i === a, ultimo: i === b };
    },
    // El último ejercicio no puede estar "unido al siguiente": si queda así (al quitar o mover),
    // la unión quedaría invisible y se pegaría al próximo ejercicio que se agregue.
    soltarUltimo(items) { const l = items?.[items.length - 1]; if (l?.junto) l.junto = false; },
    // Saca el ejercicio i de su superserie sin romper el resto del grupo
    sacarDeSuperserie(items, i) {
      const g = this.ss(items, i); if (!g) return;
      if (g.ultimo) items[i - 1].junto = false;
      else if (g.primero) items[i].junto = false;
      else { const fin = i + g.total - g.pos; const [it] = items.splice(i, 1); it.junto = false; items.splice(fin, 0, it); }
    },
};
