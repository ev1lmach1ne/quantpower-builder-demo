# QuantPower Builder v0.8.4 · corrección importante del motor

Borrador para revisar. No se ha publicado nada en redes.

**Descarga:** https://quantpowerbuilder.com
**Versión:** v0.8.4, Windows 64 bits. Actualización gratuita.
**Fuente:** `docs/releases/v0.8.4.md` y `content/site.json` (novedades v0.8.4).

## Piezas

- **Carrusel:** `vertical-1..5.png` (1080x1350) y `tiktok-1..5.png` (1080x1920).
  1. Portada: vuelve a lanzar tus backtests.
  2. Qué fallaba: filtros de entrada, órdenes límite y stop, parciales y gestión, ATR/Hurst/TPO.
  3. Qué cambia en tus sistemas: sin cambios, resultados guardados y robots exportados.
  4. Cómo comprobarlo: «¿Mira al futuro?» también prueba la ejecución.
  5. Actualiza y vuelve a lanzar.
- **Carteles:** `cartel-1080x1350.png` y `cartel-1080x1920.png`.
- **Para regenerarlas:** `..\.venv\Scripts\python.exe generar_piezas.py`.

## Mensaje clave

- Si usas **filtros de régimen, volatilidad, volumen o condiciones de entrada**, vuelve a lanzar tus backtests: los resultados guardados con versiones anteriores no son fiables para esos sistemas.
- El cambio puede ser grande: un sistema que parecía rentable puede dejar de serlo.
- **No cambian** los sistemas que no usan nada de eso, incluidos los que solo filtran por día u hora.
- Los resultados guardados no se borran. Para ver el corregido, carga el sistema en el Constructor y lánzalo de nuevo.
- Si exportaste robots con filtros de día u hora, vuelve a exportarlos: NinjaTrader, MetaTrader 5 y TradingView comprueban ahora el día y la hora también en la vela donde entran.
- «¿Mira al futuro?» (Resultados → Análisis avanzado) prueba también la ejecución: cambia cómo termina la vela en la que se opera y exige que lo ya ejecutado salga igual. Se ha pasado a todas las plantillas y a un centenar de combinaciones de filtros, órdenes y gestión.

---

## Instagram (pie del carrusel)

Una corrección importante del motor de backtest: la v0.8.4 ya está disponible.

Algunos filtros de entrada se comprobaban otra vez en la vela de entrada con su cierre y su volumen, que al entrar todavía no existen. Eso descartaba entradas malas con información del futuro: el backtest salía mejor de lo que debía.

Si usas filtros de régimen, volatilidad, volumen o condiciones de entrada, vuelve a lanzar tus backtests. Los resultados guardados con versiones anteriores no son fiables para esos sistemas. Un sistema que parecía rentable puede dejar de serlo.

Qué cambia:
- **Filtros de entrada:** ahora usan la última vela cerrada; el día y la hora siguen siendo los de la vela de entrada.
- **Órdenes límite y stop:** la señal que las cancela ya no impide el llenado de esa misma vela.
- **Parciales, break-even, objetivo y trailing con condición:** se miran en la última vela cerrada.
- **ATR, Hurst y TPO:** las primeras velas ya no toman valores posteriores.
- **Robots exportados:** vuelve a exportar NinjaTrader, MetaTrader 5 y TradingView si usas filtros de día u hora.

No cambian los sistemas que solo filtran por día u hora ni los que no usan esos filtros.

Resultados guardados: se quedan como están; carga el sistema en el Constructor y lánzalo de nuevo para ver el resultado corregido. «¿Mira al futuro?» ahora también prueba la ejecución.

Actualiza gratis en quantpowerbuilder.com (enlace en la bio). Windows 64 bits.

Si usas filtros de régimen, volatilidad, volumen o condiciones de entrada, los resultados guardados con versiones anteriores no son fiables. Los resultados pasados no garantizan resultados futuros. No es una recomendación de inversión.

#trading #backtesting #tradingalgoritmico #tradingcuantitativo #sistemasdetrading #quantpowerbuilder

