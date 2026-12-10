# Genera las maquetas de la tienda (celular y escritorio) en la dirección "Salvia con gatitos".
# Salida: project/*.dc.html y project/canvas.json para el lienzo, y maquetas-noah.html para imprimir a PDF.
import json, re, os
os.chdir(os.path.dirname(os.path.abspath(__file__)))
os.makedirs('project', exist_ok=True)

B = {  # imágenes subidas al lienzo
 'noah': '95f1e872a6bddda85b502c21203287ea', 'sobre': 'c98aa26f7beed863d024e52efc96bf26',
 'naranja': '6a29ec3e485c94a333c49c9b5cb26202', 'gris': '6ebbe3a6637c61db867ec81b312f3030',
 'negro': 'fc7a9163787376b84814218833b11365', 'perfil': 'f76a149616a0137fc1b57e19445205cc',
 'p1': 'cdf558b983f742ef0dafdff9867908fd', 'p2': '7fa650d0679585b687c2154780b5e692',
 'p3': 'aab71674a357d413e2a0cac5cbc42d01', 'p4': '61e293d7a962c60c798fee86c5236896'}
ARTE = {'noah': 'mini-noah.png', 'sobre': 'gato-sobre.png', 'naranja': 'gato-naranja.png', 'gris': 'gato-gris.png',
        'negro': 'gato-negro.png', 'perfil': 'perfil.jpg', 'p1': 'print-1.jpg', 'p2': 'print-2.jpg', 'p3': 'print-3.jpg', 'p4': 'print-4.jpg'}
def img(k): return f'/_blob/{B[k]}'

PROD = {  # nombre, imagen, tipo
 'cafe': ('Print café', 'p1', 'print'), 'abrigos': ('Print abrigos', 'p2', 'print'),
 'amigas': ('Print amigas', 'p3', 'print'), 'chicas': ('Print dos chicas', 'p4', 'print'),
 'corona': ('Gato con corona', 'negro', 'sticker'), 'naranja': ('Gato naranja', 'naranja', 'sticker'),
 'gris': ('Gato gris', 'gris', 'sticker')}

CSS = """body{margin:0}
a{color:#4A2E1E}a:hover{color:#B83A26}
.t{font-family:'DynaPuff',sans-serif;font-weight:700;margin:0;line-height:1.05}
.p{margin:0}
.mu{color:#6B5344}
.ph{width:360px;height:768px;border-radius:44px;background:#4A2E1E;padding:8px;box-sizing:border-box;flex-shrink:0}
.sc{height:100%;border-radius:37px;overflow:hidden;background:#FFFFFF;position:relative}
.mh{display:flex;align-items:center;justify-content:space-between;padding:20px 20px 0}
.logo{font-family:'DynaPuff',sans-serif;font-weight:700;font-size:23px;text-decoration:none}
.ib{width:44px;height:44px;border:none;background:none;padding:0;display:flex;align-items:center;justify-content:center;color:#4A2E1E;text-decoration:none;flex-shrink:0}
.cart{width:44px;height:44px;border:2.5px solid #4A2E1E;border-radius:50%;background:#FFFFFF;padding:0;display:flex;align-items:center;justify-content:center;box-sizing:border-box;position:relative;flex-shrink:0}
.badge{position:absolute;top:-6px;right:-6px;min-width:22px;height:22px;border-radius:11px;background:#B83A26;color:#FFFFFF;font-size:12px;font-weight:800;display:flex;align-items:center;justify-content:center;border:2px solid #FFFFFF;box-sizing:border-box}
.btn{display:block;text-align:center;border-radius:999px;padding:14px 18px;font-weight:800;font-size:16px;text-decoration:none;border:none;font-family:inherit;box-sizing:border-box;line-height:1.2}
.red{background:#B83A26;color:#FFFFFF}a.red:hover{color:#FFFFFF;background:#9E3020}
.dark{background:#4A2E1E;color:#FFFFFF}a.dark:hover{color:#FFFFFF}
.out{background:#FFFFFF;color:#4A2E1E;box-shadow:inset 0 0 0 2.5px #4A2E1E}
.off{background:#E3DCD6;color:#6B5344}
.card{border:2.5px solid #4A2E1E;border-radius:20px;background:#FFFFFF;box-sizing:border-box}
.lab{font-size:14px;font-weight:800;margin:0 0 6px;display:block}
.in{height:46px;border:2px solid #4A2E1E;border-radius:14px;padding:0 14px;display:flex;align-items:center;justify-content:space-between;font-size:15px;color:#6B5344;box-sizing:border-box;background:#FFFFFF}
.in.full{color:#4A2E1E}
.chip{display:inline-flex;align-items:center;border-radius:999px;padding:0 15px;height:40px;font-size:14px;font-weight:800;box-shadow:inset 0 0 0 2px #4A2E1E;white-space:nowrap;background:#FFFFFF;text-decoration:none;flex-shrink:0}
.chip.on{background:#4A2E1E;color:#FFFFFF}
.tag{display:inline-block;border-radius:999px;padding:3px 10px;font-size:12px;font-weight:800;border:2px solid #4A2E1E;background:#FFFFFF}
.tag.ag{background:#4A2E1E;color:#FFFFFF}
.tag.or{background:#F2A541}
.tag.ok{background:#C3D9B3}
.opt{display:flex;align-items:center;gap:12px;min-height:48px;padding:10px 14px;border-radius:16px;box-shadow:inset 0 0 0 2px #4A2E1E;box-sizing:border-box;font-size:15px;background:#FFFFFF}
.opt.on{box-shadow:inset 0 0 0 3px #4A2E1E;background:#FFF3E0}
.dot{width:20px;height:20px;border-radius:50%;border:2px solid #4A2E1E;box-sizing:border-box;flex-shrink:0;background:#FFFFFF}
.opt.on .dot{background:radial-gradient(#4A2E1E 0 4px,#FFFFFF 5px)}
.row{display:flex;justify-content:space-between;align-items:baseline;gap:12px}
.hr{height:2px;background:#E6EDDC;border:none;margin:0}
"""
FONTS = '<link rel="preconnect" href="https://fonts.googleapis.com">\n<link href="https://fonts.googleapis.com/css2?family=DynaPuff:wght@500;700&family=Nunito:wght@400;600;800&display=swap" rel="stylesheet">'

def doc(title, body):
    return f'''<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<title>{title}</title>
<script src="./support.js"></script>
</head>
<body>
<x-dc>
<helmet>
{FONTS}
<style>
{CSS}</style>
</helmet>
{body}
</x-dc>
<script type="text/x-dc" data-dc-script data-props='{{"$preview":{{"width":1360,"height":880}}}}'>
class Component extends DCLogic {{
renderVals() {{
return {{}};
}}
}}
</script>
</body>
</html>
'''

# ---------- íconos ----------
def svg(paths, s=24, w=2.4, fill='none'):
    return f'<svg width="{s}" height="{s}" viewBox="0 0 24 24" fill="{fill}" stroke="#4A2E1E" stroke-width="{w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">{paths}</svg>'
I_MENU = svg('<path d="M4 8h16M4 16h11"/>', 26)
I_BACK = svg('<path d="M15 5l-7 7 7 7"/>', 26)
I_BAG = svg('<path d="M5 8h14l-1.2 12H6.2L5 8z"/><path d="M9 8a3 3 0 0 1 6 0"/>', 20)
I_SEARCH = svg('<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>', 20)
I_FILTER = svg('<path d="M4 7h16M7 12h10M10 17h4"/>', 20)
I_TRASH = svg('<path d="M5 7h14M10 7V5h4v2M7 7l1 13h8l1-13"/>', 20, 2)
I_COPY = svg('<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a1 1 0 0 1 1-1h9"/>', 18, 2)
I_UP = svg('<path d="M12 16V5M7 10l5-5 5 5M5 19h14"/>', 26)
I_DOWN = svg('<path d="M12 4v11M7 10l5 5 5-5M5 19h14"/>', 18)
I_CHECK = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>'
I_X = svg('<path d="M6 6l12 12M18 6L6 18"/>', 24)
I_CHEV = svg('<path d="M9 6l6 6-6 6"/>', 18)
I_CHEVD = svg('<path d="M6 9l6 6 6-6"/>', 18)
I_IG = svg('<rect x="4" y="4" width="16" height="16" rx="5"/><circle cx="12" cy="12" r="3.6"/><circle cx="17" cy="7" r="0.6" fill="#4A2E1E"/>', 22, 2)
G = ('<svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 8 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/>'
     '<path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 8 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/>'
     '<path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/>'
     '<path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>')
def stars(n=5, s=16):
    st = ''
    for i in range(5):
        f = '#F2A541' if i < n else '#FFFFFF'
        st += f'<svg width="{s}" height="{s}" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l2.7 5.6 6.1.8-4.5 4.2 1.1 6.1L12 16.8l-5.4 2.9 1.1-6.1-4.5-4.2 6.1-.8z" fill="{f}" stroke="#4A2E1E" stroke-width="1.8" stroke-linejoin="round"/></svg>'
    return f'<span style="display:inline-flex;gap:2px" aria-label="{n} de 5 estrellas">{st}</span>'

def cart(n=0):
    b = f'<span class="badge">{n}</span>' if n else ''
    return f'<a href="#" class="cart" aria-label="Carrito{f", {n} productos" if n else ""}">{I_BAG}{b}</a>'

# ---------- piezas de celular ----------
def mh(back=False, n=0, logo=True):
    left = f'<a href="#" class="ib" aria-label="Volver">{I_BACK}</a>' if back else f'<button class="ib" aria-label="Menú">{I_MENU}</button>'
    mid = '<a href="#" class="logo">Noah’s space</a>' if logo else ''
    return f'<div class="mh">{left}{mid}{cart(n)}</div>'

def thumb(k, h=96, r=12, big=False):
    name, im, kind = PROD[k]
    if kind == 'print':
        return f'<img src="{img(im)}" alt="{name}" style="width:100%;height:{h}px;object-fit:cover;display:block;border-radius:{r}px">'
    return f'<div style="height:{h}px;background:#F6B7AE;border-radius:{r}px;display:flex;align-items:center;justify-content:center"><img src="{img(im)}" alt="Sticker {name.lower()}" style="height:{int(h*0.78)}px;display:block"></div>'

