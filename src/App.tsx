import type { ComponentChildren } from 'preact'
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks'
import { Franja, Marimonda, Parlante, Sombrero } from './arte.tsx'
import {
  MIN_JUGADORES, alternarSenalado, avanzarReparto, cambiarConfig, cartaDe, categoriasActivas,
  destapar, empezarRonda, ganaElGrupo, irAVotar, maxEmbusteros, puedeEmpezar,
  type Baraja, type Carta, type Config, type Estado, type Fase, type Ronda,
} from './juego.ts'
import palabras from './palabras.json'

const BARAJA: Baraja = palabras
const MS_DOBLE_TOQUE = 350

type Pasar = (cambio: (e: Estado) => Estado) => void
const irA = (fase: Fase) => (e: Estado): Estado => ({ ...e, fase })
const reemplazar = (lista: string[], i: number, valor: string) => lista.map((x, j) => (j === i ? valor : x))
const jugar = (e: Estado) => empezarRonda(e, BARAJA)

export function App({ inicial, guardar }: { inicial: Estado; guardar: (e: Estado) => void }) {
  const [estado, pasar] = useState(inicial)
  const { fase, ronda } = estado
  const pantalla =
    fase.tipo === 'reparto' ? `reparto-${fase.turno}`
    : fase.tipo === 'repaso' ? `repaso-${fase.quien}`
    : fase.tipo

  // Antes de pintar: si el sistema cierra la app justo después de un toque, ese toque ya quedó guardado.
  useLayoutEffect(() => guardar(estado), [estado])

  const primera = useRef(true)

  // Un doble toque no debe activar el botón que aparece en el mismo sitio de la pantalla siguiente.
  useLayoutEffect(() => {
    if (primera.current) return
    const frenar = (ev: MouseEvent) => {
      ev.stopPropagation()
      ev.preventDefault()
    }
    const soltar = () => removeEventListener('click', frenar, true)
    addEventListener('click', frenar, true)
    const t = setTimeout(soltar, MS_DOBLE_TOQUE)
    return () => {
      clearTimeout(t)
      soltar()
    }
  }, [pantalla])

  // Al cambiar de pantalla: arriba del todo y con el foco en el título, para lectores de pantalla.
  useEffect(() => {
    if (primera.current) {
      primera.current = false
      return
    }
    scrollTo(0, 0)
    document.querySelector<HTMLElement>('h1')?.focus({ preventScroll: true })
  }, [pantalla])

  if (fase.tipo === 'portada' || !ronda) {
    return fase.tipo === 'config'
      ? <Configurar config={estado.config} pasar={pasar} />
      : <Portada pasar={pasar} />
  }
  switch (fase.tipo) {
    case 'config':
      return <Configurar config={estado.config} pasar={pasar} />
    case 'reparto': {
      const siguiente = ronda.nombres[fase.turno + 1]
      return (
        <Pantalla fase="reparto" pasar={pasar}>
          <Reparto
            key={fase.turno}
            nombre={ronda.nombres[fase.turno]!}
            carta={cartaDe(ronda, fase.turno)}
            boton={siguiente ? 'Ya la vi, taparla' : 'Ya la vi, ¡a jugar!'}
            alTerminar={() => pasar(avanzarReparto)}
          />
          <p class="nota">Van {fase.turno + 1} de {ronda.nombres.length}</p>
        </Pantalla>
      )
    }
    case 'ronda':
      return <EnRonda ronda={ronda} pasar={pasar} />
    case 'repaso':
      return <Repaso ronda={ronda} quien={fase.quien} pasar={pasar} />
    case 'voto':
      return <Voto ronda={ronda} senalados={fase.senalados} pasar={pasar} />
    case 'final':
      return <Final ronda={ronda} senalados={fase.senalados} pasar={pasar} />
  }
}

function Pantalla({ fase, pasar, children }: { fase: string; pasar?: Pasar; children: ComponentChildren }) {
  const dialogo = useRef<HTMLDialogElement>(null)
  return (
    <div class={`pantalla ${fase}`}>
      <Franja />
      <main>
        {pasar && (
          <>
            <button class="salir" onClick={() => dialogo.current?.showModal()}>Salir</button>
            <dialog ref={dialogo} aria-labelledby="titulo-salir">
              <h2 id="titulo-salir">¿Dejan la ronda hasta aquí?</h2>
              <p>Esta palabra se pierde, pero los jugadores quedan guardados.</p>
              <button class="boton" onClick={() => dialogo.current?.close()}>Seguir jugando</button>
              <button class="enlace" onClick={() => pasar(irA({ tipo: 'config' }))}>Sí, salir</button>
            </dialog>
          </>
        )}
        {children}
      </main>
    </div>
  )
}

