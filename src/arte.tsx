/** Ilustraciones propias en SVG: marimonda, sombrero vueltiao, parlante y franja de pintas. */

const TINTA = '#1b0f24'
const PALMA = '#fff1c9'

/** Celda de 1×1: x a lo largo de la franja, y a lo ancho. */
type Pinta = [x: number, y: number][]
const DIENTE: Pinta = [[0, 0], [1, 0], [0.5, 1]]
const ROMBO: Pinta = [[0.5, 0], [0.95, 0.5], [0.5, 1], [0.05, 0.5]]
const ESCALERA: Pinta = [
  [0, 0], [0.9, 0], [0.9, 0.34], [0.6, 0.34], [0.6, 0.67], [0.3, 0.67], [0.3, 1], [0, 1],
]

const trazo = (puntos: string[]) => `M${puntos.join('L')}Z`

function anillo(pinta: Pinta, veces: number, r1: number, r2: number): string {
  return Array.from({ length: veces }, (_, i) =>
    trazo(
      pinta.map(([x, y]) => {
        const angulo = ((i + x) / veces) * 2 * Math.PI
        const r = r1 + (r2 - r1) * y
        return `${(200 + r * Math.cos(angulo)).toFixed(1)} ${(200 + r * Math.sin(angulo)).toFixed(1)}`
      }),
    ),
  ).join('')
}

const PINTAS_SOMBRERO = [
  anillo(DIENTE, 44, 158, 176),
  anillo(ESCALERA, 30, 118, 142),
  anillo(ROMBO, 26, 72, 88),
  anillo(DIENTE, 14, 30, 46),
].join('')

export function Sombrero() {
  return (
    <svg class="sombrero" viewBox="0 0 400 400" aria-hidden="true">
      <circle cx="200" cy="200" r="194" fill={TINTA} />
      <circle cx="200" cy="200" r="183" fill={PALMA} />
      <g fill="none" stroke={TINTA}>
        <circle cx="200" cy="200" r="150" stroke-width="8" />
        <circle cx="200" cy="200" r="110" stroke-width="9" />
        <circle cx="200" cy="200" r="64" stroke-width="5" />
        <circle cx="200" cy="200" r="52" stroke-width="4" />
      </g>
      <path d={PINTAS_SOMBRERO} fill={TINTA} />
      <circle cx="200" cy="200" r="98" fill="none" stroke="#e3262e" stroke-width="14" />
      <circle cx="200" cy="200" r="16" fill="#e3262e" stroke={TINTA} stroke-width="5" />
      {/* La pluma apunta hacia abajo, al nombre de quien empieza. */}
      <path
        d="M200 288 C166 316 170 362 200 398 C230 362 234 316 200 288Z"
        fill="#ffcf0d" stroke={TINTA} stroke-width="7" stroke-linejoin="round"
      />
      <path d="M200 290V384M200 330l-14-12M200 330l14-12M200 354l-12-11M200 354l12-11"
        stroke={TINTA} stroke-width="5" stroke-linecap="round" />
    </svg>
  )
}

export function Marimonda() {
  return (
    <svg class="marimonda" viewBox="-16 0 432 420" aria-hidden="true">
      <g stroke={TINTA} stroke-width="9" stroke-linejoin="round" stroke-linecap="round">
        <circle cx="56" cy="190" r="66" fill="#00b3a4" />
        <circle cx="344" cy="190" r="66" fill="#ffcf0d" />
        <circle cx="42" cy="190" r="30" fill="#ffcf0d" />
        <circle cx="358" cy="190" r="30" fill="#00b3a4" />
        <path d="M200 14C304 14 334 104 330 208 326 330 274 406 200 406Z" fill="#ff6a13" />
        <path d="M200 14C96 14 66 104 70 208 74 330 126 406 200 406Z" fill="#0b4fd8" />
        {/* costura del trapo */}
        <path d="M200 34V92M190 46h20M190 64h20M190 82h20" fill="none" stroke-width="6" />
        <ellipse cx="200" cy="320" rx="88" ry="52" fill="#e3262e" />
        <ellipse cx="200" cy="320" rx="58" ry="25" fill={TINTA} />
        <ellipse cx="138" cy="168" rx="50" ry="56" fill="#fffdf4" />
        <ellipse cx="262" cy="168" rx="50" ry="56" fill="#fffdf4" />
      </g>
      <g fill={TINTA}>
        <ellipse cx="140" cy="170" rx="30" ry="35" />
        <ellipse cx="260" cy="170" rx="30" ry="35" />
      </g>
      <g class="ojos" fill="#b7e021">
        <circle cx="150" cy="176" r="12" />
        <circle cx="270" cy="176" r="12" />
      </g>
      <g fill="none" stroke-linecap="round">
        <path d="M200 176C196 232 184 276 214 312 232 332 252 334 262 326" stroke={TINTA} stroke-width="62" />
        <path d="M200 176C196 232 184 276 214 312 232 332 252 334 262 326" stroke="#ff3d8b" stroke-width="44" />
        <path d="M180 212h34M177 244h34M184 276l32-6" stroke={TINTA} stroke-width="6" />
      </g>
    </svg>
  )
}

const CONOS = ['#ffcf0d', '#ff3d8b', '#00b3a4', '#ff6a13', '#b7e021', '#e3262e']

export function Parlante({ numero }: { numero: number }) {
  return (
    <svg class="parlante" viewBox="0 0 100 100" aria-hidden="true">
      <circle cx="50" cy="50" r="48" fill="#fffdf4" />
      <circle cx="50" cy="50" r="43" fill={TINTA} />
      <circle cx="50" cy="50" r="39" fill={CONOS[(numero - 1) % CONOS.length]} />
      <g fill="none" stroke={TINTA} stroke-width="2.5">
        <circle cx="50" cy="50" r="33" />
        <circle cx="50" cy="50" r="27" />
      </g>
      <circle cx="50" cy="50" r="20" fill={TINTA} />
      <text x="50" y="58" text-anchor="middle" font-size="23" fill="#fffdf4">{numero}</text>
    </svg>
  )
}

/** Franja tejida del sombrero vueltiao, para rematar los bordes. */
export function Franja() {
  const celda = (pinta: Pinta, dy: number, alto: number) =>
    trazo(pinta.map(([x, y]) => `${(x * 20).toFixed(1)} ${(dy + y * alto).toFixed(1)}`))
  return (
    <svg class="franja" aria-hidden="true">
      <defs>
        <pattern id="pintas" width="20" height="36" patternUnits="userSpaceOnUse">
          <rect width="20" height="36" fill={PALMA} />
          <path d={`M0 0H20V4H0ZM0 32H20V36H0Z${celda(DIENTE, 4, 7)}${celda(ROMBO, 12, 12)}${celda([[0, 1], [1, 1], [0.5, 0]], 25, 7)}`} fill={TINTA} />
        </pattern>
      </defs>
      <rect width="100%" height="36" fill="url(#pintas)" />
    </svg>
  )
}