def tile(k, h=96, tag='', fs=14, pad=8):
    name, im, kind = PROD[k]
    t = f'<span class="tag {"ag" if tag=="Agotado" else "or"}" style="position:absolute;left:{pad+6}px;top:{pad+6}px">{tag}</span>' if tag else ''
    return (f'<div class="card" style="padding:{pad}px;border-radius:18px;position:relative">{thumb(k,h)}{t}'
            f'<p class="p" style="margin-top:8px;font-size:{fs}px;font-weight:800;line-height:1.25">{name}</p><p class="p" style="font-size:{fs}px">$[precio]</p></div>')

def phone(inner, cap):
    return (f'<div style="display:flex;flex-direction:column;gap:12px;align-items:flex-start">'
            f'<p class="t" style="font-size:20px;line-height:28px">{cap}</p>'
            f'<div class="ph"><div class="sc">{inner}</div></div></div>')

def mboard(title, phones):
    body = (f'<div style="width:1360px;height:880px;box-sizing:border-box;padding:32px 0 0;background:#FFFFFF;color:#4A2E1E;font-family:\'Nunito\',sans-serif;'
            f'display:flex;justify-content:space-evenly;align-items:flex-start">{"".join(phone(i,c) for c,i in phones)}</div>')
    return doc(title, body)

def sec(title, more=''):
    m = f'<a href="#" style="font-size:14px;font-weight:800">{more}</a>' if more else ''
    return f'<div class="row" style="margin-bottom:10px"><p class="t" style="font-size:20px">{title}</p>{m}</div>'

def field(label, val='', full=False, icon=''):
    return f'<div><span class="lab">{label}</span><div class="in{" full" if full else ""}">{val}{icon}</div></div>'

def opt(txt, on=False, extra=''):
    return f'<div class="opt{" on" if on else ""}"><span class="dot"></span><span style="flex:1">{txt}</span>{extra}</div>'

def mailclub_card(m=True):
    return f'''<div style="margin:50px 16px 0;background:#F2A541;border:2.5px solid #4A2E1E;border-radius:24px;padding:16px 18px 18px;position:relative">
<img src="{img('gris')}" alt="" style="position:absolute;left:22px;top:-48px;width:74px;clip-path:inset(0 0 42% 0)">
<img src="{img('sobre')}" alt="" style="position:absolute;right:-6px;bottom:-6px;width:96px">
<p class="t" style="font-size:23px">¡Unite a mi mail club!</p>
<p class="p" style="margin:6px 0 12px;font-size:14px;line-height:1.45;max-width:210px">Comprá hasta el 20 para recibir la carta de diciembre. En papel o digital, sin suscripción.</p>
<a href="#" class="btn dark" style="display:inline-block;padding:12px 18px;font-size:14px">Quiero mi carta</a></div>'''

# ===== Celular 1: inicio, catálogo, ficha =====
m_inicio = f'''{mh(n=0)}
<div style="height:180px;overflow:hidden;margin:6px 16px 0;background:#C3D9B3;border:2.5px solid #4A2E1E;border-radius:26px"><img src="{img('perfil')}" alt="Autorretrato de Noah con gorro rojo" style="width:250px;display:block;margin:0 auto"></div>
<div style="padding:14px 22px 0"><h1 class="t" style="font-size:30px">Hola, soy Noah</h1><p class="p" style="margin-top:8px;font-size:15px;line-height:1.5">Dibujo desde Tucumán. Stickers, prints, pins, llaveros y mis dibujos en PNG.</p></div>
{mailclub_card()}
<div style="padding:16px 16px 0;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px">{tile('corona',66)}{tile('cafe',66)}</div>
<div class="card" role="dialog" aria-label="Cookies" style="position:absolute;left:10px;right:10px;bottom:10px;padding:16px;border-radius:22px;box-shadow:0 -6px 0 rgba(74,46,30,0.12)">
<p class="t" style="font-size:18px">¿Te molestan unas cookies?</p>
<p class="p" style="margin:6px 0 12px;font-size:14px;line-height:1.45">Las usamos para saber cómo llegás a la tienda y medir la publicidad. Solo se activan si aceptás. <a href="#" style="font-weight:800">Más info</a></p>
<div style="display:flex;gap:8px"><a href="#" class="btn dark" style="flex:1;padding:12px;font-size:14px">Aceptar</a><a href="#" class="btn out" style="flex:1;padding:12px;font-size:14px">Solo las necesarias</a></div></div>'''

m_catalogo = f'''{mh(n=2)}
<div style="padding:10px 16px 0"><h1 class="t" style="font-size:28px;margin:0 6px 12px">Tienda</h1>
<div class="in" style="border-radius:999px">Buscar stickers, prints y más{I_SEARCH}</div></div>
<div style="display:flex;gap:8px;padding:12px 16px 0;overflow:hidden"><a href="#" class="chip on">Todo</a><a href="#" class="chip">Stickers</a><a href="#" class="chip">Prints</a><a href="#" class="chip">Pins</a><a href="#" class="chip">Llaveros</a></div>
<div class="row" style="padding:14px 16px 0;align-items:center;gap:6px"><span style="font-size:13px;white-space:nowrap" class="mu">24 productos</span>
<span style="display:flex;gap:8px"><a href="#" class="chip" style="gap:4px;height:36px;padding:0 11px;font-size:13px">{I_FILTER}Filtrar</a><a href="#" class="chip" style="gap:2px;height:36px;padding:0 11px;font-size:13px">Novedades{I_CHEVD}</a></span></div>
<div style="padding:12px 16px 0;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px">
{tile('corona',96,'También en PNG')}{tile('abrigos',96)}{tile('gris',96,'Agotado')}{tile('amigas',96)}{tile('chicas',96)}{tile('naranja',96)}</div>'''

m_ficha = f'''{mh(back=True, n=2)}
<div style="margin:8px 16px 0;height:220px;background:#F6B7AE;border:2.5px solid #4A2E1E;border-radius:26px;display:flex;align-items:center;justify-content:center;position:relative">
<img src="{img('gris')}" alt="Sticker gato gris" style="height:170px;transform:rotate(-5deg)"><span class="tag ag" style="position:absolute;left:14px;top:14px">Sticker agotado</span></div>
<div style="padding:16px 20px 0"><h1 class="t" style="font-size:28px">Gato gris</h1>
<div class="row" style="margin-top:4px;align-items:center"><span style="font-size:18px;font-weight:800">$[precio]</span><span style="display:flex;gap:6px;align-items:center;font-size:13px">{stars(5,14)} 2 reseñas</span></div>
<p class="lab" style="margin-top:12px">Formato</p>
<div role="radiogroup" aria-label="Formato" style="display:flex;gap:8px">
<div style="flex:1;height:52px;border:2.5px dashed #9C8A7E;border-radius:16px;color:#6B5344;display:flex;flex-direction:column;align-items:center;justify-content:center;font-size:14px;font-weight:800;line-height:1.15">Sticker físico<span style="font-size:12px;font-weight:600">Agotado</span></div>
<div style="flex:1;height:52px;border:2.5px solid #4A2E1E;border-radius:16px;background:#F2A541;display:flex;flex-direction:column;align-items:center;justify-content:center;font-size:14px;font-weight:800;line-height:1.15">PNG digital<span style="font-size:12px;font-weight:600">Se descarga al pagar</span></div></div>
<a href="#" class="btn red" style="margin-top:12px">Agregar al carrito</a>
<p class="p mu" style="margin-top:8px;font-size:13px;line-height:1.45">El sticker en papel se agotó. La versión en PNG sigue disponible.</p>
<div style="margin-top:14px">{sec('Reseñas')}
<div style="border-top:2px solid #E6EDDC;padding-top:10px"><div class="row"><b style="font-size:14px">Cami</b>{stars(5,13)}</div><p class="p" style="font-size:14px;line-height:1.45;margin-top:2px">Llegó súper bien cuidado y es más lindo en persona.</p></div></div></div>'''

# ===== Celular 2: carrito, checkout, transferencia =====
def citem(k, fmt, qty=True, ag=False):
    name = PROD[k][0]
    q = (f'<div style="display:flex;align-items:center;border:2px solid #4A2E1E;border-radius:999px;height:36px"><button class="ib" style="width:36px;height:32px;font-size:18px;font-weight:800" aria-label="Restar">−</button>'
         f'<span style="width:20px;text-align:center;font-weight:800">1</span><button class="ib" style="width:36px;height:32px;font-size:18px;font-weight:800" aria-label="Sumar">+</button></div>') if qty else '<span class="mu" style="font-size:13px">1 descarga</span>'
    return (f'<div style="display:flex;gap:12px;padding:12px 0;border-bottom:2px solid #E6EDDC"><div style="width:76px;flex-shrink:0">{thumb(k,76)}</div>'
            f'<div style="flex:1;min-width:0"><div class="row"><b style="font-size:15px">{name}</b><a href="#" class="ib" style="width:32px;height:32px" aria-label="Quitar">{I_TRASH}</a></div>'
            f'<p class="p mu" style="font-size:13px;margin-top:-4px">{fmt}</p><div class="row" style="margin-top:6px;align-items:center">{q}<b style="font-size:15px">$[precio]</b></div></div></div>')

