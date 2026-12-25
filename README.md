# Cipote Embustero

El juego del impostor, a lo costeño. Un solo celular que se va pasando, tres o más jugadores y uno o más embusteros. Funciona sin conexión y se instala desde el navegador.

## Comandos

Requiere Node 24 o superior.

```
npm install
npm run dev       # desarrollo
npm test          # reglas del juego y revisión de las palabras
npm run build     # deja la versión publicable en dist/
npm run preview   # sirve dist/ en este equipo
```

## Dónde está cada cosa

| Archivo | Qué tiene |
|---|---|
| `src/palabras.json` | Categorías y palabras. Se edita sin tocar código. |
| `src/juego.ts` | Reglas y estado: funciones puras, sin navegador ni librerías. |
| `src/App.tsx` | Pantallas. |
| `src/arte.tsx` | Ilustraciones en SVG. |
| `src/estilos.css` | Colores, letra y animaciones. |
| `src/sw.js` | Plantilla del service worker; `vite.config.ts` le pone la lista de archivos. |

## Agregar palabras

Se escriben en su categoría dentro de `src/palabras.json`. Una categoría nueva aparece sola en la configuración. `npm test` avisa si hay repetidas o si una categoría tiene menos de 35.

## Publicar

`dist/` es un sitio estático con rutas relativas: sirve en cualquier hosting, también en una subcarpeta. Necesita HTTPS para instalarse y funcionar sin conexión.

Para Google Play o App Store se puede envolver la misma carpeta `dist/` con Capacitor.

## Llevarlo a otra tecnología

`juego.ts` y `palabras.json` se copian tal cual a React, React Native, Angular o Vue. Para pasar a React, los componentes solo requieren cambiar los imports de `preact` y los atributos `class` por `className`, `onInput` por `onChange` y los de SVG con guion (`stroke-width`) por su forma `strokeWidth`.

## Licencias

Las letras Knewave y Atkinson Hyperlegible Next tienen licencia SIL Open Font License 1.1.
