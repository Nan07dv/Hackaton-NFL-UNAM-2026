---
titulo: "NFL Play Viewer"
slug: "nfl-play-viewer-unam-2026"
date: "2026-12-20"
status: "en proceso"
roles:
  - Data Analyst
categorias:
  - Data Analysis
  - Data Visualization
  - Sports Analytics
technologies:
  - Python
  - FastAPI
  - pandas
  - React
  - TypeScript
  - Tailwind CSS
  - Recharts
destacado: true
descripcion-corta: >
  Visualizador jugada por jugada de partidos de la NFL con datos de tracking,
  pensado para comentaristas y público general. Muestra el campo, los jugadores
  y un análisis acumulado de qué equipo domina el partido.
demo-url: "https://hackaton-nfl-unam-2026-front.onrender.com"
repositorio-url: "https://github.com/Nan07dv/Hackaton-NFL-UNAM-2026"
---

# NFL Play Viewer

Proyecto del Hackathon NFL Big Data Bowl UNAM 2026.

## Descripción

Aplicación web que reproduce los partidos de la temporada 2021 de la NFL jugada por jugada. Para cada jugada dibuja a los 22 jugadores y al balón sobre el campo con los datos de tracking, y permite avanzar, retroceder o reproducir el partido de forma automática. Al pasar el mouse sobre un jugador se ve su número, su nombre y su posición.

Debajo del campo se muestran el resultado de la jugada, la descripción traducida al español o al inglés y dos análisis acumulados que se actualizan en cada jugada:

- **¿Qué equipo está dominando realmente?** Yardas, primeros downs, posesiones, eficiencia y una descripción del ataque de cada equipo.
- **¿Qué jugador está siendo el más importante?** Preguntas por equipo sobre el jugador más destacado, el que genera más impacto, el que recibe más oportunidades, el que mejor las aprovecha y el que cambia el rumbo del partido, más un ranking general llamado Player Impact.

La aplicación está pensada para comentaristas y para público general que quiera entender mejor lo que pasa en el partido, con datos que normalmente no se ven durante la transmisión.

## Problema y Objectivo

**Problema:**

El marcador de un partido no siempre refleja qué equipo está moviendo mejor el balón. Un comentarista tiene poco tiempo para revisar estadísticas, y los datos de tracking de la NFL vienen en archivos grandes y difíciles de interpretar sin herramientas.

**Objetivo:**

Convertir los datos de tracking y de jugadas en una vista que se entienda de un vistazo. La aplicación muestra qué ocurrió en cada jugada y qué equipo lleva ventaja en el acumulado, con los números que respaldan esa lectura. Si no hay datos suficientes para responder una pregunta, la aplicación no la muestra.

## Features

- Selector de los 122 partidos disponibles, con nombres completos de los equipos.
- Reproducción jugada por jugada: botones anterior y siguiente, y reproducción automática que avanza sola.
- Animación de cada jugada sobre el campo, con dirección de ataque, línea de golpeo y balón.
- Tooltip por jugador con número, nombre y posición. Las posiciones aparecen con su nombre completo en inglés, por ejemplo *Outside Linebacker* en lugar de OLB.
- Lista fija de jugadores de cada equipo (todos los que aparecen en el partido), ordenada por posición y número, con estatura, peso y universidad en unidades locales según el idioma. La lista no cambia entre jugadas. El mejor jugador del equipo hasta el momento se resalta en dorado.
- Resultado de la jugada, resultado del pase y descripción traducida al español.
- Esquema de cada equipo en la jugada: formación y personal ofensivo, cobertura y hombres en la caja defensiva.
- Análisis acumulado "¿Qué equipo está dominando realmente?":
  - Veredicto: domina, ligera ventaja o partido parejo, con aviso cuando el marcador y los números no coinciden.
  - Tabla de indicadores: yardas totales, primeros downs, posesiones, yardas por jugada, yardas por posesión, jugadas exitosas, porcentaje de pases completos, sacks, pérdidas de balón, castigos y tercer down convertido.
  - Descripción del ataque de cada equipo y cuál parece tener más dificultades.
- Análisis de jugadores, acumulado hasta la jugada actual:
  - Al final de la lista de jugadores, cinco preguntas por equipo: ¿quién es el más destacado?, ¿quién genera más impacto ofensivo?, ¿quién tiene más oportunidades?, ¿quién las aprovecha mejor? y ¿quién cambió el rumbo del partido? Cuando el líder es el pasador, se agrega el mejor de los demás jugadores.
  - **Player Impact:** ranking de los 3 mejores de ambos equipos en cinco criterios: producción ofensiva, eficiencia, jugadas importantes, participación en el ataque y mejor desempeño. No es una métrica única.
  - Las preguntas y los criterios sin datos suficientes no se muestran.
- Interfaz en español e inglés.

## Implementación Técnica

### Arquitectura

El proyecto tiene dos partes que se comunican por una API REST.

**Backend (`backend/`).** FastAPI expone tres rutas: `GET /api/games` (lista de partidos), `GET /api/game/{id}` (partido completo) y `GET /health`. Al arrancar lee los CSV comunes con pandas y deja el resultado en memoria. Cada partido se procesa bajo demanda a partir de su archivo de tracking y se guarda en una caché de los últimos 8.