m_carrito = f'''{mh(back=True, n=3, logo=False).replace('<a href="#" class="cart"', '<p class="t" style="font-size:22px">Tu carrito</p><a href="#" class="cart"')}
<div style="padding:6px 20px 0">
{citem('cafe','Papel A5, va por correo')}
<div style="display:flex;gap:12px;padding:12px 0;border-bottom:2px solid #E6EDDC"><div style="width:76px;height:76px;flex-shrink:0;background:#F2A541;border-radius:12px;display:flex;align-items:center;justify-content:center"><img src="{img('sobre')}" alt="Carta del mail club" style="width:66px"></div>
<div style="flex:1"><div class="row"><b style="font-size:15px">Mail club: carta de diciembre</b></div><p class="p mu" style="font-size:13px">En papel, llega en diciembre</p><div class="row" style="margin-top:8px"><span></span><b style="font-size:15px">$[precio]</b></div></div></div>
{citem('corona','PNG digital', qty=False)}
<div style="padding-top:14px;display:flex;flex-direction:column;gap:6px;font-size:15px">
<div class="row"><span>Subtotal</span><b>$[subtotal]</b></div>
<div class="row"><span>Envío</span><span class="mu">Se calcula con tu provincia</span></div></div>
<a href="#" class="btn red" style="margin-top:16px">Iniciar compra</a>
<a href="#" class="btn" style="margin-top:4px;font-size:15px">Seguir comprando</a></div>'''

m_checkout = f'''{mh(back=True, n=3, logo=False).replace('<a href="#" class="cart"', '<p class="t" style="font-size:22px">Finalizar compra</p><a href="#" class="cart"')}
<div style="padding:4px 20px 0;display:flex;flex-direction:column;gap:7px">
<div class="row" style="align-items:center"><p class="t" style="font-size:18px">1. Tus datos</p><a href="#" style="font-size:13px;font-weight:800">Ya tengo cuenta</a></div>
{field('Email','cami@correo.com',True)}
{field('Nombre y apellido','Camila Pérez',True)}
<p class="t" style="font-size:18px;margin-top:4px">2. Envío</p>
{field('Provincia','Tucumán',True,I_CHEVD)}
{field('Dirección','Calle, número, piso')}
<div style="background:#E6EDDC;border-radius:14px;padding:10px 14px;font-size:14px;line-height:1.4"><b>Andreani a Tucumán: $[envío]</b><br>Un solo envío por pedido, en sobre carta.</div>
<p class="t" style="font-size:18px;margin-top:4px">3. Pago</p>
{opt('Mercado Pago')}
{opt('Transferencia bancaria', True)}</div>
<div style="position:absolute;left:0;right:0;bottom:0;background:#FFFFFF;border-top:2.5px solid #4A2E1E;padding:12px 20px 16px">
<div class="row" style="font-size:15px"><span>Total</span><b style="font-size:18px">$[total]</b></div>
<a href="#" class="btn red" style="margin-top:8px">Confirmar pedido</a></div>'''

def dato(lbl, val, copy=True):
    c = f'<button class="ib" style="width:40px;height:40px;border:2px solid #4A2E1E;border-radius:12px;background:#FFFFFF" aria-label="Copiar {lbl.lower()}">{I_COPY}</button>' if copy else ''
    return f'<div class="row" style="align-items:center;padding:8px 0;border-bottom:2px solid #E6EDDC"><div><p class="p mu" style="font-size:12px;font-weight:800">{lbl}</p><p class="p" style="font-size:16px;font-weight:800">{val}</p></div>{c}</div>'

m_transf = f'''{mh(n=0)}
<div style="padding:8px 20px 0"><p class="p mu" style="font-size:14px;font-weight:800">Pedido #1043</p><h1 class="t" style="font-size:26px;margin-top:2px">Te reservamos todo por 48 horas</h1></div>
<div style="margin:12px 16px 0;background:#F2A541;border:2.5px solid #4A2E1E;border-radius:20px;padding:12px 16px;display:flex;align-items:center;justify-content:space-between">
<span style="font-size:14px;font-weight:800;line-height:1.3">Tiempo para<br>subir el comprobante</span><span class="t" style="font-size:30px" aria-label="Quedan 47 horas y 12 minutos">47:12:05</span></div>
<div style="padding:6px 20px 0">{dato('Alias','[alias]')}{dato('CBU','[CBU]')}{dato('Titular','[titular de la cuenta]',False)}
<div class="row" style="padding:10px 0 0;align-items:center"><span style="font-weight:800">Total a transferir</span><span class="t" style="font-size:24px">$[total]</span></div></div>
<div style="margin:12px 16px 0;border:2.5px dashed #4A2E1E;border-radius:20px;padding:14px;text-align:center;background:#FAFCF7">
<div style="display:flex;justify-content:center">{I_UP}</div><p class="p" style="font-weight:800;font-size:15px;margin-top:4px">Subí el comprobante</p><p class="p mu" style="font-size:13px">Es obligatorio. Imagen o PDF, hasta 5 MB.</p>
<a href="#" class="btn dark" style="display:inline-block;margin-top:10px;padding:11px 20px;font-size:14px">Elegir archivo</a></div>
<p class="p mu" style="margin:10px 20px 0;font-size:13px;line-height:1.45">También te mandamos estos datos por email. Si en 48 horas no hay comprobante, el pedido se cancela.</p>'''

# ===== Celular 3: confirmado, seguimiento, ingresar =====
m_ok = f'''{mh(n=0)}
<div style="text-align:center;padding:4px 24px 0"><img src="{img('sobre')}" alt="" style="width:150px;display:block;margin:0 auto">
<h1 class="t" style="font-size:28px;margin-top:4px">¡Gracias por tu compra!</h1>
<p class="p" style="margin-top:8px;font-size:15px;line-height:1.5">Pedido <b>#1043</b>. Te mandamos el detalle a cami@correo.com.</p></div>
<div class="card" style="margin:16px 16px 0;padding:14px 16px">
<p class="t" style="font-size:17px">Ya podés descargar</p>
<div class="row" style="margin-top:8px;align-items:center"><span style="display:flex;gap:10px;align-items:center"><span style="width:44px;height:44px;background:#F6B7AE;border-radius:10px;display:flex;align-items:center;justify-content:center"><img src="{img('negro')}" alt="" style="height:34px"></span><b style="font-size:14px">Gato con corona<br><span class="mu" style="font-weight:600">PNG</span></b></span>
<a href="#" class="btn out" style="padding:10px 14px;font-size:14px;display:flex;gap:6px;align-items:center">{I_DOWN}Descargar</a></div></div>
<div class="card" style="margin:12px 16px 0;padding:14px 16px;background:#E6EDDC">
<p class="t" style="font-size:17px">Lo que va por correo</p><p class="p" style="font-size:14px;line-height:1.45;margin-top:4px">Print café y la carta de diciembre salen de Tucumán en sobre carta. Cuando se despachen te llega el número de seguimiento.</p></div>
<div style="padding:14px 16px 0"><a href="#" class="btn red">Seguir mi pedido</a>
<a href="#" class="btn" style="margin-top:4px;font-size:15px;display:flex;gap:8px;align-items:center;justify-content:center">{G}Guardar mis pedidos con Google</a></div>'''

def paso(t, sub, st):  # st: ok | now | todo
    c = {'ok': '#4A2E1E', 'now': '#F2A541', 'todo': '#FFFFFF'}[st]
    ic = I_CHECK if st == 'ok' else ''
    return (f'<div style="display:flex;gap:12px"><div style="display:flex;flex-direction:column;align-items:center"><span style="width:28px;height:28px;border-radius:50%;border:2.5px solid #4A2E1E;background:{c};box-sizing:border-box;display:flex;align-items:center;justify-content:center">{ic}</span>'
            f'<span style="flex:1;width:2.5px;background:#4A2E1E;min-height:18px"></span></div><div style="padding-bottom:14px"><p class="p" style="font-weight:800;font-size:15px">{t}</p><p class="p mu" style="font-size:13px;line-height:1.4">{sub}</p></div></div>')

m_seg = f'''{mh(n=0)}
<div style="padding:8px 20px 0"><p class="p mu" style="font-size:14px;font-weight:800">Pedido #1043</p><h1 class="t" style="font-size:28px;margin-top:2px">Tu pedido está en camino</h1>
<p class="p" style="margin-top:6px;font-size:14px;line-height:1.45">Podés ver esta página con el link del email, sin tener cuenta.</p></div>
<div style="padding:16px 22px 0">
{paso('Pedido recibido','3 de diciembre','ok')}{paso('Pago confirmado','3 de diciembre','ok')}
{paso('Despachado','5 de diciembre. Andreani, envío [número]','now')}
<div style="display:flex;gap:12px"><span style="width:28px;height:28px;border-radius:50%;border:2.5px solid #4A2E1E;box-sizing:border-box;flex-shrink:0"></span><div><p class="p" style="font-weight:800;font-size:15px">Entregado</p><p class="p mu" style="font-size:13px">Cuando llegue, vas a poder dejar una reseña.</p></div></div></div>
<div style="padding:14px 16px 0"><a href="#" class="btn dark">Ver el envío en Andreani</a></div>
<div class="card" style="margin:14px 16px 0;padding:12px 14px">
<div style="display:flex;gap:10px;align-items:center"><div style="width:52px">{thumb('cafe',52,8)}</div><span style="flex:1;font-size:14px"><b>Print café</b><br><span class="mu">Papel A5</span></span></div>
<div style="display:flex;gap:10px;align-items:center;margin-top:8px"><div style="width:52px;height:52px;background:#F2A541;border-radius:8px;display:flex;align-items:center;justify-content:center"><img src="{img('sobre')}" alt="" style="width:44px"></div><span style="flex:1;font-size:14px"><b>Carta de diciembre</b><br><span class="mu">Mail club, en papel</span></span></div></div>'''

m_login = f'''{mh(back=True, n=0)}
<div style="padding:6px 22px 0;text-align:center"><img src="{img('naranja')}" alt="" style="width:92px;display:block;margin:0 auto"><h1 class="t" style="font-size:28px;margin-top:6px">Ingresá a tu cuenta</h1>
<p class="p" style="margin-top:6px;font-size:14px;line-height:1.45">Para ver tus pedidos y descargas. Para comprar no hace falta.</p></div>
<div style="padding:16px 20px 0;display:flex;flex-direction:column;gap:12px">
<a href="#" class="btn out" style="display:flex;gap:10px;align-items:center;justify-content:center">{G}Continuar con Google</a>
<div style="display:flex;align-items:center;gap:10px;font-size:13px" class="mu"><span style="flex:1;height:2px;background:#E6EDDC"></span>o con tu email<span style="flex:1;height:2px;background:#E6EDDC"></span></div>
{field('Email','tu@email.com')}
{field('Contraseña','••••••••',True)}
<a href="#" style="font-size:14px;font-weight:800;align-self:flex-end">Me olvidé la contraseña</a>
<a href="#" class="btn red">Ingresar</a>
<p class="p" style="text-align:center;font-size:14px">¿Primera vez? <a href="#" style="font-weight:800">Creá tu cuenta</a></p></div>'''

