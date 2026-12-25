/** Reglas del juego: funciones puras, sin pantalla ni navegador. */

/** Categoría → palabras. */
export type Baraja = Record<string, string[]>

export type Config = {
  /** Lo que escribió cada quien; vacío si no puso nombre. */
  jugadores: string[]
  embusteros: number
  pista: boolean
  /** Se guardan las quitadas y no las elegidas: así una categoría nueva entra activa. */
  excluidas: string[]
}

/** Una palabra y varias rondas: en cada una sale un jugador. Las personas son posiciones en `nombres`. */
export type Partida = {
  palabra: string
  categoria: string
  nombres: string[]
  embusteros: number[]
  /** Quién abre la ronda en curso. */
  empieza: number
  pista: boolean
  /** Los que ya salieron, en orden. */
  fuera: number[]
}

export type Fase =
  | { tipo: 'portada' }
  | { tipo: 'config' }
  | { tipo: 'reparto'; turno: number }
  | { tipo: 'ronda' }
  | { tipo: 'repaso'; quien: number | null }
  | { tipo: 'voto'; candidatos: number[]; senalado: number | null; desempate: boolean }
  /** Voto secreto: `votos[i]` es el de la persona i entre las que siguen. */
  | { tipo: 'urna'; votos: number[] }
  /** Acaba de salir el último de `fuera`; sin votos si fue a dedo. */
  | { tipo: 'salida'; votos: number[] }
  | { tipo: 'final' }

export type Estado = { config: Config; usadas: string[]; partida: Partida | null; fase: Fase }

export type Carta =
  | { embustero: true; pista: string | null }
  | { embustero: false; palabra: string; categoria: string }

export const MIN_JUGADORES = 3

export const ESTADO_INICIAL: Estado = {
  config: { jugadores: ['', '', '', '', ''], embusteros: 1, pista: true, excluidas: [] },
  usadas: [],
  partida: null,
  fase: { tipo: 'portada' },
}

/** Menos de la mitad: si empezaran tantos como los demás, ya habrían ganado. */
export const maxEmbusteros = (jugadores: number) => Math.ceil(jugadores / 2) - 1

export function cambiarConfig(e: Estado, cambio: Partial<Config>): Estado {
  const config = { ...e.config, ...cambio }
  const jugadores = [...config.jugadores]
  while (jugadores.length < MIN_JUGADORES) jugadores.push('')
  const embusteros = Math.min(Math.max(config.embusteros, 1), maxEmbusteros(jugadores.length))
  return { ...e, config: { ...config, jugadores, embusteros } }
}

export const categoriasActivas = (config: Config, baraja: Baraja) =>
  Object.keys(baraja).filter((c) => !config.excluidas.includes(c))

export const puedeEmpezar = (config: Config, baraja: Baraja) =>
  config.jugadores.length >= MIN_JUGADORES && categoriasActivas(config, baraja).length > 0

export function nombresVisibles(jugadores: string[]): string[] {
  const porPuesto = (i: number) => `Jugador ${i + 1}`
  // Los puestos sin nombre se apartan primero: nadie más puede quedarse con su "Jugador N".
  const tomados = new Set(jugadores.flatMap((j, i) => (j.trim() ? [] : porPuesto(i).toLowerCase())))
  return jugadores.map((escrito, i) => {
    const base = escrito.trim()
    if (!base) return porPuesto(i)
    let nombre = base
    for (let n = 2; tomados.has(nombre.toLowerCase()); n++) nombre = `${base} ${n}`
    tomados.add(nombre.toLowerCase())
    return nombre
  })
}

const alAzar = (n: number) => Math.floor(Math.random() * n)

function sortear(cuantos: number, total: number): number[] {
  const quedan = Array.from({ length: total }, (_, i) => i)
  return Array.from({ length: cuantos }, () => quedan.splice(alAzar(quedan.length), 1)[0]!)
}

