"""Genera content/articulos.json a partir de articulos/index.html.

El servidor de cuentas lo lee para enviar la newsletter cuando aparece un
artículo nuevo. Se ejecuta en el workflow de Pages antes de publicar, así que
la lista siempre coincide con la página de artículos.

    python deployment/generar_articulos_json.py
"""
import json
import re
from html import unescape
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
WEB = 'https://quantpowerbuilder.com'
FILA = re.compile(
    r'<a class="article-row" href="(?P<slug>[a-z0-9-]+)/">\s*'
    r'<time class="row-date" datetime="(?P<fecha>\d{4}-\d{2}-\d{2})">.*?</time>.*?'
    r'<h2>(?P<titulo>.*?)</h2>\s*<p>(?P<resumen>.*?)</p>', re.S)


def texto(html):
    return unescape(re.sub(r'<[^>]+>', '', html)).strip()


def main():
    html = (RAIZ / 'articulos' / 'index.html').read_text(encoding='utf-8')
    articulos = [{'slug': m['slug'], 'fecha': m['fecha'], 'titulo': texto(m['titulo']),
                  'resumen': texto(m['resumen']), 'url': f"{WEB}/articulos/{m['slug']}/"}
                 for m in FILA.finditer(html)]
    if not articulos:
        raise SystemExit('No se encontró ningún artículo en articulos/index.html')
    destino = RAIZ / 'content' / 'articulos.json'
    destino.write_text(json.dumps({'articulos': articulos}, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    print(f'{len(articulos)} artículos en {destino}')


if __name__ == '__main__':
    main()