# ===== Celular 4: mi cuenta, sobre mí, mail club =====
def pedido(n, fecha, est, cls, extra=''):
    return (f'<div class="card" style="padding:12px 14px;border-radius:18px"><div class="row" style="align-items:center"><b style="font-size:15px">Pedido #{n}</b><span class="tag {cls}">{est}</span></div>'
            f'<p class="p mu" style="font-size:13px;margin-top:2px">{fecha}</p>{extra}</div>')
m_cuenta = f'''{mh(n=0)}
<div style="padding:8px 20px 0"><h1 class="t" style="font-size:28px">Hola, Cami</h1></div>
<div role="tablist" style="display:flex;gap:8px;padding:12px 20px 0"><a href="#" class="chip on">Pedidos</a><a href="#" class="chip">Descargas</a><a href="#" class="chip">Mis datos</a></div>
<div style="padding:14px 16px 0;display:flex;flex-direction:column;gap:10px">
{pedido('1043','3 de diciembre, 3 productos','En camino','or','<a href="#" style="font-size:14px;font-weight:800;display:inline-block;margin-top:6px">Seguir el envío</a>')}
{pedido('1031','18 de noviembre, transferencia','Falta el comprobante','ag','<a href="#" class="btn dark" style="margin-top:8px;padding:10px;font-size:14px">Subir comprobante</a>')}
{pedido('0987','2 de octubre, 2 productos','Entregado','ok','<a href="#" style="font-size:14px;font-weight:800;display:inline-block;margin-top:6px">Dejar una reseña</a>')}</div>
<div style="padding:16px 20px 0">{sec('Descargas','Ver todas')}
<div class="row" style="align-items:center"><span style="display:flex;gap:10px;align-items:center"><span style="width:44px;height:44px;background:#F6B7AE;border-radius:10px;display:flex;align-items:center;justify-content:center"><img src="{img('negro')}" alt="" style="height:34px"></span><b style="font-size:14px">Gato con corona<br><span class="mu" style="font-weight:600">PNG</span></b></span>
<a href="#" class="btn out" style="padding:10px 14px;font-size:14px;display:flex;gap:6px;align-items:center">{I_DOWN}Descargar</a></div></div>'''

m_sobre = f'''{mh(n=0)}
<div style="height:180px;overflow:hidden;margin:6px 16px 0;background:#C3D9B3;border:2.5px solid #4A2E1E;border-radius:26px"><img src="{img('perfil')}" alt="Autorretrato de Noah con gorro rojo" style="width:250px;display:block;margin:0 auto"></div>
<div style="padding:16px 22px 0"><h1 class="t" style="font-size:30px">Sobre mí</h1>
<p class="p" style="margin-top:8px;font-size:15px;line-height:1.55">[Acá va el texto de Noah: quién es, desde cuándo dibuja y qué le gusta dibujar.]</p>
<p class="p" style="margin-top:10px;font-size:15px;line-height:1.55">Todo lo de la tienda lo dibujo yo en Tucumán y lo despacho una vez por semana.</p></div>
<div class="card" style="margin:46px 16px 0;padding:16px;background:#E6EDDC;position:relative">
<img src="{img('negro')}" alt="" style="position:absolute;right:22px;top:-46px;width:70px;clip-path:inset(0 0 42% 0)">
<p class="t" style="font-size:19px">¿Querés un dibujo para vos?</p><p class="p" style="margin:6px 0 12px;font-size:14px;line-height:1.45">Tomo comisiones. Contame qué tenés en mente.</p>
<a href="#" class="btn dark" style="display:inline-block;padding:11px 18px;font-size:14px">Ver comisiones</a></div>
<div style="padding:14px 16px 0"><a href="#" class="btn out" style="display:flex;gap:8px;align-items:center;justify-content:center">{I_IG}Seguime en Instagram</a></div>'''

m_mail = f'''{mh(n=0)}
<div style="margin:8px 16px 0;background:#F2A541;border:2.5px solid #4A2E1E;border-radius:26px;padding:18px;position:relative;overflow:hidden">
<p class="p" style="font-size:13px;font-weight:800">Mail club</p><h1 class="t" style="font-size:28px;margin-top:2px;max-width:200px">La carta de diciembre</h1>
<p class="p" style="margin-top:8px;font-size:14px;line-height:1.45;max-width:190px">Comprá hasta el 20 para recibirla este mes.</p>
<img src="{img('sobre')}" alt="Sobre del mail club" style="position:absolute;right:-8px;bottom:-10px;width:130px"></div>
<div style="padding:14px 20px 0"><p class="p" style="font-size:15px;line-height:1.5">Una carta por mes con stickers y un print. Sin suscripción: comprás solo los meses que quieras.</p>
<p class="lab" style="margin-top:12px">Formato</p>
<div style="display:flex;flex-direction:column;gap:8px">{opt('En papel, llega por correo',True,'<b>$[precio]</b>')}{opt('Digital, en PNG','','<b>$[precio]</b>')}</div>
<a href="#" class="btn red" style="margin-top:12px">Quiero la carta de diciembre</a>
<div style="margin-top:16px">{sec('Cómo funciona')}
<ol style="margin:0;padding-left:20px;font-size:14px;line-height:1.5"><li>Comprás la carta antes del 20.</li><li>Noah la arma y la despacha el [día de despacho].</li><li>Te llega por correo, o la descargás si es digital.</li></ol></div></div>'''

# ===== Celular 5: mail club sin edición, menú, pie =====
def news(bg='#C3D9B3', title='Novedades por mail', txt='Te aviso cuando abre una carta nueva o subo dibujos.'):
    return f'''<div style="background:{bg};border:2.5px solid #4A2E1E;border-radius:22px;padding:16px">
<p class="t" style="font-size:20px">{title}</p><p class="p" style="margin:6px 0 10px;font-size:14px;line-height:1.45">{txt}</p>
<div style="display:flex;flex-direction:column;gap:8px"><div class="in">Tu email</div><a href="#" class="btn dark" style="padding:12px;font-size:15px">Suscribirme</a></div>
<p class="p" style="margin-top:8px;font-size:12px;line-height:1.4">Te llega un mail para confirmar. Te podés dar de baja con un clic.</p></div>'''

m_mail_vacio = f'''{mh(n=0)}
<div style="padding:8px 20px 0"><h1 class="t" style="font-size:28px">Mail club</h1></div>
<div style="margin:56px 16px 0;background:#FFFFFF;border:2.5px solid #4A2E1E;border-radius:26px;padding:20px 18px;position:relative;text-align:center">
<img src="{img('naranja')}" alt="" style="position:absolute;left:50%;margin-left:-40px;top:-52px;width:80px;clip-path:inset(0 0 42% 0)">
<p class="t" style="font-size:24px">La próxima edición abre pronto</p>
<p class="p" style="margin-top:8px;font-size:14px;line-height:1.5">La carta de diciembre ya cerró. Dejame tu email y te aviso cuando abra la de enero.</p></div>
<div style="padding:14px 16px 0">{news('#E6EDDC','Avisame cuando abra','Un mail cuando abra la carta nueva, y novedades de la tienda.')}</div>
<div style="padding:16px 20px 0">{sec('Cartas anteriores')}<div style="display:flex;gap:10px">
<div style="flex:1;background:#F2A541;border:2.5px solid #4A2E1E;border-radius:16px;height:70px;display:flex;align-items:center;justify-content:center"><img src="{img('sobre')}" alt="Carta de noviembre" style="height:58px"></div>
<div style="flex:1;background:#F6B7AE;border:2.5px solid #4A2E1E;border-radius:16px;height:70px;display:flex;align-items:center;justify-content:center"><img src="{img('sobre')}" alt="Carta de octubre" style="height:58px"></div></div></div>'''

def mlink(t, sub=''):
    return f'<a href="#" style="display:flex;justify-content:space-between;align-items:center;min-height:48px;border-bottom:2px solid #E6EDDC;text-decoration:none;font-size:17px;font-weight:800">{t}{I_CHEV}</a>'
m_menu = f'''<div class="mh"><button class="ib" aria-label="Cerrar menú">{I_X}</button><span class="logo">Noah’s space</span>{cart(0)}</div>
<div style="padding:10px 16px 0"><div class="in" style="border-radius:999px">Buscar en la tienda{I_SEARCH}</div></div>
<div style="padding:14px 22px 0"><p class="lab mu">Tienda</p>{mlink('Stickers')}{mlink('Prints')}{mlink('Pins y llaveros')}{mlink('Digitales')}
<p class="lab mu" style="margin-top:16px">Noah’s space</p>{mlink('Mail club')}{mlink('Sobre mí')}{mlink('Comisiones')}{mlink('Seguir mi pedido')}</div>
<div style="padding:16px 16px 0"><a href="#" class="btn out">Ingresar a mi cuenta</a></div>
<img src="{img('gris')}" alt="" style="position:absolute;right:20px;bottom:-30px;width:90px;transform:rotate(-8deg)">'''

