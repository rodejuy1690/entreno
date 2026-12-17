// Íconos y arte SVG de los módulos del inicio

// Íconos de navegación (24×24, trazo 1.5)
export const ICONS = {
  home: '<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"/>',
  entrenar: '<path d="M6.5 6.5v11M17.5 6.5v11M3.5 9v6M20.5 9v6M6.5 12h11"/>',
  history: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  rutinas: '<path d="m12 3 9 5-9 5-9-5 9-5z"/><path d="m3 13 9 5 9-5"/>',
  ejercicios: '<path d="M9 6h12M9 12h12M9 18h12M4 6h.01M4 12h.01M4 18h.01"/>',
  ajustes: '<path d="M4 6h9M17 6h3M4 12h3M11 12h9M4 18h11M19 18h1"/><circle cx="15" cy="6" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="17" cy="18" r="2"/>',
  alimentacion: '<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="3.5"/><path d="M2.5 4v5M2.5 9v11M21.5 4c-1.5 1-1.5 4 0 5v11"/>',
  medidas: '<rect x="2" y="8" width="20" height="8" rx="1.5"/><path d="M6 8v3M10 8v4M14 8v3M18 8v4"/>',
  progreso: '<path d="M3 3v18h18"/><path d="m7 15 4-4 3 3 6-7"/>',
};
// Ilustraciones de los módulos (200×130). Blanco sobre carbón, un detalle en rojo.
export const R = 'stroke="#df1c2f"';
export const ART = {
  entrenar: `<path d="M34 65h132"/><rect x="44" y="35" width="12" height="60" rx="3"/><rect x="60" y="43" width="10" height="44" rx="3"/>
    <rect x="144" y="35" width="12" height="60" rx="3" ${R}/><rect x="130" y="43" width="10" height="44" rx="3" ${R}/>
    <path d="M24 58v14M176 58v14"/><path d="M84 108h32" opacity=".4"/>`,
  history: (() => {
    let s = '<rect x="46" y="20" width="108" height="92" rx="8"/><path d="M46 40h108M72 12v14M128 12v14"/>';
    const on = [2, 4, 7, 9, 11, 14, 16, 18];
    for (let i = 0; i < 20; i++) {
      const x = 56 + (i % 5) * 19, y = 50 + Math.floor(i / 5) * 15;
      s += `<rect x="${x}" y="${y}" width="12" height="9" rx="2" ${i === 18 ? R + ' style="fill:#df1c2f"' : on.includes(i) ? 'style="fill:#fff"' : ''}/>`;
    }
    return s;
  })(),
  rutinas: `<rect x="50" y="22" width="100" height="22" rx="6"/><rect x="50" y="54" width="100" height="22" rx="6"/><rect x="50" y="86" width="100" height="22" rx="6" ${R}/>
    <path d="M60 33h40M60 65h56M60 97h32"/><path d="m130 30 5 5 8-9M130 62l5 5 8-9" />`,
  ejercicios: `<path d="M82 46a18 18 0 1 1 36 0"/><path d="M74 50h52l9 42a10 10 0 0 1-10 12H75a10 10 0 0 1-10-12z"/><circle cx="100" cy="78" r="10" ${R}/>
    <path d="M30 104h140" opacity=".4"/>`,
  ajustes: `<path d="M44 38h112M44 65h112M44 92h112"/>
    <circle cx="80" cy="38" r="8" style="fill:var(--art-bg)"/><circle cx="128" cy="65" r="8" style="fill:var(--art-bg)" ${R}/><circle cx="64" cy="92" r="8" style="fill:var(--art-bg)"/>`,
  alimentacion: `<circle cx="100" cy="65" r="36"/><circle cx="100" cy="65" r="22" ${R}/><path d="M42 30v18a6 6 0 0 0 12 0V30M48 54v50"/><path d="M158 30c-8 6-8 22 0 28v46"/>`,
  medidas: `<rect x="26" y="50" width="148" height="34" rx="6"/><path d="M42 50v12M58 50v8M74 50v12M90 50v8M106 50v12M122 50v8M138 50v12M154 50v8"/>
    <path d="M100 96v14" ${R}/><circle cx="100" cy="30" r="10" ${R}/>`,
  progreso: `<path d="M36 22v86h132"/><path d="m48 92 26-22 22 12 26-30 30-20" /><circle cx="152" cy="32" r="6" ${R} style="fill:#df1c2f"/>
    <path d="M48 108v-6M74 108v-6M96 108v-6M122 108v-6M152 108v-6" opacity=".4"/>`,
};
