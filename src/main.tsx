import '@fontsource/knewave/latin-400.css'
import '@fontsource-variable/atkinson-hyperlegible-next/wght.css'
import './estilos.css'
import { render } from 'preact'
import { App } from './App.tsx'
import { restaurar, type Estado } from './juego.ts'

const CLAVE = 'cipote-embustero'

// En modo privado o sin espacio el navegador puede negar el guardado: se juega igual, sin recordar.
function leer(): string | null {
  try {
    return localStorage.getItem(CLAVE)
  } catch (error) {
    console.warn('No se pudo leer la partida guardada', error)
    return null
  }
}

function guardar(estado: Estado) {
  try {
    localStorage.setItem(CLAVE, JSON.stringify(estado))
  } catch (error) {
    console.warn('No se pudo guardar la partida', error)
  }
}

render(<App inicial={restaurar(leer())} guardar={guardar} />, document.getElementById('app')!)

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch((error: unknown) => {
    console.warn('El juego no quedará disponible sin conexión', error)
  })
}