function Portada({ pasar }: { pasar: Pasar }) {
  const dialogo = useRef<HTMLDialogElement>(null)
  return (
    <Pantalla fase="portada">
      <h1 tabIndex={-1} class="logo"><span>Cipote</span> <span>Embustero</span></h1>
      <p class="lema">Todos saben la palabra.<br />Menos el embustero.</p>
      <Marimonda />
      <div class="acciones">
        <button class="boton grande" onClick={() => pasar(irA({ tipo: 'config' }))}>Jugar</button>
        <button class="enlace" onClick={() => dialogo.current?.showModal()}>¿Cómo se juega?</button>
      </div>
      <dialog ref={dialogo} aria-labelledby="titulo-reglas">
        <h2 id="titulo-reglas">Así se juega</h2>
        <ol>
          <li><b>Se pasan el celular.</b> Cada quien ve su palabra a escondidas. Todos tienen la misma, menos el embustero.</li>
          <li><b>Dan pistas.</b> Por turnos, cada uno dice algo relacionado con la palabra, sin decirla.</li>
          <li><b>El embustero se hace el loco.</b> Oye a los demás e inventa una pista que encaje.</li>
          <li><b>Votan.</b> Si pillan a todos los embusteros, gana el grupo. Pero ojo: al embustero pillado le queda un chance de adivinar la palabra y llevarse la ronda.</li>
        </ol>
        <button class="boton" onClick={() => dialogo.current?.close()}>¡Ajá, listo!</button>
      </dialog>
    </Pantalla>
  )
}

function Configurar({ config, pasar }: { config: Config; pasar: Pasar }) {
  const { jugadores, embusteros, pista, excluidas } = config
  const cambiar = (cambio: Partial<Config>) => pasar((e) => cambiarConfig(e, cambio))
  const categorias = Object.keys(BARAJA)
  const activas = categoriasActivas(config, BARAJA)
  const todas = activas.length === categorias.length

  return (
    <Pantalla fase="config">
      <button class="salir" onClick={() => pasar(irA({ tipo: 'portada' }))}>Volver</button>
      <h1 tabIndex={-1}>Armen el picó</h1>

      <section class="pico">
        <Contador
          nombre="Jugadores" valor={jugadores.length} min={MIN_JUGADORES}
          cambiar={(n) => cambiar({ jugadores: n > jugadores.length ? [...jugadores, ''] : jugadores.slice(0, n) })}
        />
        <Contador
          nombre="Embusteros" valor={embusteros} min={1} max={maxEmbusteros(jugadores.length)}
          cambiar={(n) => cambiar({ embusteros: n })}
        />
        <ul>
          {jugadores.map((nombre, i) => (
            <li key={i}>
              <Parlante numero={i + 1} />
              <input
                value={nombre} placeholder="Nombre" maxLength={16} aria-label={`Nombre del jugador ${i + 1}`}
                autocomplete="off" autocapitalize="words" spellcheck={false} enterkeyhint="done"
                onInput={(ev) => cambiar({ jugadores: reemplazar(jugadores, i, ev.currentTarget.value) })}
                onKeyDown={(ev) => ev.key === 'Enter' && ev.currentTarget.blur()}
              />
              {jugadores.length > MIN_JUGADORES && (
                <button
                  class="quitar" aria-label={`Quitar a ${nombre.trim() || `Jugador ${i + 1}`}`}
                  onClick={() => cambiar({ jugadores: jugadores.filter((_, j) => j !== i) })}
                ><span>×</span></button>
              )}
            </li>
          ))}
        </ul>
        <p>Nombres opcionales, en el orden en que están sentados.</p>
      </section>

      <section class="ajuste">
        <label class="interruptor">
          <span><b>Pista para el embustero</b><small>Le muestra la categoría de la palabra.</small></span>
          <input type="checkbox" role="switch" checked={pista} onChange={(ev) => cambiar({ pista: ev.currentTarget.checked })} />
        </label>
      </section>

      <details class="ajuste">
        <summary><b>Categorías</b><span>{todas ? 'Todas' : `${activas.length} de ${categorias.length}`}</span></summary>
        <button class="enlace" onClick={() => cambiar({ excluidas: todas ? categorias : [] })}>
          {todas ? 'Quitar todas' : 'Poner todas'}
        </button>
        <div class="fichas">
          {categorias.map((c) => {
            const activa = !excluidas.includes(c)
            return (
              <button
                key={c} aria-pressed={activa}
                onClick={() => cambiar({ excluidas: activa ? [...excluidas, c] : excluidas.filter((x) => x !== c) })}
              >{c}</button>
            )
          })}
        </div>
      </details>

      <div class="acciones fijas">
        {activas.length === 0 && <p role="status">Escojan al menos una categoría.</p>}
        <button class="boton grande" disabled={!puedeEmpezar(config, BARAJA)} onClick={() => pasar(jugar)}>
          Repartir palabras
        </button>
      </div>
    </Pantalla>
  )
}

