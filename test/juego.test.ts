import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  ESTADO_INICIAL, avanzarReparto, cambiarConfig, cartaDe, contarVotos, empezarPartida, ganaElGrupo,
  maxEmbusteros, nombresVisibles, puedeEmpezar, restaurar, sacar, seguir, senalar, terminada,
  vivos, votar, votarADedo, votarEnSecreto,
  type Baraja, type Estado,
} from '../src/juego.ts'
import palabras from '../src/palabras.json' with { type: 'json' }

const BARAJA: Baraja = { Comida: ['Butifarra', 'Suero'], Verbos: ['Bailar'], Animales: ['Burro'] }

const conJugadores = (n: number, embusteros = 1): Estado =>
  cambiarConfig(ESTADO_INICIAL, { jugadores: Array<string>(n).fill(''), embusteros })

const partidaDe = (e: Estado) => {
  assert.ok(e.partida)
  return e.partida
}

/** Partida ya repartida, con los embusteros que diga la prueba. */
const jugando = (n: number, embusteros: number[]): Estado => {
  const e = empezarPartida(conJugadores(n, embusteros.length), BARAJA)
  return { ...e, partida: { ...partidaDe(e), embusteros }, fase: { tipo: 'ronda' } }
}
const sacarADedo = (e: Estado, j: number) => sacar(senalar(votarADedo(e), j))
const votarTodos = (e: Estado, votos: number[]) => votos.reduce(votar, votarEnSecreto(e))

test('reparte exactamente N embusteros distintos y le puede tocar a cualquiera', () => {
  const salieron = new Set<number>()
  for (let i = 0; i < 500; i++) {
    const { embusteros } = partidaDe(empezarPartida(conJugadores(7, 3), BARAJA))
    assert.equal(embusteros.length, 3)
    assert.equal(new Set(embusteros).size, 3)
    embusteros.forEach((j) => salieron.add(j))
  }
  assert.deepEqual([...salieron].sort(), [0, 1, 2, 3, 4, 5, 6])
})

test('cualquiera puede empezar a hablar, también un embustero', () => {
  const empiezan = new Set<number>()
  let empezoEmbustero = false
  for (let i = 0; i < 500; i++) {
    const r = partidaDe(empezarPartida(conJugadores(4), BARAJA))
    empiezan.add(r.empieza)
    empezoEmbustero ||= r.embusteros.includes(r.empieza)
  }
  assert.equal(empiezan.size, 4)
  assert.ok(empezoEmbustero)
})

test('no empieza con menos de 3 jugadores ni sin categorías', () => {
  const sinCategorias = cambiarConfig(conJugadores(4), { excluidas: Object.keys(BARAJA) })
  assert.equal(puedeEmpezar(sinCategorias.config, BARAJA), false)
  assert.equal(empezarPartida(sinCategorias, BARAJA), sinCategorias)
  assert.equal(puedeEmpezar(conJugadores(3).config, BARAJA), true)
  assert.equal(conJugadores(1).config.jugadores.length, 3)
})

test('al quitar jugadores se ajustan los embusteros', () => {
  assert.equal(maxEmbusteros(3), 1)
  assert.equal(maxEmbusteros(4), 1)
  assert.equal(maxEmbusteros(5), 2)
  assert.equal(maxEmbusteros(10), 4)
  const diez = conJugadores(10, 4)
  assert.equal(diez.config.embusteros, 4)
  const seis = cambiarConfig(diez, { jugadores: diez.config.jugadores.slice(0, 6) })
  assert.equal(seis.config.embusteros, 2)
  assert.equal(cambiarConfig(seis, { embusteros: 0 }).config.embusteros, 1)
})

test('el embustero nunca recibe la palabra y ve la categoría solo con la pista activa', () => {
  for (const pista of [true, false]) {
    const e = empezarPartida(cambiarConfig(conJugadores(5, 2), { pista }), BARAJA)
    const r = partidaDe(e)
    r.nombres.forEach((_, j) => {
      const carta = cartaDe(r, j)
      if (r.embusteros.includes(j)) {
        assert.deepEqual(carta, { embustero: true, pista: pista ? r.categoria : null })
        assert.ok(!JSON.stringify(carta).includes(r.palabra))
      } else {
        assert.deepEqual(carta, { embustero: false, palabra: r.palabra, categoria: r.categoria })
      }
    })
  }
})

