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

export type Ronda = {
  palabra: string
  categoria: string
  nombres: string[]
  /** Posiciones en `nombres`. */
  embusteros: number[]
  empieza: number
  pista: boolean
}

export type Fase =
  | { tipo: 'portada' }
  | { tipo: 'config' }
  | { tipo: 'reparto'; turno: number }
  | { tipo: 'ronda' }
  | { tipo: 'repaso'; quien: number | null }
  | { tipo: 'voto'; senalados: number[] }
  | { tipo: 'final'; senalados: number[] }

export type Estado = { config: Config; usadas: string[]; ronda: Ronda | null; fase: Fase }

export type Carta =
  | { embustero: true; pista: string | null }
  | { embustero: false; palabra: string; categoria: string }

export const MIN_JUGADORES = 3

export const ESTADO_INICIAL: Estado = {
  config: { jugadores: ['', '', '', '', ''], embusteros: 1, pista: true, excluidas: [] },
  usadas: [],
  ronda: null,
  fase: { tipo: 'portada' },
}

/** Al menos dos personas deben saber la palabra. */
export const maxEmbusteros = (jugadores: number) => jugadores - 2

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

export function empezarRonda(e: Estado, baraja: Baraja): Estado {
  if (!puedeEmpezar(e.config, baraja)) return e

  const todas = categoriasActivas(e.config, baraja).flatMap((categoria) =>
    baraja[categoria]!.map((palabra) => ({ palabra, categoria })),
  )
  let usadas = e.usadas
  let libres = todas.filter((c) => !usadas.includes(c.palabra))
  if (libres.length === 0) {
    usadas = usadas.filter((u) => !todas.some((c) => c.palabra === u))
    libres = todas.length > 1 ? todas.filter((c) => c.palabra !== e.ronda?.palabra) : todas
  }
  const elegida = libres[alAzar(libres.length)]!
  const nombres = nombresVisibles(e.config.jugadores)

  return {
    ...e,
    usadas: [...usadas, elegida.palabra],
    ronda: {
      ...elegida,
      nombres,
      embusteros: sortear(e.config.embusteros, nombres.length),
      empieza: alAzar(nombres.length),
      pista: e.config.pista,
    },
    fase: { tipo: 'reparto', turno: 0 },
  }
}

export const cartaDe = (r: Ronda, jugador: number): Carta =>
  r.embusteros.includes(jugador)
    ? { embustero: true, pista: r.pista ? r.categoria : null }
    : { embustero: false, palabra: r.palabra, categoria: r.categoria }

export function avanzarReparto(e: Estado): Estado {
  if (e.fase.tipo !== 'reparto' || !e.ronda) return e
  const turno = e.fase.turno + 1
  return { ...e, fase: turno < e.ronda.nombres.length ? { tipo: 'reparto', turno } : { tipo: 'ronda' } }
}

export const irAVotar = (e: Estado): Estado => ({ ...e, fase: { tipo: 'voto', senalados: [] } })

export function alternarSenalado(e: Estado, jugador: number): Estado {
  if (e.fase.tipo !== 'voto' || !e.ronda) return e
  const { senalados } = e.fase
  const cupo = e.ronda.embusteros.length
  let nuevos: number[]
  if (senalados.includes(jugador)) nuevos = senalados.filter((j) => j !== jugador)
  else if (cupo === 1) nuevos = [jugador]
  else if (senalados.length < cupo) nuevos = [...senalados, jugador]
  else return e
  return { ...e, fase: { tipo: 'voto', senalados: nuevos } }
}

export function destapar(e: Estado): Estado {
  if (e.fase.tipo !== 'voto' || e.fase.senalados.length !== e.ronda?.embusteros.length) return e
  return { ...e, fase: { tipo: 'final', senalados: e.fase.senalados } }
}

export const ganaElGrupo = (r: Ronda, senalados: number[]) =>
  r.embusteros.every((j) => senalados.includes(j))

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

function leerRonda(x: unknown): Ronda | null {
  if (!esObjeto(x)) return null
  const { palabra, categoria, nombres, embusteros, empieza, pista } = x
  if (typeof palabra !== 'string' || typeof categoria !== 'string') return null
  if (!sonTextos(nombres) || typeof pista !== 'boolean') return null
  if (!sonPosiciones(embusteros, nombres.length) || embusteros.length === 0) return null
  if (!esPosicion(empieza, nombres.length)) return null
  return { palabra, categoria, nombres, embusteros, empieza, pista }
}

const esPosicion = (x: unknown, total: number): x is number =>
  Number.isInteger(x) && (x as number) >= 0 && (x as number) < total
const sonPosiciones = (x: unknown, total: number): x is number[] =>
  Array.isArray(x) && x.every((j) => esPosicion(j, total)) && new Set(x).size === x.length

function leerFase(x: unknown, ronda: Ronda | null): Fase | null {
  if (!esObjeto(x)) return null
  if (x.tipo === 'portada' || x.tipo === 'config') return { tipo: x.tipo }
  if (!ronda) return null
  const total = ronda.nombres.length
  switch (x.tipo) {
    case 'ronda':
      return { tipo: 'ronda' }
    case 'reparto':
      return esPosicion(x.turno, total) ? { tipo: 'reparto', turno: x.turno } : null
    case 'repaso':
      return x.quien === null || esPosicion(x.quien, total) ? { tipo: 'repaso', quien: x.quien } : null
    case 'voto':
      return sonPosiciones(x.senalados, total) && x.senalados.length <= ronda.embusteros.length
        ? { tipo: 'voto', senalados: x.senalados }
        : null
    case 'final':
      return sonPosiciones(x.senalados, total) && x.senalados.length === ronda.embusteros.length
        ? { tipo: 'final', senalados: x.senalados }
        : null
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
  const ronda = leerRonda(x.ronda)
  const fase = leerFase(x.fase, ronda)
  return fase ? { ...base, ronda, fase } : base
}