function Contador({ nombre, valor, min, max = Infinity, cambiar }: {
  nombre: string; valor: number; min: number; max?: number; cambiar: (n: number) => void
}) {
  return (
    <div class="contador" role="group" aria-label={nombre}>
      <b>{nombre}</b>
      <button aria-label={`Menos ${nombre.toLowerCase()}`} disabled={valor <= min} onClick={() => cambiar(valor - 1)}>−</button>
      <output>{valor}</output>
      <button aria-label={`Más ${nombre.toLowerCase()}`} disabled={valor >= max} onClick={() => cambiar(valor + 1)}>+</button>
    </div>
  )
}

/** Un poco más que lo que tarda en bajar la máscara en estilos.css. */
const MS_TAPAR = 380

/**
 * La palabra solo existe en pantalla mientras la máscara está arriba, y se pasa de turno cuando ya
 * terminó de bajar: así nadie alcanza a ver la del otro.
 */
function Reparto({ nombre, carta, boton, alTerminar }: {
  nombre: string; carta: Carta; boton: string; alTerminar: () => void
}) {
  const [paso, setPaso] = useState<'tapada' | 'abierta' | 'tapando'>('tapada')

  useEffect(() => {
    if (paso === 'tapando') {
      const t = setTimeout(alTerminar, MS_TAPAR)
      return () => clearTimeout(t)
    }
    if (paso === 'abierta') {
      const taparSiSeVa = () => document.hidden && setPaso('tapada')
      document.addEventListener('visibilitychange', taparSiSeVa)
      return () => document.removeEventListener('visibilitychange', taparSiSeVa)
    }
  }, [paso])

  const abierta = paso === 'abierta'
  return (
    <>
      <h1 tabIndex={-1} class="turno"><small>Pásale el celular a</small> {nombre}</h1>
      <div class="tarjeta">
        <div class="palabra" aria-live="polite">
          {(abierta || paso === 'tapando') && <Palabra carta={carta} />}
        </div>
        <button
          class={`mascara ${abierta ? 'arriba' : ''}`} disabled={paso !== 'tapada'}
          aria-hidden={abierta} onClick={() => setPaso('abierta')}
        >
          <Marimonda />
          <span>Toca para ver tu palabra</span>
        </button>
      </div>
      <div class="acciones">
        <button class={`boton grande ${abierta ? '' : 'oculto'}`} disabled={!abierta} onClick={() => setPaso('tapando')}>
          {boton}
        </button>
      </div>
    </>
  )
}

/** Misma forma y mismos colores para todos: el reflejo en la cara no delata a nadie. */
function Palabra({ carta }: { carta: Carta }) {
  return carta.embustero ? (
    <>
      <small>Te tocó ser</small>
      <Grande texto="El embustero" />
      <small>{carta.pista ? <>Tu pista: <b>{carta.pista}</b></> : 'Sin pista. Hazte el loco.'}</small>
    </>
  ) : (
    <>
      <small>Tu palabra es</small>
      <Grande texto={carta.palabra} />
      <small>Categoría: <b>{carta.categoria}</b></small>
    </>
  )
}

function Grande({ texto }: { texto: string }) {
  const letras = Math.max(...texto.split(' ').map((t) => t.length))
  return <strong style={{ '--letras': letras }}>{texto}</strong>
}

function EnRonda({ ronda, pasar }: { ronda: Ronda; pasar: Pasar }) {
  const n = ronda.embusteros.length
  return (
    <Pantalla fase="ronda" pasar={pasar}>
      <Sombrero />
      <h1 tabIndex={-1} class="turno sale"><small>Empieza</small> {ronda.nombres[ronda.empieza]}</h1>
      <p class="aviso">{n === 1 ? 'Hay 1 embustero entre ustedes.' : `Hay ${n} embusteros entre ustedes.`}</p>
      <ul class="consejos">
        <li>Por turnos, cada quien dice algo relacionado con la palabra, <b>sin decirla</b>.</li>
        <li>Ni tan claro que le soplen al embustero, ni tan raro que sospechen de ustedes.</li>
        <li>Den dos o tres vueltas y voten.</li>
      </ul>
      <div class="acciones fijas">
        <button class="boton grande" onClick={() => pasar(irAVotar)}>¡A votar!</button>
        <button class="enlace" onClick={() => pasar(irA({ tipo: 'repaso', quien: null }))}>Se me olvidó mi palabra</button>
      </div>
    </Pantalla>
  )
}