export function empezarPartida(e: Estado, baraja: Baraja): Estado {
  if (!puedeEmpezar(e.config, baraja)) return e

  const todas = categoriasActivas(e.config, baraja).flatMap((categoria) =>
    baraja[categoria]!.map((palabra) => ({ palabra, categoria })),
  )
  let usadas = e.usadas
  let libres = todas.filter((c) => !usadas.includes(c.palabra))
  if (libres.length === 0) {
    usadas = usadas.filter((u) => !todas.some((c) => c.palabra === u))
    libres = todas.length > 1 ? todas.filter((c) => c.palabra !== e.partida?.palabra) : todas
  }
  const elegida = libres[alAzar(libres.length)]!
  const nombres = nombresVisibles(e.config.jugadores)

  return {
    ...e,
    usadas: [...usadas, elegida.palabra],
    partida: {
      ...elegida,
      nombres,
      embusteros: sortear(e.config.embusteros, nombres.length),
      empieza: alAzar(nombres.length),
      pista: e.config.pista,
      fuera: [],
    },
    fase: { tipo: 'reparto', turno: 0 },
  }
}

export const cartaDe = (p: Partida, jugador: number): Carta =>
  p.embusteros.includes(jugador)
    ? { embustero: true, pista: p.pista ? p.categoria : null }
    : { embustero: false, palabra: p.palabra, categoria: p.categoria }

export function avanzarReparto(e: Estado): Estado {
  if (e.fase.tipo !== 'reparto' || !e.partida) return e
  const turno = e.fase.turno + 1
  return { ...e, fase: turno < e.partida.nombres.length ? { tipo: 'reparto', turno } : { tipo: 'ronda' } }
}

export const vivos = (p: Partida) => p.nombres.map((_, j) => j).filter((j) => !p.fuera.includes(j))

export const embusterosVivos = (p: Partida) => p.embusteros.filter((j) => !p.fuera.includes(j))

export const ganaElGrupo = (p: Partida) => embusterosVivos(p).length === 0

export const terminada = (p: Partida) =>
  ganaElGrupo(p) || embusterosVivos(p).length >= vivos(p).length / 2

export const votarADedo = (e: Estado): Estado =>
  e.partida ? { ...e, fase: { tipo: 'voto', candidatos: vivos(e.partida), senalado: null, desempate: false } } : e

export const votarEnSecreto = (e: Estado): Estado => ({ ...e, fase: { tipo: 'urna', votos: [] } })

export function senalar(e: Estado, jugador: number): Estado {
  if (e.fase.tipo !== 'voto' || !e.fase.candidatos.includes(jugador)) return e
  return { ...e, fase: { ...e.fase, senalado: jugador } }
}

const conSalida = (e: Estado, partida: Partida, jugador: number, votos: number[]): Estado => ({
  ...e,
  partida: { ...partida, fuera: [...partida.fuera, jugador] },
  fase: { tipo: 'salida', votos },
})

export function sacar(e: Estado): Estado {
  if (e.fase.tipo !== 'voto' || e.fase.senalado === null || !e.partida) return e
  return conSalida(e, e.partida, e.fase.senalado, [])
}

/** Vota la siguiente persona de la fila. */
export function votar(e: Estado, jugador: number): Estado {
  if (e.fase.tipo !== 'urna' || !e.partida) return e
  const votos = [...e.fase.votos, jugador]
  return sonVotos(votos, vivos(e.partida)) ? { ...e, fase: { tipo: 'urna', votos } } : e
}

/** Votos de cada persona, de más a menos. */
export function conteo(votos: number[]): { jugador: number; cuantos: number }[] {
  return [...new Set(votos)]
    .map((jugador) => ({ jugador, cuantos: votos.filter((v) => v === jugador).length }))
    .sort((a, b) => b.cuantos - a.cuantos || a.jugador - b.jugador)
}

export function contarVotos(e: Estado): Estado {
  if (e.fase.tipo !== 'urna' || !e.partida) return e
  const { votos } = e.fase
  if (votos.length !== vivos(e.partida).length) return e
  const cuenta = conteo(votos)
  const punteros = cuenta.filter((c) => c.cuantos === cuenta[0]!.cuantos).map((c) => c.jugador)
  return punteros.length === 1
    ? conSalida(e, e.partida, punteros[0]!, votos)
    : { ...e, fase: { tipo: 'voto', candidatos: punteros, senalado: null, desempate: true } }
}

export function seguir(e: Estado): Estado {
  if (e.fase.tipo !== 'salida' || !e.partida) return e
  if (terminada(e.partida)) return { ...e, fase: { tipo: 'final' } }
  const quedan = vivos(e.partida)
  return { ...e, partida: { ...e.partida, empieza: quedan[alAzar(quedan.length)]! }, fase: { tipo: 'ronda' } }
}