## TikTok / historias

Tu backtest salía mejor de lo que debía. La v0.8.4 corrige un fallo del motor: los filtros de entrada miraban el cierre y el volumen de la vela de entrada, que al entrar aún no existen. Si usas filtros de régimen, volatilidad, volumen o condiciones, vuelve a lanzar tus backtests. Gratis en quantpowerbuilder.com.

No es una recomendación de inversión.

#trading #backtesting #tradingcuantitativo #quantpowerbuilder

## LinkedIn

La v0.8.4 de QuantPower Builder corrige un fallo del motor de backtest que hacía que algunos resultados salieran mejores de lo que debían.

**Qué fallaba.** Los filtros de entrada de régimen, volatilidad, volumen y condiciones se comprobaban otra vez en la vela de entrada con su cierre y su volumen, que en el momento de entrar todavía no existen. Así se descartaban entradas malas con información del futuro. El fallo estaba desde la v0.7.6. Del mismo tipo: la señal que cancela una orden límite o stop se conocía al cierre y podía impedir el llenado de esa misma vela; los parciales, break-even, objetivo y trailing con condición miraban la vela de entrada; y las primeras velas de ATR, Hurst y TPO podían tomar valores posteriores.

**Qué debes hacer.**
- Si usas filtros de régimen, volatilidad, volumen o condiciones de entrada, vuelve a lanzar tus backtests: los resultados guardados con versiones anteriores no son fiables para esos sistemas. El cambio puede ser grande.
- Los sistemas que no usan nada de eso, incluidos los que solo filtran por día u hora, no cambian por esta corrección.
- Los resultados guardados no se borran: carga el sistema en el Constructor y lánzalo de nuevo para ver el resultado corregido.
- Si exportaste robots con filtros de día u hora, vuelve a exportarlos: NinjaTrader, MetaTrader 5 y TradingView comprueban ahora el día y la hora también en la vela donde entran.

**Comprobación.** «¿Mira al futuro?» (Resultados → Análisis avanzado) prueba también la ejecución: cambia cómo termina la vela en la que se opera y exige que lo ya ejecutado salga igual. Se ha pasado a todas las plantillas y a un centenar de combinaciones de filtros, órdenes y gestión.

Actualización gratuita, para Windows de 64 bits: https://quantpowerbuilder.com

Para actualizar, conserva `config.json`, `Sistemas/`, `Favoritos/` y `Ejecuciones/` antes de sustituir los archivos.

Los resultados pasados no garantizan resultados futuros. No es una recomendación de inversión.

#Backtesting #TradingCuantitativo #TradingAlgoritmico #GestionDelRiesgo #Fintech

## X

QuantPower Builder v0.8.4 corrige un fallo del motor de backtest:

- Los filtros de entrada usaban el cierre y el volumen de la vela de entrada, que al entrar no existen.
- Si usas filtros de régimen, volatilidad, volumen o condiciones, vuelve a lanzar tus backtests.
- Los sistemas que solo filtran por día u hora no cambian.
- «¿Mira al futuro?» ahora prueba también la ejecución.

Actualización gratuita: https://quantpowerbuilder.com

No es una recomendación de inversión.

## Texto para la historia

«v0.8.4 · Corrección importante del motor de backtest · Si usas filtros de entrada, vuelve a lanzar tus backtests»

## Antes de publicar

- **Publicar cuando la v0.8.4 esté desplegada** en quantpowerbuilder.com y la descarga ofrezca la v0.8.4. En el momento de preparar este texto, la web publicada sigue en la v0.8.3.
- **No suavizar el aviso:** si el sistema usa filtros de régimen, volatilidad, volumen o condiciones de entrada, los resultados guardados con versiones anteriores no son fiables.
- **No alarmar sin matizar:** los sistemas que solo filtran por día u hora no cambian por esta corrección; los resultados guardados no se borran.
- **Aviso:** incluir siempre «Los resultados pasados no garantizan resultados futuros. No es una recomendación de inversión».