m_pie = f'''<div style="padding:16px">{news()}</div>
<div style="background:#4A2E1E;color:#FFFFFF;margin-top:6px;padding:22px 22px 30px;position:relative;min-height:470px;box-sizing:border-box">
<img src="{img('naranja')}" alt="" style="position:absolute;right:26px;top:-44px;width:70px;clip-path:inset(0 0 40% 0)">
<p class="t" style="font-size:24px;color:#FFFFFF">Noah’s space</p><p class="p" style="margin-top:4px;font-size:14px;color:#E6EDDC">Dibujos hechos en Tucumán.</p>
<div style="display:grid;grid-template-columns:1fr 1fr;gap:4px 16px;margin-top:18px;font-size:15px;font-weight:800">
<a href="#" style="color:#FFFFFF;text-decoration:none;min-height:36px">Tienda</a><a href="#" style="color:#FFFFFF;text-decoration:none">Seguir mi pedido</a>
<a href="#" style="color:#FFFFFF;text-decoration:none;min-height:36px">Mail club</a><a href="#" style="color:#FFFFFF;text-decoration:none">Mi cuenta</a>
<a href="#" style="color:#FFFFFF;text-decoration:none;min-height:36px">Sobre mí</a><a href="#" style="color:#FFFFFF;text-decoration:none">Envíos</a>
<a href="#" style="color:#FFFFFF;text-decoration:none;min-height:36px">Comisiones</a><a href="#" style="color:#FFFFFF;text-decoration:none">Cookies</a></div>
<a href="#" style="margin-top:16px;display:inline-flex;gap:8px;align-items:center;background:#FFFFFF;border-radius:999px;padding:10px 16px;text-decoration:none;font-weight:800;font-size:14px">{I_IG}@[instagram de Noah]</a>
<p class="p" style="margin-top:18px;font-size:13px;color:#E6EDDC">Pagos con Mercado Pago o transferencia. Envíos por Andreani a todo el país.</p>
<p class="p" style="margin-top:10px;font-size:13px;color:#E6EDDC">© 2026 Noah’s space</p></div>'''

# ---------- escritorio ----------
NAV = ['Tienda', 'Mail club', 'Sobre mí', 'Comisiones']
def dh(act='', n=0):
    links = ''.join(f'<a href="#" style="text-decoration:none{";box-shadow:inset 0 -3px 0 #F2A541" if a==act else ""}">{a}</a>' for a in NAV)
    return (f'<header style="display:flex;align-items:center;justify-content:space-between;padding:22px 72px;border-bottom:2.5px solid #4A2E1E">'
            f'<a href="#" class="logo" style="font-size:28px">Noah’s space</a><nav style="display:flex;gap:34px;font-size:17px;font-weight:800">{links}</nav>'
            f'<span style="display:flex;gap:18px;align-items:center"><a href="#" class="ib" aria-label="Buscar">{I_SEARCH}</a><a href="#" style="text-decoration:none;font-size:17px;font-weight:800">Mi cuenta</a>{cart(n)}</span></header>')
def desk(title, inner, act='', n=0, bg='#FFFFFF'):
    return doc(title, f'<div style="width:1360px;height:880px;box-sizing:border-box;background:{bg};color:#4A2E1E;font-family:\'Nunito\',sans-serif;overflow:hidden;position:relative">{dh(act,n)}{inner}</div>')

def dtile(k, tag=''):
    return tile(k, 170, tag, 16, 10)

d_inicio = open('../direccion-visual/project/Web-Mix-1y3.dc.html', encoding='utf-8').read()
d_inicio_body = d_inicio.split('<x-dc>')[1].split('</x-dc>')[0]
d_inicio_body = re.sub(r'<helmet>.*?</helmet>', '', d_inicio_body, flags=re.S).strip()
cookie_d = '''<div class="card" role="dialog" aria-label="Cookies" style="position:absolute;left:72px;bottom:24px;width:560px;padding:18px 20px;border-radius:22px;display:flex;gap:18px;align-items:center;box-shadow:0 8px 0 rgba(74,46,30,0.15)">
<div style="flex:1"><p class="t" style="font-size:18px">¿Te molestan unas cookies?</p><p class="p" style="margin-top:4px;font-size:14px;line-height:1.45">Las usamos para saber cómo llegás a la tienda y medir la publicidad. Solo se activan si aceptás. <a href="#" style="font-weight:800">Más info</a></p></div>
<div style="display:flex;flex-direction:column;gap:8px;width:170px"><a href="#" class="btn dark" style="padding:11px;font-size:14px">Aceptar</a><a href="#" class="btn out" style="padding:11px;font-size:14px">Solo las necesarias</a></div></div>'''
d_inicio_body = d_inicio_body[:d_inicio_body.rindex('</div>')] + cookie_d + '</div>'
d_inicio = doc('Escritorio: inicio con cookies', d_inicio_body)

def check(t, on=False, n=''):
    bx = f'<span style="width:22px;height:22px;border:2px solid #4A2E1E;border-radius:6px;box-sizing:border-box;background:{"#4A2E1E" if on else "#FFFFFF"};display:flex;align-items:center;justify-content:center;flex-shrink:0">{I_CHECK if on else ""}</span>'
    return f'<label style="display:flex;gap:10px;align-items:center;min-height:36px;font-size:15px">{bx}<span style="flex:1">{t}</span><span class="mu" style="font-size:13px">{n}</span></label>'
d_catalogo = desk('Escritorio: catálogo', f'''<div style="display:flex;gap:40px;padding:28px 72px 0">
<aside style="width:230px;flex-shrink:0"><h1 class="t" style="font-size:40px">Tienda</h1>
<p class="lab" style="margin-top:22px">Categoría</p>{check('Stickers',True,'9')}{check('Prints',False,'8')}{check('Pins',False,'4')}{check('Llaveros',False,'3')}
<p class="lab" style="margin-top:18px">Formato</p>{check('Físico, por correo')}{check('Digital, en PNG')}
<p class="lab" style="margin-top:18px">Disponibilidad</p>{check('Ocultar agotados')}</aside>
<div style="flex:1;min-width:0"><div style="display:flex;gap:14px;align-items:center"><div class="in" style="flex:1;border-radius:999px">Buscar stickers, prints y más{I_SEARCH}</div><a href="#" class="chip" style="gap:4px;height:46px">Ordenar: novedades{I_CHEVD}</a></div>
<div style="display:flex;gap:8px;margin-top:14px;align-items:center"><span class="mu" style="font-size:14px;margin-right:6px">9 stickers</span><a href="#" class="chip on" style="height:34px;gap:6px">Stickers <span aria-hidden="true">×</span></a><a href="#" style="font-size:14px;font-weight:800">Limpiar filtros</a></div>
<div style="margin-top:18px;display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:18px">{dtile('corona','También en PNG')}{dtile('gris','Agotado')}{dtile('naranja')}{dtile('corona')}
{dtile('naranja','Nuevo')}{dtile('gris')}{dtile('corona')}{dtile('naranja')}</div></div></div>''', 'Tienda', 2)

d_ficha = desk('Escritorio: ficha de producto', f'''<div style="display:flex;gap:56px;padding:30px 72px 0">
<div style="width:560px;flex-shrink:0"><div style="height:470px;background:#E6EDDC;border:2.5px solid #4A2E1E;border-radius:30px;display:flex;align-items:center;justify-content:center;position:relative">
<div style="background:#FFFFFF;padding:14px;border:2.5px solid #4A2E1E;border-radius:10px;transform:rotate(-1.5deg);position:relative"><img src="{img('negro')}" alt="" style="position:absolute;right:30px;top:-60px;width:90px;clip-path:inset(0 0 40% 0)"><img src="{img('p1')}" alt="Print café" style="width:300px;height:380px;object-fit:cover;display:block"></div></div>
<div style="display:flex;gap:12px;margin-top:14px">{''.join(f'<div style="width:84px;height:84px;border:{"3px" if i==0 else "2px"} solid #4A2E1E;border-radius:14px;overflow:hidden;box-sizing:border-box"><img src="{img(k)}" alt="Foto {i+1} del print" style="width:100%;height:100%;object-fit:cover;display:block"></div>' for i,k in enumerate(['p1','p1','p1']))}</div></div>
<div style="flex:1;min-width:0"><p class="p mu" style="font-size:14px;font-weight:800"><a href="#">Tienda</a> / <a href="#">Prints</a></p>
<h1 class="t" style="font-size:46px;margin-top:6px">Print café</h1>
<div style="display:flex;gap:16px;align-items:center;margin-top:8px"><span style="font-size:24px;font-weight:800">$[precio]</span><span style="display:flex;gap:6px;align-items:center;font-size:14px">{stars(4,16)} <a href="#">3 reseñas</a></span></div>
<p class="p" style="margin-top:14px;font-size:16px;line-height:1.55;max-width:520px">[Descripción del print: qué muestra, tamaño, papel.] Sale de Tucumán en sobre carta, una vez por semana.</p>
<p class="lab" style="margin-top:18px">Formato</p>
<div style="display:flex;gap:10px;max-width:520px"><div style="flex:1;height:58px;border:2.5px solid #4A2E1E;border-radius:16px;background:#F2A541;display:flex;flex-direction:column;align-items:center;justify-content:center;font-weight:800;line-height:1.2">Papel A5<span style="font-size:13px;font-weight:600">Va por correo</span></div>
<div style="flex:1;height:58px;border:2.5px solid #4A2E1E;border-radius:16px;display:flex;flex-direction:column;align-items:center;justify-content:center;font-weight:800;line-height:1.2">PNG digital<span style="font-size:13px;font-weight:600">Se descarga al pagar</span></div></div>
<div style="display:flex;gap:10px;margin-top:14px;max-width:520px"><a href="#" class="btn red" style="flex:1">Agregar al carrito</a></div>
<p class="p mu" style="margin-top:10px;font-size:14px">Quedan 3 en papel. El envío se calcula según tu provincia.</p>
<div style="margin-top:22px;border-top:2.5px solid #E6EDDC;padding-top:16px;max-width:560px">{sec('Reseñas')}
<div style="display:grid;grid-template-columns:1fr 1fr;gap:16px">
<div><div class="row"><b>Cami</b>{stars(5,14)}</div><p class="p" style="font-size:14px;line-height:1.45;margin-top:4px">Llegó súper bien cuidado y es más lindo en persona.</p></div>
<div><div class="row"><b>Lu</b>{stars(4,14)}</div><p class="p" style="font-size:14px;line-height:1.45;margin-top:4px">Los colores son hermosos. Tardó un poco en llegar.</p></div></div></div></div></div>''', 'Tienda', 2)