/** Nadie vota por sí mismo ni por quien ya salió, y no hay más votos que votantes. */
const sonVotos = (x: unknown, votantes: number[]): x is number[] =>
  Array.isArray(x) && x.length <= votantes.length && x.every((v, i) => votantes.includes(v) && v !== votantes[i])

// --- Recuperar lo guardado en el celular: puede venir dañado o de otra versión ---

const esObjeto = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null
const sonTextos = (x: unknown): x is string[] =>
  Array.isArray(x) && x.every((t) => typeof t === 'string')

function leerConfig(x: unknown): Config | null {
  if (!esObjeto(x)) return null
  const { jugadores, embusteros, pista, excluidas } = x
  if (!sonTextos(jugadores) || !sonTextos(excluidas)) return null
  if (!Number.isInteger(embusteros) || typeof pista !== 'boolean') return null
  return { jugadores, embusteros: embusteros as number, pista, excluidas }
}

function leerPartida(x: unknown): Partida | null {
  if (!esObjeto(x)) return null
  const { palabra, categoria, nombres, embusteros, empieza, pista, fuera } = x
  if (typeof palabra !== 'string' || typeof categoria !== 'string') return null
  if (!sonTextos(nombres) || typeof pista !== 'boolean') return null
  if (!sonPosiciones(embusteros, nombres.length) || embusteros.length === 0) return null
  if (!esPosicion(empieza, nombres.length) || !sonPosiciones(fuera, nombres.length)) return null
  return { palabra, categoria, nombres, embusteros, empieza, pista, fuera }
}

const esPosicion = (x: unknown, total: number): x is number =>
  Number.isInteger(x) && (x as number) >= 0 && (x as number) < total
const sonPosiciones = (x: unknown, total: number): x is number[] =>
  Array.isArray(x) && x.every((j) => esPosicion(j, total)) && new Set(x).size === x.length

function leerFase(x: unknown, partida: Partida | null): Fase | null {
  if (!esObjeto(x)) return null
  if (x.tipo === 'portada' || x.tipo === 'config') return { tipo: x.tipo }
  if (!partida) return null
  const quedan = vivos(partida)
  const sigue = (j: unknown): j is number => quedan.some((v) => v === j)

  if (x.tipo === 'final') return terminada(partida) ? { tipo: 'final' } : null
  if (x.tipo === 'salida') {
    // El que acaba de salir también votó.
    const votantes = vivos({ ...partida, fuera: partida.fuera.slice(0, -1) })
    return partida.fuera.length > 0 && sonVotos(x.votos, votantes) ? { tipo: 'salida', votos: x.votos } : null
  }
  if (terminada(partida) || !sigue(partida.empieza)) return null
  switch (x.tipo) {
    case 'ronda':
      return { tipo: 'ronda' }
    case 'reparto':
      return partida.fuera.length === 0 && sigue(x.turno) ? { tipo: 'reparto', turno: x.turno } : null
    case 'repaso':
      return x.quien === null || sigue(x.quien) ? { tipo: 'repaso', quien: x.quien } : null
    case 'voto': {
      const { candidatos, senalado, desempate } = x
      if (!Array.isArray(candidatos) || candidatos.length === 0 || !candidatos.every(sigue)) return null
      if (typeof desempate !== 'boolean') return null
      return senalado === null || candidatos.some((j) => j === senalado)
        ? { tipo: 'voto', candidatos, senalado: senalado as number | null, desempate }
        : null
    }
    case 'urna':
      return sonVotos(x.votos, quedan) ? { tipo: 'urna', votos: x.votos } : null
    default:
      return null
  }
}

export function restaurar(crudo: string | null): Estado {
  let x: unknown
  try {
    x = JSON.parse(crudo ?? 'null')
  } catch {
    return ESTADO_INICIAL
  }
  const config = esObjeto(x) ? leerConfig(x.config) : null
  if (!esObjeto(x) || !config) return ESTADO_INICIAL

  const base = cambiarConfig({ ...ESTADO_INICIAL, usadas: sonTextos(x.usadas) ? x.usadas : [] }, config)
  const partida = leerPartida(x.partida)
  const fase = leerFase(x.fase, partida)
  return fase ? { ...base, partida, fase } : base
}