El procesamiento usa el **patrón Strategy**: cada estrategia produce una parte de la respuesta.

| Estrategia | Respuesta |
|---|---|
| `GameInfoStrategy` | Datos generales del partido |
| `RosterStrategy` | Jugadores del partido: nombre, posición, número, equipo |
| `PlaysStrategy` | Jugadas con down, distancia, formación y cobertura |
| `StatsStrategy` | Contadores acumulados por equipo hasta cada jugada |
| `PlayerEventsStrategy` | Eventos de cada jugador en cada jugada: pases, recepciones, touchdowns, sacks y jugadas clave |
| `TrackingStrategy` | Posiciones de jugadores y balón por cuadro |

**Frontend (`dashboard/`).** React con TypeScript. También aplica Strategy en tres lugares:
- `strategies/locale.ts`: textos y formato de unidades para cada idioma.
- `strategies/display.tsx`: cada sección de la pantalla es una estrategia de visualización que se agrega o se quita de una lista.
- `strategies/step.ts`: cómo avanza la reproducción.

La lógica del análisis de equipos está en `analysis.ts` y la de jugadores en `playerAnalysis.ts`, separadas de los textos, que viven en la estrategia de idioma. El backend envía los eventos de cada jugada y el frontend los acumula hasta la jugada que se está viendo.

### Tecnologías

| Tecnología | Proposito |
|---|---|
| Python 3.12 | Lenguaje del backend |
| FastAPI + Uvicorn | API REST |
| pandas + numpy | Lectura y procesamiento de los CSV |
| React 18 + TypeScript | Interfaz de usuario |
| Vite | Servidor de desarrollo y build |
| Tailwind CSS 3 | Estilos |
| Recharts | Dibujo del campo y de los jugadores |
| Render | Despliegue: un Web Service para la API y un Static Site para el dashboard |

### Datos

Se usan los datos del NFL Big Data Bowl: `games`, `players`, `plays`, `pffScoutingData` y 122 archivos de tracking, uno por partido (unos 830 MB en total). Los archivos son de solo lectura.

### Cómo se atribuyen las jugadas a los jugadores

`plays.csv` no trae el identificador del pasador ni del receptor, solo su nombre abreviado en la descripción (`T.Brady`, `Aa.Rodgers`). `backend/player_events.py` busca el nombre de los jugadores que estaban en la jugada, según el tracking, dentro del texto, y les asigna su rol según el contexto: pasador, receptor, corredor o quien intercepta el balón. Los sacks y las presiones salen de `pffScoutingData.csv`, que sí trae el `nflId`.

Se validó con los 122 partidos: el pasador o corredor se identifica en el 100% de las jugadas, el receptor en el 99.7% de los pases completos, y la suma de yardas por jugador coincide con las yardas del equipo en los 244 equipos-partido.

### Cómo se calcula el análisis

Las estadísticas siguen la convención de la NFL:

- **Yardas totales:** yardas netas de pase (`prePenaltyPlayResult`), donde los sacks restan. No incluyen castigos y las jugadas anuladas por falta no aportan yardas.
- **Castigos:** se llevan aparte, con número de castigos aceptados y yardas en contra de cada equipo.
- **Primeros downs:** una jugada que gana al menos las yardas por ganar, sin contar touchdowns ni intercepciones. Incluyen los obtenidos por castigo, como la interferencia de pase defensiva.
- **Jugada exitosa:** gana al menos 40% de las yardas necesarias en 1er down, 60% en 2º y 100% en 3º o 4º.
- **Veredicto:** compara seis indicadores: yardas, primeros downs, yardas por jugada, yardas por posesión, jugadas exitosas y pérdidas de balón. Con dos o más indicadores de diferencia, el equipo "domina". Con uno, tiene "ligera ventaja".
- **Descripción del ataque:** los umbrales ("explosivo", "baja precisión") salen de los cuartiles de los 244 equipos-partido de la base.
- **Datos insuficientes:** cada indicador y el veredicto exigen un mínimo de jugadas. Si no se alcanza, no se muestran.

**Análisis de jugadores** (cuentan solo jugadas de pase; los únicos acarreos son *scrambles* del mariscal):

- **Mejor desempeño:** puntos al estilo fantasy. 1 por cada 25 yardas de pase o 10 de recepción o carrera, 4 por TD de pase, 6 por los demás TD, 0.5 por recepción, 3 por sack, 4 por intercepción y 0.5 por presión. Restan 2 por intercepción lanzada o balón perdido. El jugador con más puntos de cada equipo se resalta en dorado.
- **Impacto ofensivo:** yardas generadas (pase, recepción y carrera) más 10 por cada primer down o touchdown.
- **Oportunidades:** pases intentados, targets y acarreos.
- **Eficiencia:** yardas por oportunidad. Pide al menos 8 pases (pasadores) o 4 oportunidades (los demás).
- **Rumbo del partido:** número de jugadas clave. Una jugada es clave si incluye un touchdown, una conversión de tercer down, una jugada de 20 o más yardas, un sack o una intercepción hechos, o una intercepción lanzada o un balón perdido.
- **Participación:** jugadas en que el jugador recibió el balón o corrió, entre las jugadas de pase de su equipo. No incluye a los pasadores, que participan en todas.