def drow(k, fmt, qty=True):
    name = PROD[k][0]
    q = (f'<div style="display:flex;align-items:center;border:2px solid #4A2E1E;border-radius:999px;height:40px;width:118px;justify-content:space-between"><button class="ib" style="width:40px;height:36px;font-size:18px;font-weight:800" aria-label="Restar">−</button><b>1</b><button class="ib" style="width:40px;height:36px;font-size:18px;font-weight:800" aria-label="Sumar">+</button></div>') if qty else '<span class="mu" style="width:118px;font-size:14px">1 descarga</span>'
    return (f'<div style="display:flex;gap:18px;align-items:center;padding:16px 0;border-bottom:2px solid #E6EDDC"><div style="width:96px;flex-shrink:0">{thumb(k,96)}</div>'
            f'<div style="flex:1"><b style="font-size:17px">{name}</b><p class="p mu" style="font-size:14px">{fmt}</p></div>{q}<b style="width:110px;text-align:right;font-size:17px">$[precio]</b><a href="#" class="ib" aria-label="Quitar">{I_TRASH}</a></div>')
def resumen(btn='Iniciar compra', envio='<span class="mu">Se calcula con tu provincia</span>', extra=''):
    return (f'<div class="card" style="padding:22px 24px;border-radius:26px"><p class="t" style="font-size:24px">Resumen</p>'
            f'<div style="display:flex;flex-direction:column;gap:8px;margin-top:14px;font-size:16px"><div class="row"><span>Subtotal</span><b>$[subtotal]</b></div><div class="row"><span>Envío</span>{envio}</div>'
            f'<div class="row" style="border-top:2px solid #E6EDDC;padding-top:10px;margin-top:4px"><b>Total</b><b style="font-size:22px">$[total]</b></div></div>{extra}'
            f'<a href="#" class="btn red" style="margin-top:16px">{btn}</a></div>')
d_carrito = desk('Escritorio: carrito', f'''<div style="display:flex;gap:48px;padding:34px 72px 0">
<div style="flex:1"><h1 class="t" style="font-size:40px">Tu carrito</h1><div style="margin-top:10px">
{drow('cafe','Papel A5, va por correo')}
<div style="display:flex;gap:18px;align-items:center;padding:16px 0;border-bottom:2px solid #E6EDDC"><div style="width:96px;height:96px;flex-shrink:0;background:#F2A541;border-radius:12px;display:flex;align-items:center;justify-content:center"><img src="{img('sobre')}" alt="Carta del mail club" style="width:82px"></div><div style="flex:1"><b style="font-size:17px">Mail club: carta de diciembre</b><p class="p mu" style="font-size:14px">En papel, llega en diciembre</p></div><span class="mu" style="width:118px;font-size:14px">1 carta</span><b style="width:110px;text-align:right;font-size:17px">$[precio]</b><a href="#" class="ib" aria-label="Quitar">{I_TRASH}</a></div>
{drow('corona','PNG digital', False)}</div>
<a href="#" style="display:inline-block;margin-top:18px;font-weight:800">Seguir comprando</a></div>
<div style="width:380px;flex-shrink:0;padding-top:60px;position:relative"><img src="{img('naranja')}" alt="" style="position:absolute;left:40px;top:6px;width:80px;clip-path:inset(0 0 42% 0)">{resumen()}
<p class="p mu" style="margin-top:12px;font-size:14px;line-height:1.5">Todo lo físico viaja junto en un sobre carta: pagás un solo envío.</p></div></div>''', '', 3)

d_checkout = desk('Escritorio: checkout', f'''<div style="display:flex;gap:56px;padding:28px 72px 0">
<div style="flex:1;display:flex;flex-direction:column;gap:12px"><h1 class="t" style="font-size:38px">Finalizar compra</h1>
<div class="row" style="align-items:center;margin-top:4px"><p class="t" style="font-size:20px">1. Tus datos</p><span style="font-size:14px">¿Tenés cuenta? <a href="#" style="font-weight:800">Ingresá</a> o <a href="#" style="font-weight:800">seguí como invitada/o</a></span></div>
<div style="display:grid;grid-template-columns:1fr 1fr;gap:14px">{field('Email','cami@correo.com',True)}{field('Nombre y apellido','Camila Pérez',True)}</div>
<p class="t" style="font-size:20px;margin-top:6px">2. Envío</p>
<div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:14px">{field('Provincia','Tucumán',True,I_CHEVD)}{field('Ciudad','San Miguel de Tucumán',True)}{field('Código postal','4000',True)}</div>
{field('Dirección','Calle, número, piso y depto')}
<div style="background:#E6EDDC;border-radius:16px;padding:12px 16px;font-size:15px"><b>Andreani a Tucumán: $[envío].</b> Un solo envío por pedido, en sobre carta. Llega en [plazo de la zona].</div>
<p class="t" style="font-size:20px;margin-top:6px">3. Pago</p>
<div style="display:grid;grid-template-columns:1fr 1fr;gap:14px">{opt('Mercado Pago<br><span class="mu" style="font-size:13px">Tarjeta o dinero en cuenta</span>')}{opt('Transferencia bancaria<br><span class="mu" style="font-size:13px">Te reservamos el pedido 48 horas</span>',True)}</div></div>
<div style="width:380px;flex-shrink:0;padding-top:62px">{resumen('Confirmar pedido','<b>$[envío]</b>','<div style="margin-top:14px;display:flex;flex-direction:column;gap:6px;font-size:14px" class="mu"><span>Print café, papel A5</span><span>Carta de diciembre, en papel</span><span>Gato con corona, PNG</span></div>')}
<p class="p mu" style="margin-top:12px;font-size:13px;line-height:1.5">Al confirmar, los productos quedan reservados para vos.</p></div></div>''', '', 3)

d_transf = desk('Escritorio: transferencia', f'''<div style="display:flex;gap:56px;padding:34px 72px 0">
<div style="flex:1"><p class="p mu" style="font-size:16px;font-weight:800">Pedido #1043</p><h1 class="t" style="font-size:40px;margin-top:4px">Te reservamos todo por 48 horas</h1>
<p class="p" style="margin-top:10px;font-size:17px;line-height:1.5;max-width:600px">Transferí el total a esta cuenta y subí el comprobante. También te mandamos estos datos por email.</p>
<div class="card" style="margin-top:56px;padding:6px 22px 16px;max-width:620px;position:relative"><img src="{img('gris')}" alt="" style="position:absolute;right:40px;top:-58px;width:88px;clip-path:inset(0 0 42% 0)">{dato('Alias','[alias]')}{dato('CBU','[CBU]')}{dato('Titular','[titular de la cuenta]',False)}
<div class="row" style="padding-top:12px;align-items:center"><b style="font-size:17px">Total a transferir</b><span class="t" style="font-size:30px">$[total]</span></div></div></div>
<div style="width:440px;flex-shrink:0;display:flex;flex-direction:column;gap:16px;padding-top:26px">
<div style="background:#F2A541;border:2.5px solid #4A2E1E;border-radius:24px;padding:18px 22px;display:flex;align-items:center;justify-content:space-between"><span style="font-size:16px;font-weight:800;line-height:1.3">Tiempo para subir<br>el comprobante</span><span class="t" style="font-size:40px">47:12:05</span></div>
<div style="border:2.5px dashed #4A2E1E;border-radius:24px;padding:28px 22px;text-align:center;background:#FAFCF7"><div style="display:flex;justify-content:center">{I_UP}</div><p class="p" style="font-weight:800;font-size:18px;margin-top:6px">Subí el comprobante</p><p class="p mu" style="font-size:14px;margin-top:2px">Es obligatorio. Arrastralo acá o elegilo. Imagen o PDF, hasta 5 MB.</p><a href="#" class="btn dark" style="display:inline-block;margin-top:14px;padding:12px 24px;font-size:15px">Elegir archivo</a></div>
<p class="p mu" style="font-size:14px;line-height:1.5">Si en 48 horas no hay comprobante, el pedido se cancela y los productos vuelven a la tienda. A las 24 horas te mandamos un recordatorio.</p></div>
</div>''', '', 0)

d_ok = desk('Escritorio: pedido confirmado', f'''<div style="display:flex;gap:56px;padding:40px 72px 0;align-items:flex-start">
<div style="width:520px;flex-shrink:0"><img src="{img('sobre')}" alt="" style="width:220px;display:block"><h1 class="t" style="font-size:46px;margin-top:6px">¡Gracias por tu compra!</h1>
<p class="p" style="margin-top:12px;font-size:18px;line-height:1.5">Pedido <b>#1043</b>. Te mandamos el detalle a cami@correo.com.</p>
<div style="display:flex;gap:12px;margin-top:22px"><a href="#" class="btn red" style="padding:14px 26px">Seguir mi pedido</a><a href="#" class="btn out" style="padding:14px 22px">Seguir comprando</a></div>
<div class="card" style="margin-top:26px;padding:16px 20px;display:flex;gap:14px;align-items:center;background:#E6EDDC"><span style="flex:1;font-size:15px;line-height:1.45"><b>¿Querés guardar tus pedidos y descargas?</b><br>Creá tu cuenta con este mismo email.</span><a href="#" class="btn out" style="padding:11px 14px;font-size:14px;display:flex;gap:8px;align-items:center">{G}Con Google</a></div></div>
<div style="flex:1;display:flex;flex-direction:column;gap:16px;padding-top:40px">
<div class="card" style="padding:18px 22px"><p class="t" style="font-size:20px">Ya podés descargar</p>
<div class="row" style="margin-top:10px;align-items:center"><span style="display:flex;gap:12px;align-items:center"><span style="width:56px;height:56px;background:#F6B7AE;border-radius:12px;display:flex;align-items:center;justify-content:center"><img src="{img('negro')}" alt="" style="height:44px"></span><b>Gato con corona<br><span class="mu" style="font-weight:600;font-size:14px">PNG, el link vence en 24 horas</span></b></span><a href="#" class="btn out" style="padding:11px 16px;font-size:15px;display:flex;gap:6px;align-items:center">{I_DOWN}Descargar</a></div></div>
<div class="card" style="padding:18px 22px"><p class="t" style="font-size:20px">Lo que va por correo</p>
<div style="display:flex;gap:14px;margin-top:10px;align-items:center"><div style="width:56px">{thumb('cafe',56,10)}</div><span style="flex:1"><b>Print café</b><br><span class="mu" style="font-size:14px">Papel A5</span></span><b>$[precio]</b></div>
<div style="display:flex;gap:14px;margin-top:10px;align-items:center"><div style="width:56px;height:56px;background:#F2A541;border-radius:10px;display:flex;align-items:center;justify-content:center"><img src="{img('sobre')}" alt="" style="width:48px"></div><span style="flex:1"><b>Carta de diciembre</b><br><span class="mu" style="font-size:14px">Mail club, en papel</span></span><b>$[precio]</b></div>
<p class="p mu" style="margin-top:12px;font-size:14px">Sale de Tucumán en sobre carta. Cuando se despache te llega el número de seguimiento.</p></div></div></div>''')

