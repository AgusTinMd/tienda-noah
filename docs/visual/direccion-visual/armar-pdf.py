# Arma direccion-visual-noah.html y mezcla-1y3-noah.html (estáticos) a partir de los artboards del lienzo, para imprimirlo a PDF.
import re
blobs={'95f1e872a6bddda85b502c21203287ea':'mini-noah.png','c98aa26f7beed863d024e52efc96bf26':'gato-sobre.png','6a29ec3e485c94a333c49c9b5cb26202':'gato-naranja.png','6ebbe3a6637c61db867ec81b312f3030':'gato-gris.png','fc7a9163787376b84814218833b11365':'gato-negro.png','f76a149616a0137fc1b57e19445205cc':'perfil.jpg','cdf558b983f742ef0dafdff9867908fd':'print-1.jpg','7fa650d0679585b687c2154780b5e692':'print-2.jpg','aab71674a357d413e2a0cac5cbc42d01':'print-3.jpg','61e293d7a962c60c798fee86c5236896':'print-4.jpg'}
def armar(archivos,portada,salida,titulo):
    heads=[];pages=[]
    for f in archivos:
        s=open(f'project/{f}.dc.html',encoding='utf-8').read()
        for k,v in blobs.items(): s=s.replace(f'/_blob/{k}',f'arte/{v}')
        body=s.split('<x-dc>')[1].split('</x-dc>')[0]
        helmet=re.search(r'<helmet>(.*?)</helmet>',body,re.S).group(1)
        body=re.sub(r'<helmet>.*?</helmet>','',body,flags=re.S)
        heads.append(re.sub(r'body\{margin:0\}|a\{[^}]*\}a:hover\{[^}]*\}','',helmet))
        pages.append(f'<section class="pg">{body}</section>')
    html=f'''<!doctype html><html lang="es"><head><meta charset="utf-8"><title>{titulo}</title>{''.join(heads)}
<style>@page{{size:1360px 880px;margin:0}}html,body{{margin:0}}.pg{{page-break-after:always;overflow:hidden;width:1360px;height:880px}}a{{text-decoration:none;color:inherit}}</style></head><body>{portada}{''.join(pages)}</body></html>'''
    open(salida,'w',encoding='utf-8').write(html)

cover='''<section class="pg" style="width:1360px;height:880px;box-sizing:border-box;background:#FFFFFF;display:flex;align-items:center;gap:64px;padding:80px;font-family:'Hanken Grotesk',sans-serif;color:#3A3226">
<img src="arte/mini-noah.png" alt="" style="width:420px">
<div><h1 style="margin:0;font-family:'Alegreya',serif;font-size:64px;line-height:1">Noah’s space<br>Tres caminos para la tienda</h1>
<p style="font-size:20px;line-height:1.55;max-width:620px;margin:24px 0 0">Hay tres direcciones visuales, cada una con tus dibujos y en dos páginas: primero el celular (la portada y la ficha de un producto) y después la portada en la compu. Elegí la que más te guste, o contanos qué te gusta de cada una y lo mezclamos.</p>
<p style="font-size:16px;line-height:1.5;max-width:620px;margin:20px 0 0;color:#6A6152">Los precios, nombres de productos y fotos son de ejemplo. Las fotos reales de los productos se suman cuando estén listas.</p></div></section>'''
armar(['Main','Web-1-Salvia','B-Galeria','Web-2-Galeria','C-Gatitos','Web-3-Gatitos'],cover,'direccion-visual-noah.html',"Noah's space · Dirección visual")

cover_mezcla='''<section class="pg" style="width:1360px;height:880px;box-sizing:border-box;background:#FFFFFF;display:flex;align-items:center;gap:64px;padding:80px;font-family:'Nunito',sans-serif;color:#4A2E1E">
<img src="arte/mini-noah.png" alt="" style="width:420px">
<div><h1 style="margin:0;font-family:'Caprasimo',serif;font-weight:400;font-size:64px;line-height:1">Noah’s space<br>La 1 y la 3 juntas</h1>
<p style="font-size:20px;line-height:1.55;max-width:620px;margin:24px 0 0">Ahora con fondo blanco, como la opción 2. Del camino 1 quedan tu retrato sobre su verde, el rojo del gorro y el naranja de la remera. Del camino 3, los gatos que se asoman y las tarjetas con contorno. En la página del celular, a la izquierda, hay una muestra con tres letras para que elijas la que más te guste.</p>
<p style="font-size:16px;line-height:1.5;max-width:620px;margin:20px 0 0">Los precios, nombres de productos y fotos son de ejemplo.</p></div></section>'''
armar(['Mix-1y3','Web-Mix-1y3'],cover_mezcla,'mezcla-1y3-noah.html',"Noah's space · Mezcla 1 + 3")