## Resultados

Resultados del análisis exploratorio de los datos completos (122 partidos, 8,557 jugadas de pase):

- **La presión del pass rush es el factor más fuerte.** Con presión, el pase se completa 35% de las veces y promedia 3.9 yardas. Sin presión, 65% y 8.1 yardas.
- **Tercer down:** se convierte en 39.5% de los casos. Con 3 yardas o menos sube a 58%, y con más de 10 baja a 19%.
- **Play action:** 7.8 yardas por jugada contra 6.2 sin play action, con casi el mismo porcentaje de completos.
- **Cobertura:** la zona permite 58% de pases completos y la individual (man) 47%.
- **Castigos más frecuentes:** interferencia de pase defensiva (145), agarre ofensivo (144) y agarre defensivo (76).
- **Sacks:** unos 6% de los pases en todos los cuartos.

Ejemplo del análisis en el partido inaugural, Tampa Bay Buccaneers contra Dallas Cowboys, al final del juego:

| Indicador | Tampa Bay | Dallas |
|---|---|---|
| Yardas netas de pase | 348 | 310 |
| Castigos en contra | 6 (71 yardas) | 3 (30 yardas) |
| Primeros downs | 17 | 17 |

Ejemplo del análisis de jugadores en el mismo partido, al final: el mejor desempeño de Tampa Bay es Tom Brady (27.9 puntos, 348 yardas por pase) y el de Dallas es Amari Cooper (29.0 puntos). El más eficiente de todo el partido es Antonio Brown, con 17.3 yardas por oportunidad.

La aplicación está desplegada en Render y se consulta desde el navegador sin instalar nada.

## Limitaciones

- **Solo hay jugadas de pase.** El conjunto de datos no incluye jugadas por tierra, punts ni goles de campo. Las yardas, los primeros downs y las posesiones describen el juego aéreo, no el partido completo.
- **Posesiones aproximadas.** Se cuentan por cambios de equipo con el balón entre jugadas de pase. Una posesión sin ningún pase no aparece.
- **Primeros downs estimados.** No hay un campo oficial. Se calculan a partir de las yardas ganadas y las yardas por ganar.
- **Nombres de jugadores en las descripciones.** Los nombres de jugador y las abreviaturas de equipo que vienen dentro del texto de la jugada no se traducen ni se expanden.
- **Jugadores identificados por texto.** Los jugadores se asignan leyendo la descripción de la jugada. Una jugada con un nombre ambiguo o escrito de forma poco común puede quedar sin atribuir (menos del 1% de los pases completos).
- **Pocos acarreos y sin defensa completa.** No hay jugadas por tierra, así que los corredores casi no aparecen. En defensa solo se cuentan sacks, presiones e intercepciones; no hay tackleos ni pases defendidos.
- **Pasadores favorecidos.** Al lanzar todas las jugadas, el mariscal suele liderar producción y oportunidades. Por eso cada respuesta agrega también al mejor de los demás jugadores.
- **Puntaje de desempeño elegido por el proyecto.** Los pesos de los puntos son una decisión del análisis, no una métrica oficial de la NFL.
- **Comparaciones descriptivas.** Los resultados de la sección anterior no controlan por rival ni por situación de juego, así que no demuestran causa.
- **Servicio gratuito.** En Render, el backend se duerme tras 15 minutos sin uso y la primera carga puede tardar cerca de un minuto.

## Mejoras a Futuro

- Incorporar jugadas por tierra y pateos para analizar el partido completo.
- Usar más datos de PFF (bloqueos, receptores ganados, cobertura) en el análisis de equipos y de jugadores.
- Agregar tackleos y pases defendidos al análisis de la defensa.
- Mostrar la evolución del dominio a lo largo del partido en una gráfica.
- Añadir una narración generada con IA que resuma la jugada para el comentarista, sin que el análisis dependa de ella.
- Expandir las abreviaturas de equipo dentro de las descripciones de las jugadas.

## Screenshots
![Campo con jugadores y marcador](./Source/img/CampoGenralNFL.png)
![Análisis de dominio](./Source/img/DominioDelPartidoNFL.png)
-->

## Desarrollo

- **Código:** Kiro
- **Análisis de datos e idea:** del Valle Vera Nancy Elena

## Links

- **Live Demo:** [Abrir la aplicación](https://hackaton-nfl-unam-2026-front.onrender.com/)
- **Source Code:** [Repositorio en GitHub](https://github.com/Nan07dv/Hackaton-NFL-UNAM-2026)

## Ejecutar en local

Requiere Python 3.12 y Node 22.

```powershell
# Backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r .hackathon\requirements.txt
uvicorn backend.main:app --reload --port 8000

# Dashboard (en otra terminal)
cd dashboard
npm install
npm run dev
```

Abre `http://localhost:5173`. Vite redirige `/api` al backend en el puerto 8000.
