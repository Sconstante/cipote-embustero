import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  ESTADO_INICIAL, alternarSenalado, avanzarReparto, cambiarConfig, cartaDe, empezarRonda,
  destapar, ganaElGrupo, irAVotar, maxEmbusteros, nombresVisibles, puedeEmpezar, restaurar,
  type Baraja, type Estado,
} from '../src/juego.ts'
import palabras from '../src/palabras.json' with { type: 'json' }

const BARAJA: Baraja = { Comida: ['Butifarra', 'Suero'], Verbos: ['Bailar'], Animales: ['Burro'] }

const conJugadores = (n: number, embusteros = 1): Estado =>
  cambiarConfig(ESTADO_INICIAL, { jugadores: Array<string>(n).fill(''), embusteros })

const enRonda = (e: Estado) => {
  assert.ok(e.ronda)
  return e.ronda
}

test('reparte exactamente N embusteros distintos y le puede tocar a cualquiera', () => {
  const salieron = new Set<number>()
  for (let i = 0; i < 500; i++) {
    const { embusteros } = enRonda(empezarRonda(conJugadores(7, 3), BARAJA))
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
    const r = enRonda(empezarRonda(conJugadores(4), BARAJA))
    empiezan.add(r.empieza)
    empezoEmbustero ||= r.embusteros.includes(r.empieza)
  }
  assert.equal(empiezan.size, 4)
  assert.ok(empezoEmbustero)
})

test('no empieza con menos de 3 jugadores ni sin categorías', () => {
  const sinCategorias = cambiarConfig(conJugadores(4), { excluidas: Object.keys(BARAJA) })
  assert.equal(puedeEmpezar(sinCategorias.config, BARAJA), false)
  assert.equal(empezarRonda(sinCategorias, BARAJA), sinCategorias)
  assert.equal(puedeEmpezar(conJugadores(3).config, BARAJA), true)
  assert.equal(conJugadores(1).config.jugadores.length, 3)
})

test('al quitar jugadores se ajustan los embusteros', () => {
  assert.equal(maxEmbusteros(3), 1)
  assert.equal(maxEmbusteros(10), 8)
  const diez = conJugadores(10, 8)
  assert.equal(diez.config.embusteros, 8)
  const cuatro = cambiarConfig(diez, { jugadores: diez.config.jugadores.slice(0, 4) })
  assert.equal(cuatro.config.embusteros, 2)
  assert.equal(cambiarConfig(cuatro, { embusteros: 0 }).config.embusteros, 1)
})

test('el embustero nunca recibe la palabra y ve la categoría solo con la pista activa', () => {
  for (const pista of [true, false]) {
    const e = empezarRonda(cambiarConfig(conJugadores(5, 2), { pista }), BARAJA)
    const r = enRonda(e)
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
      e = empezarRonda(e, BARAJA)
      salieron.push(enRonda(e).palabra)
    }
    assert.deepEqual(salieron.sort(), ['Bailar', 'Butifarra', 'Suero'])
  }
})

test('al agotarse una categoría no se olvida lo que ya salió en las otras', () => {
  let e = empezarRonda(cambiarConfig(conJugadores(3), { excluidas: ['Comida', 'Animales'] }), BARAJA)
  e = cambiarConfig(e, { excluidas: ['Comida', 'Verbos'] })
  e = empezarRonda(empezarRonda(e, BARAJA), BARAJA)
  assert.ok(e.usadas.includes('Bailar'))
})

test('el reparto pasa por todos y termina en la ronda', () => {
  let e = empezarRonda(conJugadores(4), BARAJA)
  for (let turno = 0; turno < 4; turno++) {
    assert.deepEqual(e.fase, { tipo: 'reparto', turno })
    e = avanzarReparto(e)
  }
  assert.deepEqual(e.fase, { tipo: 'ronda' })
})

test('se señalan como máximo tantos como embusteros y solo se destapa al completar', () => {
  let e = irAVotar({ ...empezarRonda(conJugadores(6, 2), BARAJA), fase: { tipo: 'ronda' } })
  e = alternarSenalado(e, 0)
  assert.equal(destapar(e), e)
  e = alternarSenalado(alternarSenalado(e, 1), 2)
  assert.deepEqual(e.fase, { tipo: 'voto', senalados: [0, 1] })
  e = alternarSenalado(alternarSenalado(e, 0), 2)
  assert.deepEqual(destapar(e).fase, { tipo: 'final', senalados: [1, 2] })
})

test('con un solo embustero, tocar otro nombre cambia el señalado', () => {
  let e = irAVotar({ ...empezarRonda(conJugadores(4), BARAJA), fase: { tipo: 'ronda' } })
  e = alternarSenalado(alternarSenalado(e, 0), 3)
  assert.deepEqual(e.fase, { tipo: 'voto', senalados: [3] })
})

test('el grupo gana solo si señaló a todos los embusteros', () => {
  const ronda = { ...enRonda(empezarRonda(conJugadores(6, 2), BARAJA)), embusteros: [4, 1] }
  assert.equal(ganaElGrupo(ronda, [1, 4]), true)
  assert.equal(ganaElGrupo(ronda, [1, 2]), false)
  assert.equal(ganaElGrupo(ronda, [0, 2]), false)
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
  const repartiendo = empezarRonda(conJugadores(4), BARAJA)
  const votando = alternarSenalado(irAVotar({ ...repartiendo, fase: { tipo: 'ronda' } }), 2)
  const fases: Estado[] = [
    ESTADO_INICIAL, conJugadores(5, 3), repartiendo, avanzarReparto(repartiendo),
    { ...repartiendo, fase: { tipo: 'repaso', quien: null } },
    { ...repartiendo, fase: { tipo: 'repaso', quien: 3 } },
    votando, destapar(votando),
  ]
  for (const e of fases) assert.deepEqual(restaurar(JSON.stringify(e)), e)
})

test('un guardado dañado o viejo no rompe el arranque', () => {
  const buena = empezarRonda(conJugadores(4), BARAJA)
  for (const crudo of [null, '', '{', 'null', '7', '[]', '{}', '{"config":{}}', '{"config":{"jugadores":[1]}}']) {
    assert.deepEqual(restaurar(crudo), ESTADO_INICIAL)
  }
  const rotas: unknown[] = [
    { ...buena, ronda: null },
    { ...buena, fase: { tipo: 'reparto', turno: 99 } },
    { ...buena, fase: { tipo: 'inventada' } },
    { ...buena, fase: { tipo: 'final', senalados: 'x' } },
    { ...buena, fase: { tipo: 'final', senalados: [0, 1, 2] } },
    { ...buena, ronda: { ...buena.ronda, embusteros: [50] } },
    { ...buena, ronda: { ...buena.ronda, palabra: 5 } },
  ]
  for (const rota of rotas) {
    const e = restaurar(JSON.stringify(rota))
    assert.deepEqual(e.fase, { tipo: 'portada' })
    assert.equal(e.ronda, null)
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