test('la palabra sale de las categorías elegidas y no se repite hasta agotarlas', () => {
  let e = cambiarConfig(conJugadores(3), { excluidas: ['Animales'] })
  for (let vuelta = 0; vuelta < 5; vuelta++) {
    const salieron: string[] = []
    for (let i = 0; i < 3; i++) {
      e = empezarPartida(e, BARAJA)
      salieron.push(partidaDe(e).palabra)
    }
    assert.deepEqual(salieron.sort(), ['Bailar', 'Butifarra', 'Suero'])
  }
})

test('al agotarse una categoría no se olvida lo que ya salió en las otras', () => {
  let e = empezarPartida(cambiarConfig(conJugadores(3), { excluidas: ['Comida', 'Animales'] }), BARAJA)
  e = cambiarConfig(e, { excluidas: ['Comida', 'Verbos'] })
  e = empezarPartida(empezarPartida(e, BARAJA), BARAJA)
  assert.ok(e.usadas.includes('Bailar'))
})

test('el reparto pasa por todos y termina en la primera ronda', () => {
  let e = empezarPartida(conJugadores(4), BARAJA)
  for (let turno = 0; turno < 4; turno++) {
    assert.deepEqual(e.fase, { tipo: 'reparto', turno })
    e = avanzarReparto(e)
  }
  assert.deepEqual(e.fase, { tipo: 'ronda' })
})

test('ninguna partida arranca ya terminada', () => {
  for (let n = 3; n <= 20; n++) {
    assert.equal(terminada(partidaDe(empezarPartida(conJugadores(n, maxEmbusteros(n)), BARAJA))), false)
  }
})

test('a dedo sale el señalado, y sin señalar a nadie no sale nadie', () => {
  const votando = votarADedo(jugando(5, [4]))
  assert.equal(sacar(votando), votando)
  const e = sacar(senalar(senalar(votando, 0), 2))
  assert.deepEqual(partidaDe(e).fuera, [2])
  assert.deepEqual(e.fase, { tipo: 'salida', votos: [] })
})

test('en secreto vota cada jugador que sigue, nadie por sí mismo ni por quien ya salió', () => {
  let e = votarEnSecreto(seguir(sacarADedo(jugando(5, [4]), 0)))
  assert.equal(votar(e, 1), e, 'vota el jugador 1')
  assert.equal(votar(e, 0), e, 'el 0 ya salió')
  e = votar(e, 2)
  assert.equal(contarVotos(e), e, 'faltan votos')
  e = [3, 2, 2].reduce(votar, e)
  assert.equal(votar(e, 1), e, 'ya votaron todos')
  e = contarVotos(e)
  assert.deepEqual(partidaDe(e).fuera, [0, 2])
  assert.deepEqual(e.fase, { tipo: 'salida', votos: [2, 3, 2, 2] })
})

test('si el voto secreto empata, se decide a dedo solo entre los empatados', () => {
  const e = contarVotos(votarTodos(jugando(5, [4]), [1, 4, 4, 1, 0]))
  assert.deepEqual(partidaDe(e).fuera, [])
  assert.deepEqual(e.fase, { tipo: 'voto', candidatos: [1, 4], senalado: null, desempate: true })
  assert.equal(senalar(e, 0), e)
  assert.deepEqual(partidaDe(sacar(senalar(e, 4))).fuera, [4])
})

test('un empate entre todos los que siguen también se avisa como empate', () => {
  const e = contarVotos(votarTodos(jugando(3, [2]), [1, 2, 0]))
  assert.deepEqual(e.fase, { tipo: 'voto', candidatos: [0, 1, 2], senalado: null, desempate: true })
  assert.deepEqual(votarADedo(e).fase, { tipo: 'voto', candidatos: [0, 1, 2], senalado: null, desempate: false })
})

test('sale uno por ronda y siempre abre alguien que sigue', () => {
  for (let i = 0; i < 100; i++) {
    const e = seguir(sacarADedo(seguir(sacarADedo(jugando(7, [6]), 0)), 3))
    assert.deepEqual(e.fase, { tipo: 'ronda' })
    assert.deepEqual(vivos(partidaDe(e)), [1, 2, 4, 5, 6])
    assert.ok(vivos(partidaDe(e)).includes(partidaDe(e).empieza))
  }
})

test('el grupo gana cuando saca al último embustero', () => {
  let e = sacarADedo(jugando(6, [1, 4]), 1)
  assert.equal(terminada(partidaDe(e)), false)
  e = sacarADedo(seguir(e), 4)
  assert.equal(ganaElGrupo(partidaDe(e)), true)
  assert.deepEqual(seguir(e).fase, { tipo: 'final' })
})