function Repaso({ ronda, quien, pasar }: { ronda: Ronda; quien: number | null; pasar: Pasar }) {
  const volver = () => pasar(irA({ tipo: 'ronda' }))
  return (
    <Pantalla fase="reparto" pasar={pasar}>
      {quien === null ? (
        <>
          <h1 tabIndex={-1}>¿A quién se le olvidó?</h1>
          <Nombres nombres={ronda.nombres} elegir={(j) => pasar(irA({ tipo: 'repaso', quien: j }))} />
          <div class="acciones"><button class="enlace" onClick={volver}>A nadie, volver</button></div>
        </>
      ) : (
        <Reparto nombre={ronda.nombres[quien]!} carta={cartaDe(ronda, quien)} boton="Listo, volver al juego" alTerminar={volver} />
      )}
    </Pantalla>
  )
}

function Nombres({ nombres, marcados, elegir }: {
  nombres: string[]; marcados?: number[]; elegir: (j: number) => void
}) {
  return (
    <div class="nombres">
      {nombres.map((nombre, j) => (
        <button key={j} aria-pressed={marcados?.includes(j)} onClick={() => elegir(j)}>{nombre}</button>
      ))}
    </div>
  )
}

function Voto({ ronda, senalados, pasar }: { ronda: Ronda; senalados: number[]; pasar: Pasar }) {
  const n = ronda.embusteros.length
  const faltan = n - senalados.length
  return (
    <Pantalla fase="voto" pasar={pasar}>
      <h1 tabIndex={-1}>{n === 1 ? '¿Quién es el embustero?' : '¿Quiénes son los embusteros?'}</h1>
      <p>
        Cuenten hasta tres y señalen todos a la vez. Marquen aquí
        {n === 1 ? ' a quien tenga más votos.' : ` a las ${n} personas con más votos.`}
      </p>
      <Nombres nombres={ronda.nombres} marcados={senalados} elegir={(j) => pasar((e) => alternarSenalado(e, j))} />
      <div class="acciones fijas">
        <button class="boton grande" disabled={faltan > 0} onClick={() => pasar(destapar)}>
          {faltan > 0 ? (n === 1 ? 'Marquen a alguien' : `Falta marcar ${faltan}`) : 'Quitar la máscara'}
        </button>
        <button class="enlace" onClick={() => pasar(irA({ tipo: 'ronda' }))}>Todavía no, seguir hablando</button>
      </div>
    </Pantalla>
  )
}

function Final({ ronda, senalados, pasar }: { ronda: Ronda; senalados: number[]; pasar: Pasar }) {
  const gano = ganaElGrupo(ronda, senalados)
  const [mostrada, setMostrada] = useState(!gano)
  const uno = ronda.embusteros.length === 1
  return (
    <Pantalla fase={gano ? 'final pillado' : 'final volado'}>
      <h1 tabIndex={-1}>
        {gano ? (uno ? '¡Lo pillaron!' : '¡Los pillaron!') : (uno ? '¡Se les voló!' : '¡Se les volaron!')}
      </h1>
      <ul class="culpables">
        {ronda.embusteros.map((j) => (
          <li key={j}>
            <Marimonda />
            <strong>{ronda.nombres[j]}</strong>
            {!uno && <small>{senalados.includes(j) ? 'Pillado' : 'Se voló'}</small>}
          </li>
        ))}
      </ul>
      {mostrada ? (
        <div class="destape">
          <small>La palabra era</small>
          <Grande texto={ronda.palabra} />
          {gano && <small>{uno ? '¿La adivinó? Entonces gana el embustero.' : '¿La adivinaron? Entonces ganan los embusteros.'}</small>}
        </div>
      ) : (
        <div class="destape">
          <p><b>Queda un último chance.</b> {uno ? 'Si el embustero adivina' : 'Si alguno de los embusteros adivina'} la palabra en voz alta, se lleva la ronda.</p>
          <button class="boton" onClick={() => setMostrada(true)}>Mostrar la palabra</button>
        </div>
      )}
      <div class="acciones">
        <button class="boton grande" onClick={() => pasar(jugar)}>Otra ronda</button>
        <button class="enlace" onClick={() => pasar(irA({ tipo: 'config' }))}>Cambiar jugadores o ajustes</button>
      </div>
    </Pantalla>
  )
}
