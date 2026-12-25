import { createHash } from 'node:crypto'
import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { defineConfig, type Plugin } from 'vite'

/** Escribe dist/sw.js con la lista exacta de archivos, para jugar sin conexión. */
function sinConexion(): Plugin {
  return {
    name: 'sin-conexion',
    apply: 'build',
    writeBundle() {
      const archivos = readdirSync('dist', { recursive: true, encoding: 'utf8' })
        .filter((ruta) => statSync(join('dist', ruta)).isFile() && ruta !== 'sw.js')
        .map((ruta) => ruta.replaceAll('\\', '/'))
        .sort()
      const huella = createHash('sha256')
      for (const ruta of archivos) huella.update(ruta).update(readFileSync(join('dist', ruta)))
      const plantilla = readFileSync('src/sw.js', 'utf8')
      writeFileSync(
        'dist/sw.js',
        plantilla
          .replace('__VERSION__', huella.digest('hex').slice(0, 12))
          // Como './': algunos hostings redirigen index.html y el navegador no acepta esa respuesta.
          .replace('__ARCHIVOS__', JSON.stringify(archivos.map((r) => (r === 'index.html' ? './' : r)))),
      )
    },
  }
}

export default defineConfig({
  // Rutas relativas: sirve igual en un dominio, en una subcarpeta o dentro de Capacitor.
  base: './',
  build: { target: ['chrome87', 'safari15.4'] },
  plugins: [sinConexion()],
})