test('ganan los embusteros cuando quedan tantos como los demás', () => {
  let e = sacarADedo(jugando(6, [1, 4]), 0)
  assert.equal(terminada(partidaDe(e)), false, 'quedan 2 contra 3')
  e = sacarADedo(seguir(e), 2)
  assert.equal(terminada(partidaDe(e)), true, 'quedan 2 contra 2')
  assert.equal(ganaElGrupo(partidaDe(e)), false)
  assert.deepEqual(seguir(e).fase, { tipo: 'final' })
})

test('nombres vacíos usan Jugador N y los repetidos se distinguen', () => {
  assert.deepEqual(
    nombresVisibles(['', ' Ana ', 'ana', 'Ana 2', 'Jugador 1']),
    ['Jugador 1', 'Ana', 'ana 2', 'Ana 2 2', 'Jugador 1 2'],
  )
})

test('quien no puso nombre conserva el número de su puesto', () => {
  assert.deepEqual(nombresVisibles(['Jugador 2', '', 'jugador 2']), ['Jugador 2 2', 'Jugador 2', 'jugador 2 3'])
})

test('un guardado válido se recupera igual, en cualquier fase', () => {
  const repartiendo = empezarPartida(conJugadores(4), BARAJA)
  const ronda = jugando(4, [3])
  const fases: Estado[] = [
    ESTADO_INICIAL, conJugadores(5, 2), repartiendo, avanzarReparto(repartiendo),
    { ...ronda, fase: { tipo: 'repaso', quien: null } },
    { ...ronda, fase: { tipo: 'repaso', quien: 3 } },
    votarADedo(ronda), senalar(votarADedo(ronda), 2), votar(votarEnSecreto(ronda), 2),
    votarTodos(ronda, [1, 0, 0, 1]), contarVotos(votarTodos(ronda, [1, 0, 0, 1])),
    contarVotos(votarTodos(ronda, [1, 0, 0, 0])), sacarADedo(ronda, 3), seguir(sacarADedo(ronda, 0)),
    seguir(sacarADedo(ronda, 3)),
  ]
  for (const e of fases) assert.deepEqual(restaurar(JSON.stringify(e)), e)
})

test('un guardado dañado o viejo no rompe el arranque', () => {
  const buena = empezarPartida(conJugadores(4), BARAJA)
  for (const crudo of [null, '', '{', 'null', '7', '[]', '{}', '{"config":{}}', '{"config":{"jugadores":[1]}}']) {
    assert.deepEqual(restaurar(crudo), ESTADO_INICIAL)
  }
  const rotas: unknown[] = [
    { ...buena, partida: null },
    { ...buena, fase: { tipo: 'reparto', turno: 99 } },
    { ...buena, fase: { tipo: 'inventada' } },
    { ...buena, fase: { tipo: 'final' } },
    { ...buena, fase: { tipo: 'salida', votos: [] } },
    { ...buena, fase: { tipo: 'urna', votos: 'x' } },
    { ...buena, fase: { tipo: 'urna', votos: [0] } },
    { ...buena, fase: { tipo: 'urna', votos: [1, 0, 0, 0, 0] } },
    { ...buena, fase: { tipo: 'voto', candidatos: [], senalado: null, desempate: false } },
    { ...buena, fase: { tipo: 'voto', candidatos: [0, 1], senalado: 2, desempate: true } },
    { ...buena, partida: { ...buena.partida, embusteros: [50] } },
    { ...buena, partida: { ...buena.partida, palabra: 5 } },
    { ...buena, partida: { ...buena.partida, fuera: undefined } },
    { ...buena, partida: { ...buena.partida, embusteros: [3], fuera: [3] }, fase: { tipo: 'ronda' } },
    { ...buena, partida: { ...buena.partida, embusteros: [3], fuera: [0], empieza: 0 }, fase: { tipo: 'ronda' } },
  ]
  for (const rota of rotas) {
    const e = restaurar(JSON.stringify(rota))
    assert.deepEqual(e.fase, { tipo: 'portada' })
    assert.equal(e.partida, null)
    assert.deepEqual(e.config, buena.config)
  }
})

test('las palabras no se repiten, no están vacías y cada categoría da para rato', () => {
  const vistas = new Map<string, string>()
  for (const [categoria, lista] of Object.entries(palabras)) {
    assert.ok(lista.length >= 35, `${categoria} tiene ${lista.length}`)
    for (const palabra of lista) {
      assert.equal(palabra, palabra.trim())
      assert.ok(palabra)
      const clave = palabra.toLowerCase()
      assert.equal(vistas.get(clave), undefined, `"${palabra}" repetida en ${categoria}`)
      vistas.set(clave, categoria)
    }
  }
})