d_seg = desk('Escritorio: seguimiento', f'''<div style="display:flex;gap:64px;padding:40px 72px 0">
<div style="width:520px;flex-shrink:0"><p class="p mu" style="font-size:16px;font-weight:800">Pedido #1043</p><h1 class="t" style="font-size:44px;margin-top:4px">Tu pedido está en camino</h1>
<p class="p" style="margin-top:10px;font-size:17px;line-height:1.5">Esta página es tuya: entrás con el link del email, sin cuenta.</p>
<div style="margin-top:26px">{paso('Pedido recibido','3 de diciembre','ok')}{paso('Pago confirmado','3 de diciembre, por transferencia','ok')}{paso('Despachado','5 de diciembre. Andreani, envío [número]','now')}
<div style="display:flex;gap:12px"><span style="width:28px;height:28px;border-radius:50%;border:2.5px solid #4A2E1E;box-sizing:border-box;flex-shrink:0"></span><div><p class="p" style="font-weight:800;font-size:15px">Entregado</p><p class="p mu" style="font-size:13px">Cuando llegue, vas a poder dejar una reseña.</p></div></div></div>
<a href="#" class="btn dark" style="display:inline-block;margin-top:22px;padding:14px 26px">Ver el envío en Andreani</a></div>
<div style="flex:1;padding-top:50px;position:relative"><img src="{img('naranja')}" alt="" style="position:absolute;right:50px;top:0;width:90px;clip-path:inset(0 0 42% 0)">
<div class="card" style="padding:20px 24px;border-radius:26px"><p class="t" style="font-size:22px">En este pedido</p>
<div style="display:flex;gap:14px;margin-top:14px;align-items:center"><div style="width:64px">{thumb('cafe',64,10)}</div><span style="flex:1"><b>Print café</b><br><span class="mu" style="font-size:14px">Papel A5</span></span><b>$[precio]</b></div>
<div style="display:flex;gap:14px;margin-top:12px;align-items:center"><div style="width:64px;height:64px;background:#F2A541;border-radius:10px;display:flex;align-items:center;justify-content:center"><img src="{img('sobre')}" alt="" style="width:54px"></div><span style="flex:1"><b>Carta de diciembre</b><br><span class="mu" style="font-size:14px">Mail club, en papel</span></span><b>$[precio]</b></div>
<div style="display:flex;gap:14px;margin-top:12px;align-items:center"><div style="width:64px">{thumb('corona',64,10)}</div><span style="flex:1"><b>Gato con corona</b><br><span class="mu" style="font-size:14px">PNG</span></span><a href="#" style="font-weight:800;font-size:14px">Descargar</a></div>
<div class="row" style="border-top:2px solid #E6EDDC;margin-top:16px;padding-top:12px"><span>Envío a San Miguel de Tucumán</span><b>$[envío]</b></div>
<div class="row" style="margin-top:6px"><b>Total</b><b style="font-size:20px">$[total]</b></div></div></div></div>''')

d_login = desk('Escritorio: ingresar y crear cuenta', f'''<div style="display:flex;justify-content:center;gap:40px;padding:56px 72px 0;position:relative">
<div class="card" style="width:440px;padding:28px 30px;border-radius:28px;position:relative"><img src="{img('naranja')}" alt="" style="position:absolute;left:36px;top:-56px;width:84px;clip-path:inset(0 0 42% 0)">
<h1 class="t" style="font-size:32px">Ingresá</h1><p class="p" style="margin-top:6px;font-size:15px">Para ver tus pedidos y descargas.</p>
<div style="display:flex;flex-direction:column;gap:12px;margin-top:18px"><a href="#" class="btn out" style="display:flex;gap:10px;align-items:center;justify-content:center">{G}Continuar con Google</a>
<div style="display:flex;align-items:center;gap:10px;font-size:13px" class="mu"><span style="flex:1;height:2px;background:#E6EDDC"></span>o con tu email<span style="flex:1;height:2px;background:#E6EDDC"></span></div>
{field('Email','tu@email.com')}{field('Contraseña','••••••••',True)}<a href="#" style="font-size:14px;font-weight:800;align-self:flex-end">Me olvidé la contraseña</a><a href="#" class="btn red">Ingresar</a></div></div>
<div class="card" style="width:440px;padding:28px 30px;border-radius:28px;background:#E6EDDC;position:relative"><img src="{img('gris')}" alt="" style="position:absolute;right:36px;top:-56px;width:84px;clip-path:inset(0 0 42% 0)">
<h2 class="t" style="font-size:32px">Creá tu cuenta</h2><p class="p" style="margin-top:6px;font-size:15px;line-height:1.45">Si ya compraste con este email, tus pedidos aparecen solos.</p>
<div style="display:flex;flex-direction:column;gap:12px;margin-top:18px"><a href="#" class="btn out" style="display:flex;gap:10px;align-items:center;justify-content:center">{G}Crear con Google</a>
<div style="display:flex;align-items:center;gap:10px;font-size:13px" class="mu"><span style="flex:1;height:2px;background:#C3D9B3"></span>o con tu email<span style="flex:1;height:2px;background:#C3D9B3"></span></div>
{field('Nombre','Cómo te llamás')}{field('Email','tu@email.com')}{field('Contraseña','Mínimo 8 caracteres')}<a href="#" class="btn dark">Crear cuenta</a></div></div></div>
<p class="p" style="text-align:center;margin-top:22px;font-size:15px">Para comprar no hace falta cuenta. <a href="#" style="font-weight:800">Seguí tu pedido con el link del email</a>.</p>''')

def dped(n, fecha, items, est, cls, acc):
    return (f'<div class="card" style="padding:16px 20px;display:flex;gap:20px;align-items:center;border-radius:20px"><div style="width:120px"><b style="font-size:17px">#{n}</b><p class="p mu" style="font-size:14px">{fecha}</p></div>'
            f'<span style="flex:1;font-size:15px">{items}</span><span class="tag {cls}" style="font-size:13px">{est}</span><span style="width:170px;text-align:right">{acc}</span></div>')
d_cuenta = desk('Escritorio: mi cuenta', f'''<div style="display:flex;gap:48px;padding:34px 72px 0">
<aside style="width:220px;flex-shrink:0"><h1 class="t" style="font-size:38px">Hola, Cami</h1>
<nav style="display:flex;flex-direction:column;gap:8px;margin-top:22px"><a href="#" class="chip on" style="height:46px">Mis pedidos</a><a href="#" class="chip" style="height:46px">Descargas</a><a href="#" class="chip" style="height:46px">Mis datos</a><a href="#" style="font-weight:800;margin-top:8px;padding-left:15px">Cerrar sesión</a></nav></aside>
<div style="flex:1;min-width:0"><p class="t" style="font-size:24px">Mis pedidos</p><div style="display:flex;flex-direction:column;gap:12px;margin-top:14px">
{dped('1043','3 de diciembre','Print café, carta de diciembre y Gato con corona (PNG)','En camino','or','<a href="#" style="font-weight:800">Seguir el envío</a>')}
{dped('1031','18 de noviembre','Print amigas','Falta el comprobante','ag','<a href="#" class="btn dark" style="padding:10px 14px;font-size:14px">Subir comprobante</a>')}
{dped('0987','2 de octubre','Gato naranja y Gato gris','Entregado','ok','<a href="#" style="font-weight:800">Dejar una reseña</a>')}</div>
<p class="t" style="font-size:24px;margin-top:28px">Descargas</p>
<div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px;margin-top:14px">
{''.join(f'<div class="card" style="padding:12px;display:flex;gap:12px;align-items:center;border-radius:18px"><div style="width:56px;flex-shrink:0">{thumb(k,56,10)}</div><span style="flex:1;font-size:14px"><b>{PROD[k][0]}</b><br><span class="mu">PNG</span></span><a href="#" class="ib" style="border:2px solid #4A2E1E;border-radius:12px" aria-label="Descargar {PROD[k][0]}">{I_DOWN}</a></div>' for k in ['corona','amigas','naranja'])}</div>
<p class="p mu" style="margin-top:10px;font-size:14px">Cada link vence a las 24 horas. Se renueva cada vez que entrás.</p></div></div>''')

dfoot = f'''<footer style="position:absolute;left:0;right:0;bottom:0;background:#4A2E1E;color:#FFFFFF;padding:28px 72px;display:flex;gap:56px;align-items:flex-start">
<img src="{img('naranja')}" alt="" style="position:absolute;left:96px;top:-46px;width:76px;clip-path:inset(0 0 40% 0)">
<div style="width:300px"><p class="t" style="font-size:26px;color:#FFFFFF">Noah’s space</p><p class="p" style="margin-top:4px;font-size:14px;color:#E6EDDC">Dibujos hechos en Tucumán. Pagos con Mercado Pago o transferencia, envíos por Andreani a todo el país.</p>
<a href="#" style="margin-top:12px;display:inline-flex;gap:8px;align-items:center;background:#FFFFFF;border-radius:999px;padding:9px 14px;text-decoration:none;font-weight:800;font-size:14px">{I_IG}@[instagram de Noah]</a></div>
<div style="display:grid;grid-template-columns:repeat(2,140px);gap:6px 20px;font-size:15px;font-weight:800">{''.join(f'<a href="#" style="color:#FFFFFF;text-decoration:none;min-height:30px">{t}</a>' for t in ['Tienda','Seguir mi pedido','Mail club','Mi cuenta','Sobre mí','Envíos','Comisiones','Cookies'])}</div>
<div style="flex:1;background:#C3D9B3;color:#4A2E1E;border-radius:22px;padding:16px 18px"><p class="t" style="font-size:20px">Novedades por mail</p><p class="p" style="font-size:14px;margin-top:4px">Te aviso cuando abre una carta nueva o subo dibujos.</p>
<div style="display:flex;gap:8px;margin-top:10px"><div class="in" style="flex:1">Tu email</div><a href="#" class="btn dark" style="padding:12px 18px;font-size:15px">Suscribirme</a></div>
<p class="p" style="font-size:12px;margin-top:6px">Te llega un mail para confirmar. Baja con un clic.</p></div></footer>'''
d_sobre = desk('Escritorio: sobre mí y pie de página', f'''<div style="display:flex;gap:56px;padding:30px 72px 0;align-items:flex-start">
<div style="width:400px;height:340px;flex-shrink:0;overflow:hidden;background:#C3D9B3;border:2.5px solid #4A2E1E;border-radius:32px"><img src="{img('perfil')}" alt="Autorretrato de Noah con gorro rojo" style="width:380px;display:block;margin:0 auto"></div>
<div style="flex:1"><h1 class="t" style="font-size:46px">Sobre mí</h1>
<p class="p" style="margin-top:12px;font-size:18px;line-height:1.55;max-width:600px">[Acá va el texto de Noah: quién es, desde cuándo dibuja y qué le gusta dibujar.]</p>
<p class="p" style="margin-top:10px;font-size:18px;line-height:1.55;max-width:600px">Todo lo de la tienda lo dibujo yo en Tucumán y lo despacho una vez por semana.</p>
<div style="display:flex;gap:12px;margin-top:20px"><a href="#" class="btn dark" style="padding:14px 24px">Ver comisiones</a><a href="#" class="btn out" style="padding:14px 22px;display:flex;gap:8px;align-items:center">{I_IG}Seguime en Instagram</a></div></div></div>
{dfoot}''', 'Sobre mí')

d_mail = desk('Escritorio: mail club', f'''<div style="display:flex;gap:56px;padding:70px 72px 0">
<div style="width:520px;flex-shrink:0;height:400px;background:#F2A541;border:2.5px solid #4A2E1E;border-radius:32px;position:relative">
<img src="{img('gris')}" alt="" style="position:absolute;left:46px;top:-2px;width:100px;clip-path:inset(0 0 42% 0);transform:translateY(-58px)">
<img src="{img('sobre')}" alt="Sobre del mail club" style="position:absolute;left:50%;top:50%;width:300px;transform:translate(-50%,-50%) rotate(-4deg)"></div>
<div style="flex:1"><p class="p" style="font-size:15px;font-weight:800">Mail club</p><h1 class="t" style="font-size:46px;margin-top:4px">La carta de diciembre</h1>
<p class="p" style="margin-top:10px;font-size:17px;line-height:1.55;max-width:560px">Una carta por mes con stickers y un print. Sin suscripción: comprás solo los meses que quieras. <b>Comprá hasta el 20 para recibirla este mes.</b></p>
<p class="lab" style="margin-top:18px">Formato</p><div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;max-width:560px">{opt('En papel, por correo',True,'<b>$[precio]</b>')}{opt('Digital, en PNG','','<b>$[precio]</b>')}</div>
<a href="#" class="btn red" style="display:inline-block;margin-top:14px;padding:15px 30px">Quiero la carta de diciembre</a></div></div>
<div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:20px;padding:46px 72px 0">
{''.join(f'<div class="card" style="padding:18px 20px;border-radius:22px;background:{bg}"><p class="t" style="font-size:30px">{n}</p><p class="p" style="margin-top:4px;font-size:15px;line-height:1.45">{t}</p></div>' for n,t,bg in [('1','Comprás la carta antes del 20.','#FFFFFF'),('2','Noah la arma y la despacha el [día de despacho].','#E6EDDC'),('3','Te llega por correo, o la descargás si es digital.','#F6B7AE')])}</div>''', 'Mail club')

# ---------- tableros ----------
boards = [
 ('M1-Tienda', 'Celular: inicio, tienda y producto', mboard('Celular: inicio, tienda y producto', [('Inicio, con el aviso de cookies', m_inicio), ('Tienda', m_catalogo), ('Producto agotado en papel', m_ficha)])),
 ('M2-Compra', 'Celular: carrito, checkout y transferencia', mboard('Celular: carrito, checkout y transferencia', [('Carrito', m_carrito), ('Checkout', m_checkout), ('Transferencia', m_transf)])),
 ('M3-Despues', 'Celular: confirmado, seguimiento e ingreso', mboard('Celular: confirmado, seguimiento e ingreso', [('Pedido confirmado', m_ok), ('Seguimiento sin cuenta', m_seg), ('Ingresar', m_login)])),
 ('M4-Cuenta', 'Celular: mi cuenta, sobre mí y mail club', mboard('Celular: mi cuenta, sobre mí y mail club', [('Mi cuenta', m_cuenta), ('Sobre mí', m_sobre), ('Mail club', m_mail)])),
 ('M5-Extras', 'Celular: mail club cerrado, menú y pie', mboard('Celular: mail club cerrado, menú y pie', [('Mail club sin carta abierta', m_mail_vacio), ('Menú', m_menu), ('Pie con newsletter', m_pie)])),
 ('D01-Inicio', 'Escritorio: inicio con cookies', d_inicio),
 ('D02-Tienda', 'Escritorio: tienda', d_catalogo),
 ('D03-Producto', 'Escritorio: producto', d_ficha),
 ('D04-Carrito', 'Escritorio: carrito', d_carrito),
 ('D05-Checkout', 'Escritorio: checkout', d_checkout),
 ('D06-Transferencia', 'Escritorio: transferencia', d_transf),
 ('D07-Confirmado', 'Escritorio: pedido confirmado', d_ok),
 ('D08-Seguimiento', 'Escritorio: seguimiento', d_seg),
 ('D09-Ingresar', 'Escritorio: ingresar y crear cuenta', d_login),
 ('D10-Cuenta', 'Escritorio: mi cuenta', d_cuenta),
 ('D11-Sobre-mi', 'Escritorio: sobre mí y pie', d_sobre),
 ('D12-Mail-club', 'Escritorio: mail club', d_mail),
]
canvas = {"v": 3, "createdOnFiles": {"v": 1, "at": "2026-12-08T18:30:00Z"}, "title": "Noah's space · Maquetas de la tienda",
          "launch": {"view": "canvas"}, "pages": [], "boards": {}, "order": [],
          "notes": {"t1": {"x": 0, "y": -260, "text": "Celular", "kind": "title1", "maxW": 2000},
                    "t2": {"x": 0, "y": 1940, "text": "Escritorio", "kind": "title1", "maxW": 2000}},
          "designSystems": []}
mi = di = 0
for f, t, html in boards:
    open(f'project/{f}.dc.html', 'w', encoding='utf-8').write(html)
    if f.startswith('M'):
        x, y = (mi % 3) * 1440, (mi // 3) * 1000; mi += 1
    else:
        x, y = (di % 3) * 1440, 2200 + (di // 3) * 1000; di += 1
    canvas['boards'][f'{f}.dc.html'] = {"x": x, "y": y, "w": 1360, "h": 880, "title": t}
    canvas['order'].append(f'{f}.dc.html')
json.dump(canvas, open('project/canvas.json', 'w', encoding='utf-8'), ensure_ascii=False)

# ---------- PDF ----------
pages = []
for f, t, html in boards:
    body = html.split('<x-dc>')[1].split('</x-dc>')[0]
    body = re.sub(r'<helmet>.*?</helmet>', '', body, flags=re.S)
    for k, v in B.items(): body = body.replace(f'/_blob/{v}', f'../direccion-visual/arte/{ARTE[k]}')
    pages.append(f'<section class="pg">{body}</section>')
css = CSS.replace('body{margin:0}', '').replace('a{color:#4A2E1E}a:hover{color:#B83A26}', 'a{color:#4A2E1E}')
cover = f'''<section class="pg" style="width:1360px;height:880px;box-sizing:border-box;background:#FFFFFF;color:#4A2E1E;font-family:'Nunito',sans-serif;display:flex;align-items:center;gap:64px;padding:80px">
<img src="../direccion-visual/arte/mini-noah.png" alt="" style="width:420px">
<div><h1 class="t" style="font-size:60px">Noah’s space<br>Maquetas de la tienda</h1>
<p class="p" style="font-size:20px;line-height:1.55;max-width:640px;margin-top:24px">Todas las pantallas de la tienda con el estilo que elegiste: fondo blanco, tu retrato, los gatos asomados y la letra DynaPuff. Primero el celular, de a tres pantallas por página, y después la compu.</p>
<p class="p" style="font-size:16px;line-height:1.5;max-width:640px;margin-top:18px">Lo que está entre corchetes, como [precio] o [alias], lo completás vos. Los nombres de productos, clientes y reseñas son de ejemplo.</p></div></section>'''
html = f'''<!doctype html><html lang="es"><head><meta charset="utf-8"><title>Noah's space · Maquetas</title>{FONTS}
<style>{css}@page{{size:1360px 880px;margin:0}}html,body{{margin:0}}.pg{{display:block;page-break-after:always;overflow:hidden;width:1360px;height:880px;position:relative}}a{{text-decoration:none}}</style></head><body>{cover}{''.join(pages)}</body></html>'''
open('maquetas-noah.html', 'w', encoding='utf-8').write(html)
print('ok', len(boards))
