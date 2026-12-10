# Genera las maquetas del panel de Noah (celular y escritorio) en la dirección "Salvia con gatitos",
# más sobria que la tienda. Salida: maquetas-panel.html, para imprimir a PDF con imprimir.py.
# Toma los estilos de base de las maquetas de la tienda para que las dos se vean igual.
import os, re
os.chdir(os.path.dirname(os.path.abspath(__file__)))

BASE = re.search(r'CSS = """(.*?)"""', open('../maquetas/generar.py', encoding='utf-8').read(), re.S).group(1)
BASE = BASE.replace('body{margin:0}', '').replace('a{color:#4A2E1E}a:hover{color:#B83A26}', 'a{color:#4A2E1E}')
ARTE = '../direccion-visual/arte/'
FONTS = ('<link rel="preconnect" href="https://fonts.googleapis.com">'
         '<link href="https://fonts.googleapis.com/css2?family=DynaPuff:wght@500;700&family=Nunito:wght@400;600;800&display=swap" rel="stylesheet">')

CSS = BASE + """
.ah{display:flex;align-items:center;gap:6px;padding:18px 18px 0;min-height:48px}
.ah .t{font-size:25px}
.ov{font-size:13px;font-weight:800;letter-spacing:.04em;text-transform:uppercase;color:#6B5344;margin:0}
.tab{position:absolute;left:0;right:0;bottom:0;height:74px;background:#FFFFFF;border-top:2px solid #E6EDDC;display:flex;justify-content:space-around;align-items:center;padding:0 6px 6px;box-sizing:border-box}
.tab a{display:flex;flex-direction:column;align-items:center;gap:3px;font-size:12px;font-weight:800;text-decoration:none;min-width:70px;padding:5px 0;border-radius:16px}
.tab a.on{background:#C3D9B3}
.tab .n{position:absolute;margin:-4px 0 0 26px;min-width:20px;height:20px;border-radius:10px;background:#B83A26;color:#FFFFFF;font-size:11px;display:flex;align-items:center;justify-content:center;border:2px solid #FFFFFF;box-sizing:border-box}
.it{padding:14px 16px;border-radius:18px}
.big{font-family:'DynaPuff',sans-serif;font-weight:700;font-size:30px;line-height:1}
.at{display:flex;gap:12px;align-items:center}
.sw{display:inline-block;vertical-align:middle;width:46px;height:28px;border-radius:14px;background:#E3DCD6;box-shadow:inset 0 0 0 2px #4A2E1E;position:relative;flex-shrink:0}
.sw:after{content:'';position:absolute;top:4px;left:4px;width:20px;height:20px;border-radius:50%;background:#FFFFFF;box-shadow:inset 0 0 0 2px #4A2E1E}
.sw.on{background:#4A2E1E}.sw.on:after{left:22px;box-shadow:none}
.ta{height:84px;align-items:flex-start;padding-top:12px;line-height:1.45}
.dim{position:absolute;inset:0;background:rgba(74,46,30,.5)}
.sh{position:absolute;left:0;right:0;bottom:0;background:#FFFFFF;border-radius:28px 28px 0 0;border-top:2.5px solid #4A2E1E;padding:12px 20px 24px;box-sizing:border-box}
.sh:before{content:'';display:block;width:48px;height:5px;border-radius:3px;background:#E3DCD6;margin:0 auto 14px}
.tag.rv{background:#F2A541}.tag.pd{background:#C3D9B3}.tag.ep{background:#FFFFFF}.tag.cm{background:#E6EDDC}.tag.en{background:#4A2E1E;color:#FFFFFF}.tag.cn{background:#E3DCD6;color:#6B5344;border-color:#6B5344}
.hint{font-size:13px;line-height:1.45;color:#6B5344;margin:6px 0 0}
.lnk{font-weight:800;font-size:14px}
.side{width:232px;flex-shrink:0;background:#E6EDDC;border-right:2.5px solid #4A2E1E;padding:26px 16px;box-sizing:border-box;display:flex;flex-direction:column;gap:4px}
.side a{display:flex;align-items:center;gap:12px;padding:11px 14px;border-radius:14px;font-size:16px;font-weight:800;text-decoration:none}
.side a.on{background:#FFFFFF;box-shadow:inset 0 0 0 2px #4A2E1E}
.side .n{margin-left:auto;min-width:24px;height:24px;border-radius:12px;background:#B83A26;color:#FFFFFF;font-size:12px;display:flex;align-items:center;justify-content:center}
.tb{width:100%;border-collapse:collapse;font-size:15px}
.tb th{text-align:left;font-size:13px;font-weight:800;color:#6B5344;padding:0 12px 10px;border-bottom:2px solid #E6EDDC}
.tb td{padding:13px 12px;border-bottom:2px solid #E6EDDC;vertical-align:middle}
.tb tr.sel td{background:#FFF3E0}
"""

# ---------- íconos ----------
def svg(paths, s=24, w=2.3, c='#4A2E1E'):
    return f'<svg width="{s}" height="{s}" viewBox="0 0 24 24" fill="none" stroke="{c}" stroke-width="{w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">{paths}</svg>'
P = {
 'home': '<path d="M4 11l8-6.5 8 6.5"/><path d="M6 10v9h12v-9"/>',
 'ped': '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6"/>',
 'prod': '<path d="M3 12l9-9h8v8l-9 9z"/><circle cx="15.5" cy="8.5" r="1.4"/>',
 'mas': '<circle cx="5" cy="12" r="1.2"/><circle cx="12" cy="12" r="1.2"/><circle cx="19" cy="12" r="1.2"/>',
 'back': '<path d="M15 5l-7 7 7 7"/>', 'chev': '<path d="M9 6l6 6-6 6"/>', 'chevd': '<path d="M6 9l6 6 6-6"/>',
 'search': '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>',
 'plus': '<path d="M12 5v14M5 12h14"/>', 'grip': '<path d="M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01"/>',
 'copy': '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a1 1 0 0 1 1-1h9"/>',
 'up': '<path d="M12 16V5M7 10l5-5 5 5M5 19h14"/>', 'file': '<path d="M7 3h7l4 4v14H7z"/><path d="M14 3v4h4"/>',
 'truck': '<path d="M3 7h11v9H3zM14 10h4l3 3v3h-7"/><circle cx="7" cy="17.5" r="1.8"/><circle cx="17" cy="17.5" r="1.8"/>',
 'clock': '<circle cx="12" cy="12" r="8"/><path d="M12 8v4l3 2"/>', 'alert': '<path d="M12 4l9 16H3z"/><path d="M12 10v4M12 17h.01"/>',
 'check': '<path d="M5 12.5l4.5 4.5L19 7.5"/>', 'x': '<path d="M6 6l12 12M18 6L6 18"/>',
 'eye': '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.6"/>',
 'cat': '<path d="M4 5l5 5h6l5-5v9a7 7 0 0 1-16 0z"/>', 'mail': '<rect x="3" y="5.5" width="18" height="13" rx="2"/><path d="M3.5 7l8.5 6 8.5-6"/>',
 'map': '<path d="M12 21s-6.5-6-6.5-11a6.5 6.5 0 0 1 13 0c0 5-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.3"/>',
 'cog': '<circle cx="12" cy="12" r="3"/><path d="M12 3v2.5M12 18.5V21M3 12h2.5M18.5 12H21M5.6 5.6l1.8 1.8M16.6 16.6l1.8 1.8M5.6 18.4l1.8-1.8M16.6 7.4l1.8-1.8"/>',
 'shop': '<path d="M4 9h16l-1 11H5z"/><path d="M8 9a4 4 0 0 1 8 0"/>', 'out': '<path d="M14 5h5v14h-5M10 8l-4 4 4 4M6 12h10"/>',
 'bell': '<path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 20.5a2 2 0 0 0 4 0"/>', 'phone': '<rect x="7" y="2.5" width="10" height="19" rx="2.5"/><path d="M11 18.5h2"/>',
 'folder': '<path d="M3 6h6l2 2h10v11H3z"/>', 'img': '<rect x="3.5" y="4.5" width="17" height="15" rx="2.5"/><circle cx="9" cy="10" r="1.8"/><path d="M4 18l5.5-5 4 3.5 2.5-2 4.5 3.5"/>',
}
def ic(k, s=22, w=2.3, c='#4A2E1E'): return svg(P[k], s, w, c)

# ---------- datos de ejemplo ----------
PROD = {  # clave: nombre, imagen, categoría
 'cafe': ('Print café', 'print-1.jpg', 'Prints'), 'abrigos': ('Print abrigos', 'print-2.jpg', 'Prints'),
 'amigas': ('Print amigas', 'print-3.jpg', 'Prints'), 'chicas': ('Print dos chicas', 'print-4.jpg', 'Prints'),
 'corona': ('Gato con corona', 'gato-negro.png', 'Stickers'), 'naranja': ('Gato naranja', 'gato-naranja.png', 'Stickers'),
 'gris': ('Gato gris', 'gato-gris.png', 'Stickers')}
def th(k, s=52, r=12):
    name, im, cat = PROD[k]
    if im.startswith('print'):
        return f'<img src="{ARTE}{im}" alt="" style="width:{s}px;height:{s}px;object-fit:cover;border-radius:{r}px;display:block;flex-shrink:0;box-shadow:inset 0 0 0 2px #4A2E1E">'
    return f'<span style="width:{s}px;height:{s}px;border-radius:{r}px;background:#F6B7AE;display:flex;align-items:center;justify-content:center;flex-shrink:0"><img src="{ARTE}{im}" alt="" style="height:{int(s*.8)}px"></span>'

EST = {'rv': 'Comprobante por revisar', 'pd': 'Para despachar', 'ep': 'Esperando pago', 'cm': 'En camino', 'en': 'Entregado', 'cn': 'Cancelado'}
def tag(e, txt=None): return f'<span class="tag {e}">{txt or EST[e]}</span>'

# ---------- piezas de celular ----------
def phone(inner, cap):
    return (f'<div style="display:flex;flex-direction:column;gap:12px;align-items:flex-start">'
            f'<p class="t" style="font-size:20px;line-height:28px">{cap}</p>'
            f'<div class="ph"><div class="sc">{inner}</div></div></div>')
def board(phones):
    return (f'<div style="width:1360px;height:880px;box-sizing:border-box;padding:32px 0 0;background:#FFFFFF;color:#4A2E1E;font-family:\'Nunito\',sans-serif;'
            f'display:flex;justify-content:space-evenly;align-items:flex-start">{"".join(phone(i, c) for c, i in phones)}</div>')

def ah(title, back=False, right='', over=''):
    b = f'<a href="#" class="ib" aria-label="Volver" style="margin-left:-12px">{ic("back", 26)}</a>' if back else ''
    o = f'<p class="ov">{over}</p>' if over else ''
    return f'<div class="ah">{b}<div style="flex:1;min-width:0">{o}<h1 class="t">{title}</h1></div>{right}</div>'

def tabbar(act, n=2):
    items = [('Inicio', 'home'), ('Pedidos', 'ped'), ('Productos', 'prod'), ('Más', 'mas')]
    out = ''
    for t, k in items:
        badge = f'<span class="n">{n}</span>' if t == 'Pedidos' and n else ''
        out += f'<a href="#" class="{"on" if t == act else ""}">{badge}{ic(k, 22)}{t}</a>'
    return f'<nav class="tab" aria-label="Secciones del panel">{out}</nav>'

def body(inner, pad='12px 16px 90px'):
    return f'<div style="padding:{pad};display:flex;flex-direction:column;gap:12px">{inner}</div>'

def field(label, val='', full=True, right='', cls='', hint=''):
    h = f'<p class="hint">{hint}</p>' if hint else ''
    return f'<div><span class="lab">{label}</span><div class="in {"full" if full else ""} {cls}">{val}{right}</div>{h}</div>'

def toggle(t, on, sub=''):
    s = f'<p class="hint" style="margin-top:2px">{sub}</p>' if sub else ''
    return f'<div class="row" style="align-items:center"><div><p class="p" style="font-size:15px;font-weight:800">{t}</p>{s}</div><span class="sw {"on" if on else ""}" role="switch" aria-checked="{"true" if on else "false"}"></span></div>'

def sheet(inner): return f'<div class="dim"></div><div class="sh" role="dialog">{inner}</div>'

def btn(t, cls='red', extra=''): return f'<a href="#" class="btn {cls}" style="{extra}">{t}</a>'

# ===== Inicio =====
def aviso(color, icon, titulo, num, txt, accion):
    return (f'<div class="card it" style="background:{color}"><div class="at">{ic(icon, 26)}'
            f'<p class="p" style="flex:1;font-size:16px;font-weight:800;line-height:1.25">{titulo}</p><span class="big">{num}</span></div>'
            f'<p class="p" style="font-size:14px;line-height:1.45;margin:8px 0 10px">{txt}</p>'
            f'<a href="#" class="btn dark" style="display:inline-block;padding:10px 16px;font-size:14px">{accion}</a></div>')

m_inicio = (ah('Hola, Noah', over='Miércoles 9 de diciembre') + body(
    aviso('#FFF3E0', 'file', 'Comprobantes por revisar', 2, 'Fijate que la plata haya entrado y confirmá el pago.', 'Revisar comprobantes')
    + aviso('#FFF3E0', 'alert', 'Pago de Mercado Pago para revisar', 1, 'NS-0035 se pagó por otro monto.', 'Ver el pedido')
    + aviso('#E6EDDC', 'truck', 'Pedidos para despachar', 3, 'El más viejo está pagado desde el lunes.', 'Ver pedidos')
    + '<div class="card it"><div class="at">' + ic('alert', 26) + '<p class="p" style="flex:1;font-size:16px;font-weight:800">Stock bajo</p><span class="big">2</span></div>'
    '<div style="display:flex;flex-direction:column;gap:8px;margin-top:10px">'
    f'<div class="at">{th("cafe", 36, 9)}<span style="flex:1;font-size:14px;font-weight:800">Print café</span><span class="tag or">Quedan 2</span></div>'
    f'<div class="at">{th("gris", 36, 9)}<span style="flex:1;font-size:14px;font-weight:800">Gato gris</span><span class="tag ag">Agotado</span></div></div></div>'
    + '<div class="card it"><div class="at">' + ic('clock', 26) + '<p class="p" style="flex:1;font-size:16px;font-weight:800">Transferencias por vencer</p><span class="big">1</span></div>'
    '<p class="p" style="font-size:14px;line-height:1.45;margin-top:8px">NS-0039 vence hoy a las 18:40 y todavía no mandó el comprobante. Si no llega, se cancela sola.</p></div>'
) + tabbar('Inicio'))

m_inicio_vacio = (ah('Hola, Noah', over='Miércoles 9 de diciembre') + body(
    '<div class="card" style="margin-top:56px;padding:22px 20px;background:#E6EDDC;position:relative;text-align:center">'
    f'<img src="{ARTE}gato-naranja.png" alt="" style="position:absolute;left:50%;transform:translateX(-50%);top:-52px;width:86px;clip-path:inset(0 0 42% 0)">'
    '<p class="t" style="font-size:24px">Todo al día</p>'
    '<p class="p" style="font-size:15px;line-height:1.5;margin-top:8px">No hay comprobantes por revisar ni pedidos para despachar. Cuando entre un pedido te aviso por WhatsApp, por email y acá.</p></div>'
    '<p class="t" style="font-size:19px;margin-top:6px">Atajos</p>'
    + ''.join(f'<a href="#" class="opt" style="text-decoration:none;font-weight:800">{ic(k)}<span style="flex:1">{t}</span>{ic("chev", 18)}</a>'
              for k, t in [('plus', 'Cargar un producto'), ('cat', 'Mail club de enero'), ('shop', 'Ver mi tienda')])
) + tabbar('Inicio', 0))

def mlink(k, t, sub=''):
    s = f'<span class="hint" style="display:block;margin:0">{sub}</span>' if sub else ''
    return f'<a href="#" class="opt" style="text-decoration:none">{ic(k)}<span style="flex:1"><b style="font-size:15px">{t}</b>{s}</span>{ic("chev", 18)}</a>'
m_mas = (ah('Más') + body(
    mlink('folder', 'Categorías', 'Stickers, prints, pins y llaveros')
    + mlink('cat', 'Mail club', 'Las cartas de cada mes')
    + mlink('map', 'Zonas de envío', 'Precios de Andreani por provincia')
    + mlink('cog', 'Configuración', 'Datos para transferencias y avisos')
    + '<div class="hr" style="margin:6px 0"></div>'
    + mlink('shop', 'Ver mi tienda')
    + mlink('out', 'Salir')
) + tabbar('Más'))

# ===== Pedidos =====
def fila_ped(num, nombre, total, e, cuando, extra=''):
    return (f'<a href="#" class="card it" style="text-decoration:none;display:block{extra}"><div class="row"><b style="font-size:16px">{num}</b><span style="font-size:15px;font-weight:800">{total}</span></div>'
            f'<div class="row" style="margin-top:4px"><span style="font-size:14px">{nombre}</span><span class="mu" style="font-size:13px">{cuando}</span></div>'
            f'<div style="margin-top:8px">{tag(e)}</div></a>')
CHIPS = [('Todos', ''), ('Por revisar', '2'), ('Para despachar', '3'), ('Esperando pago', '1'), ('En camino', ''), ('Entregados', ''), ('Cancelados', '')]
def chips(act):
    return ('<div style="display:flex;gap:8px;overflow:hidden;margin:0 -16px;padding:0 16px">'
            + ''.join(f'<a href="#" class="chip {"on" if t == act else ""}" style="height:38px;font-size:14px">{t}{f" · {n}" if n else ""}</a>' for t, n in CHIPS) + '</div>')
BUSCAR = f'<div class="in" style="border-radius:999px">Buscar por número o email{ic("search", 20)}</div>'

m_pedidos = (ah('Pedidos') + body(
    BUSCAR + chips('Todos')
    + fila_ped('NS-0042', 'Lucía Pérez', '$15.300', 'rv', 'Hoy 10:42')
    + fila_ped('NS-0041', 'Martín Gómez', '$4.800', 'rv', 'Hoy 9:15')
    + fila_ped('NS-0040', 'Sofía Díaz', '$22.100', 'pd', 'Ayer')
    + fila_ped('NS-0039', 'Juan Ríos', '$9.600', 'ep', 'Ayer')
) + tabbar('Pedidos'))

m_pedidos_vacio = (ah('Pedidos') + body(
    BUSCAR + chips('Por revisar').replace('Por revisar · 2', 'Por revisar')
    + '<div style="text-align:center;padding:40px 12px 0">'
    f'<img src="{ARTE}gato-sobre.png" alt="" style="width:120px">'
    '<p class="t" style="font-size:22px;margin-top:10px">No hay comprobantes por revisar</p>'
    '<p class="p" style="font-size:15px;line-height:1.5;margin-top:8px">Cuando alguien suba uno, aparece acá y te llega un aviso.</p>'
    '<a href="#" class="btn out" style="display:inline-block;margin-top:16px;padding:12px 18px;font-size:15px">Ver todos los pedidos</a></div>'
) + tabbar('Pedidos', 0))

def bloque(titulo, inner, accion=''):
    a = f'<a href="#" class="lnk">{accion}</a>' if accion else ''
    return f'<div class="card it"><div class="row" style="margin-bottom:8px"><p class="t" style="font-size:18px">{titulo}</p>{a}</div>{inner}</div>'
def linea(a, b, bold=False):
    w = '800' if bold else '400'
    return f'<div class="row" style="font-size:14px;font-weight:{w};padding:3px 0"><span>{a}</span><span style="white-space:nowrap">{b}</span></div>'

COMPROBANTE_MINI = (f'<div class="at"><span style="width:58px;height:74px;border-radius:10px;background:#FFF3E0;box-shadow:inset 0 0 0 2px #4A2E1E;display:flex;align-items:center;justify-content:center;flex-shrink:0">{ic("img", 26)}</span>'
                    '<div style="flex:1"><p class="p" style="font-size:14px;font-weight:800">comprobante.jpg</p><p class="hint" style="margin-top:2px">Subido hoy a las 10:58</p>'
                    '<a href="#" class="btn out" style="display:inline-block;padding:8px 14px;font-size:14px;margin-top:8px">Ver comprobante</a></div></div>')

m_detalle = (ah('NS-0042', back=True, over='Pedido') + body(
    f'<div>{tag("rv")} <span class="mu" style="font-size:13px;display:block;margin-top:6px">Hoy 10:42 · Transferencia</span></div>'
    + bloque('Comprobante', COMPROBANTE_MINI
             + '<div style="background:#FFF3E0;border-radius:14px;padding:10px 12px;margin-top:12px;font-size:14px;line-height:1.45">Tiene que haber entrado <b>$15.300</b>. Fijate en tu cuenta antes de confirmar.</div>'
             + '<div style="display:flex;gap:8px;margin-top:12px">' + btn('Confirmar pago', 'red', 'flex:1;padding:13px 10px;font-size:15px') + btn('Rechazar', 'out', 'flex:1;padding:13px 10px;font-size:15px') + '</div>')
    + bloque('Comprador', '<p class="p" style="font-size:15px;font-weight:800">Lucía Pérez</p><p class="p" style="font-size:14px;line-height:1.6">lucia@ejemplo.com<br>381 555-0142</p>')
) + tabbar('Pedidos'))

m_detalle_abajo = (ah('NS-0042', back=True, over='Pedido') + body(
    bloque('Productos', ''.join(f'<div class="at" style="padding:4px 0">{th(k, 40, 10)}<span style="flex:1;font-size:14px"><b>{PROD[k][0]}</b><br><span class="mu">{f}</span></span><span style="font-size:14px;white-space:nowrap">{p}</span></div>'
                                for k, f, p in [('cafe', 'Físico · 1 u.', '$6.500'), ('corona', 'Físico · 2 u.', '$3.600'), ('amigas', 'Digital (PNG)', '$2.500')])
           + '<div class="hr" style="margin:8px 0"></div>' + linea('Envío · Norte', '$2.700') + linea('Total', '$15.300', True))
    + bloque('Envío', '<p class="p" style="font-size:14px;line-height:1.55">Av. Mate de Luna 1234, 2° B<br>San Miguel de Tucumán, Tucumán · CP 4000</p>', 'Copiar')
    + bloque('Historial', '<div style="display:flex;flex-direction:column;gap:8px;font-size:14px">'
             + ''.join(f'<div class="at" style="gap:10px;align-items:flex-start"><span style="width:12px;height:12px;border-radius:50%;margin-top:4px;flex-shrink:0;background:{c};box-shadow:inset 0 0 0 2px #4A2E1E"></span><span style="flex:1"><b>{t}</b><br><span class="mu">{w}</span></span></div>'
                       for t, w, c in [('Subió el comprobante', 'Hoy 10:58', '#F2A541'), ('Pedido recibido, esperando la transferencia', 'Hoy 10:42', '#FFFFFF')])
             + '</div>')
) + tabbar('Pedidos'))

RECIBO = ('<div style="width:236px;margin:0 auto;background:#FFFFFF;border-radius:14px;padding:18px;box-sizing:border-box;font-size:13px;line-height:1.5;color:#333">'
          '<p class="p" style="font-weight:800;font-size:14px">Transferencia enviada</p><p class="p" style="font-size:26px;font-weight:800;margin:8px 0">$ 15.300</p>'
          '<p class="p">Para: [titular]</p><p class="p">Alias: [alias]</p><p class="p">9/12 · 10:51</p><p class="p" style="margin-top:6px;color:#888">Comprobante de ejemplo</p></div>')
m_comprobante = ('<div style="position:absolute;inset:0;background:#2E1D13"></div>'
    '<div style="position:relative;display:flex;align-items:center;justify-content:space-between;padding:18px 14px 0;color:#FFFFFF">'
    f'<a href="#" class="ib" aria-label="Cerrar">{ic("x", 26, 2.4, "#FFFFFF")}</a><b style="font-size:16px">Comprobante · NS-0042</b><span style="width:44px"></span></div>'
    f'<div style="position:relative;padding:40px 0 0">{RECIBO}</div>'
    '<p class="p" style="position:relative;color:#FFFFFF;text-align:center;font-size:13px;margin-top:12px;opacity:.8">Pellizcá para agrandar</p>'
    '<div style="position:absolute;left:0;right:0;bottom:0;background:#FFFFFF;border-radius:24px 24px 0 0;padding:16px 18px 22px">'
    '<div class="row" style="font-size:15px"><span>Tiene que haber entrado</span><b style="font-size:18px">$15.300</b></div>'
    '<div style="display:flex;gap:8px;margin-top:12px">' + btn('Confirmar pago', 'red', 'flex:1;padding:13px 10px;font-size:15px') + btn('Rechazar', 'out', 'flex:1;padding:13px 10px;font-size:15px') + '</div></div>')

MOTIVO = field('Motivo (obligatorio)', 'No me llegó la transferencia. Fijate que el alias sea noahs.space.mp.', cls='ta', hint='Se lo mandamos a Lucía por email, tal cual lo escribís.')
m_rechazar = m_detalle + sheet(
    '<p class="t" style="font-size:22px">¿Rechazar este comprobante?</p>'
    '<p class="p" style="font-size:14.5px;line-height:1.5;margin:8px 0 12px">El pedido vuelve a “Esperando pago” y Lucía puede subir otro comprobante hasta mañana a las 10:42. El stock sigue reservado.</p>'
    + MOTIVO + '<div style="height:14px"></div>'
    + btn('Rechazar y avisarle') + btn('Volver', 'out', 'margin-top:8px'))

m_confirmado = (ah('NS-0040', back=True, over='Pedido') + body(
    f'<div>{tag("pd")} <span class="mu" style="font-size:13px;display:block;margin-top:6px">Pagado ayer · Mercado Pago</span></div>'
    + bloque('Envío', '<p class="p" style="font-size:15px;font-weight:800">Sofía Díaz</p><p class="p" style="font-size:14px;line-height:1.55">Calle 7 n.° 845<br>La Plata, Buenos Aires · CP 1900<br>221 555-0190</p>', 'Copiar')
    + bloque('Productos', ''.join(f'<div class="at" style="padding:4px 0">{th(k, 40, 10)}<span style="flex:1;font-size:14px"><b>{PROD[k][0]}</b><br><span class="mu">{f}</span></span></div>'
                                  for k, f in [('abrigos', 'Físico · 1 u.'), ('chicas', 'Físico · 2 u.'), ('naranja', 'Físico · 3 u.')]))
    + btn('Marcar como despachado', 'red')
) + tabbar('Pedidos'))

m_despachar = m_confirmado + sheet(
    '<p class="t" style="font-size:22px">Despachar NS-0040</p>'
    '<p class="p" style="font-size:15px;line-height:1.5;margin:8px 0 14px">Copiá el número que te dio Andreani. Le mandamos a Sofía un email con el link para seguir el envío.</p>'
    + field('Número de seguimiento', '360002123456789', right=ic('copy', 18), hint='Son 15 números. Lo encontrás en el ticket de Andreani.')
    + '<div style="height:16px"></div>' + btn('Marcar como despachado') + btn('Volver', 'out', 'margin-top:8px'))

m_cancelar = (ah('NS-0039', back=True, over='Pedido') + body(
    f'<div>{tag("ep")} <span class="mu" style="font-size:13px;display:block;margin-top:6px">Ayer 18:40 · Transferencia</span></div>'
    + bloque('Comprobante', '<p class="p" style="font-size:14px;line-height:1.5">Todavía no lo subió. Si no llega, el pedido se cancela solo hoy a las 18:40.</p>')
    + btn('Cancelar pedido', 'out')
) + tabbar('Pedidos')) + sheet(
    '<p class="t" style="font-size:22px">¿Cancelar NS-0039?</p>'
    '<p class="p" style="font-size:15px;line-height:1.5;margin:10px 0 0">El stock vuelve a la tienda y le mandamos a Juan el email de pedido cancelado.</p>'
    '<p class="p" style="font-size:15px;line-height:1.5;margin:10px 0 16px;font-weight:800">No se puede deshacer.</p>'
    + btn('Sí, cancelar el pedido') + btn('Volver', 'out', 'margin-top:8px'))

m_camino = (ah('NS-0038', back=True, over='Pedido') + body(
    f'<div>{tag("cm")} <span class="mu" style="font-size:13px;display:block;margin-top:6px">Despachado el lunes 7 · Mercado Pago</span></div>'
    + bloque('Seguimiento', '<p class="p" style="font-size:15px;font-weight:800">360002123450038</p><p class="hint">Andreani · el comprador ya recibió el link por email.</p>', 'Copiar')
    + bloque('Envío', '<p class="p" style="font-size:15px;font-weight:800">Ana Luna</p><p class="p" style="font-size:14px;line-height:1.55">Belgrano 455, Salta · CP 4400</p>')
    + bloque('Historial', '<p class="p" style="font-size:14px;line-height:1.7"><b>Despachado</b> · lun 7<br><b>Pagado</b> · dom 6<br><b>Pedido recibido</b> · dom 6</p>')
    + '<a href="#" class="btn out" style="align-self:center;padding:9px 16px;font-size:14px">Marcar como entregado</a>'
    + '<p class="hint" style="text-align:center;margin-top:-6px">Si no lo marcás, pasa a entregado solo el 22/12.</p>'
) + tabbar('Pedidos'))

m_mp = (ah('NS-0035', back=True, over='Pedido') + body(
    f'<div><span class="tag rv">Para revisar</span> <span class="mu" style="font-size:13px;display:block;margin-top:6px">Hoy 8:20 · Mercado Pago</span></div>'
    + '<div class="card it" style="background:#FFF3E0"><div class="at" style="align-items:flex-start">' + ic('alert', 26)
    + '<div><p class="p" style="font-size:16px;font-weight:800">Se pagó por otro monto</p><p class="p" style="font-size:14px;line-height:1.5;margin-top:4px">Mercado Pago aprobó <b>$12.000</b> y el pedido es de <b>$15.300</b>. Por eso no lo di por pagado: revisalo en Mercado Pago y escribile a Carla.</p></div></div>'
    + '<a href="#" class="btn dark" style="display:inline-block;padding:10px 16px;font-size:14px;margin-top:12px">Abrir en Mercado Pago</a></div>'
    + bloque('Comprador', '<p class="p" style="font-size:15px;font-weight:800">Carla Paz</p><p class="p" style="font-size:14px;line-height:1.6">carla@ejemplo.com<br>381 555-0177</p>')
    + bloque('Productos', linea('Print abrigos · físico × 1', '$6.500') + linea('Print café · físico × 1', '$6.500') + linea('Envío · Tucumán', '$1.900') + linea('Total', '$15.300', True))
) + tabbar('Pedidos'))

m_reenvio = (ah('NS-0042', back=True, over='Pedido') + body(
    f'<div>{tag("ep")} <span class="mu" style="font-size:13px;display:block;margin-top:6px">Comprobante rechazado hoy 11:05</span></div>'
    + bloque('Comprobante', '<p class="p" style="font-size:14px;line-height:1.5">Le mandamos a Lucía tu motivo:</p>'
             '<p class="p" style="font-size:14px;line-height:1.5;margin-top:6px;padding:10px 12px;border-radius:12px;background:#E6EDDC">“No me llegó la transferencia. Fijate que el alias sea noahs.space.mp.”</p>'
             '<p class="hint">Puede subir otro hasta mañana a las 10:42. Si no, el pedido se cancela solo.</p>')
    + bloque('Historial', '<p class="p" style="font-size:14px;line-height:1.7"><b>Rechazaste el comprobante</b> · hoy 11:05<br><b>Subió el comprobante</b> · hoy 10:58<br><b>Pedido recibido</b> · hoy 10:42</p>')
    + btn('Cancelar pedido', 'out')
) + tabbar('Pedidos'))

# ===== Productos =====
def fila_prod(k, precio, stock_tag, oculto=False):
    o = '<span class="tag" style="background:#E3DCD6">Oculto</span>' if oculto else ''
    return (f'<a href="#" class="card it" style="text-decoration:none;display:flex;gap:12px;align-items:center;padding:10px 12px">{th(k, 56)}'
            f'<span style="flex:1;min-width:0"><b style="font-size:15px">{PROD[k][0]}</b><br><span class="mu" style="font-size:13px">{PROD[k][2]} · {precio}</span>'
            f'<span style="display:flex;gap:6px;margin-top:6px;flex-wrap:wrap">{stock_tag}{o}</span></span>{ic("chev", 18)}</a>')
m_productos = (ah('Productos', right=f'<a href="#" class="btn red" style="display:flex;align-items:center;gap:4px;padding:10px 14px;font-size:14px">{ic("plus", 18, 2.6, "#FFFFFF")}Nuevo</a>') + body(
    f'<div class="in" style="border-radius:999px">Buscar producto{ic("search", 20)}</div>'
    '<div style="display:flex;gap:8px;overflow:hidden;margin:0 -16px;padding:0 16px">'
    + ''.join(f'<a href="#" class="chip {"on" if t == "Todos" else ""}" style="height:38px">{t}</a>' for t in ['Todos', 'Stickers', 'Prints', 'Pins', 'Llaveros']) + '</div>'
    + fila_prod('cafe', '$6.500', '<span class="tag or">Quedan 2</span><span class="tag">PNG</span>')
    + fila_prod('gris', '$1.800', '<span class="tag ag">Agotado</span>')
    + fila_prod('corona', '$1.800', '<span class="tag ok">Stock 14</span>')
    + fila_prod('chicas', '$6.500', '<span class="tag ok">Stock 6</span><span class="tag">PNG</span>', True)
) + tabbar('Productos'))

def foto(k, n, first=False):
    star = '<span class="tag" style="position:absolute;left:6px;bottom:6px;font-size:11px;padding:2px 7px">Portada</span>' if first else ''
    return (f'<div style="position:relative">{th(k, 92, 14)}<span style="position:absolute;right:4px;top:4px;width:26px;height:26px;border-radius:50%;background:#FFFFFF;'
            f'display:flex;align-items:center;justify-content:center;box-shadow:inset 0 0 0 2px #4A2E1E">{ic("grip", 16, 3)}</span>{star}</div>')
m_form1 = (ah('Print café', back=True, over='Editar producto') + body(
    '<div><span class="lab">Fotos</span><div style="display:flex;gap:10px">'
    + foto('cafe', 1, True) + foto('abrigos', 2)
    + f'<div style="width:92px;height:92px;border-radius:14px;border:2px dashed #4A2E1E;display:flex;flex-direction:column;align-items:center;justify-content:center;font-size:13px;font-weight:800;gap:2px;box-sizing:border-box">{ic("plus", 22)}Sumar</div>'
    '</div><p class="hint">Arrastrá las fotos para cambiar el orden. La primera es la portada.</p></div>'
    + field('Nombre', 'Print café')
    + field('Descripción', 'Print A5 en papel ilustración de 300 g. Un café con amigas en una tarde de lluvia.', cls='ta')
    + field('Categoría', 'Prints', right=ic('chevd', 18))
    + '<div class="card it" style="display:flex;flex-direction:column;gap:12px">'
    + toggle('Visible en la tienda', True) + toggle('Destacado en el inicio', False, 'Aparece en la portada de la tienda.') + '</div>'
) + '<div style="position:absolute;left:0;right:0;bottom:0;padding:12px 16px 18px;background:#FFFFFF;border-top:2px solid #E6EDDC">' + btn('Guardar cambios') + '</div>')

def archivo(n, t):
    return (f'<div class="opt" style="gap:10px;min-height:44px;padding:6px 6px 6px 12px">{ic("file", 20)}<span style="flex:1;font-size:14px"><b>{n}</b> <span class="mu">· {t}</span></span>'
            f'<a href="#" class="ib" style="width:36px;height:36px" aria-label="Quitar {n}">{ic("x", 18)}</a></div>')
ARCHIVOS = ('<div><span class="lab">Archivos · 2</span><div style="display:flex;flex-direction:column;gap:6px">'
            + archivo('print-cafe.png', '4,2 MB') + archivo('print-cafe-fondo.png', '3,8 MB')
            + f'<a href="#" class="btn out" style="display:flex;align-items:center;justify-content:center;gap:6px;padding:10px;font-size:14px">{ic("plus", 18)}Agregar archivo</a></div>'
            '<p class="hint">Se descargan todos juntos. Sin archivos, el formato digital no se vende.</p></div>')
m_form2 = (ah('Print café', back=True, over='Editar producto') + body(
    '<div class="card it" style="display:flex;flex-direction:column;gap:12px">' + toggle('Formato físico', True, 'Se envía por Andreani.')
    + '<div style="display:flex;gap:10px"><div style="flex:1">' + field('Precio', '$ 6.500') + '</div><div style="flex:1">' + field('Stock', '2') + '</div></div></div>'
    + '<div class="card it" style="display:flex;flex-direction:column;gap:12px">' + toggle('Formato digital (PNG)', True, 'Se descarga después de pagar.')
    + field('Precio', '$ 2.500')
    + ARCHIVOS + '</div>'
    + '<a href="#" class="lnk" style="text-align:center;color:#B83A26;margin-top:4px">Borrar producto</a>'
) + '<div style="position:absolute;left:0;right:0;bottom:0;padding:12px 16px 18px;background:#FFFFFF;border-top:2px solid #E6EDDC">' + btn('Guardar cambios') + '</div>')

m_orden = (ah('Ordenar productos', back=True) + body(
    '<p class="p" style="font-size:15px;line-height:1.45">Arrastrá para elegir en qué orden se ven en la tienda.</p>'
    + ''.join(f'<div class="card" style="display:flex;gap:12px;align-items:center;padding:8px 12px;border-radius:16px{";box-shadow:0 6px 0 rgba(74,46,30,.18);transform:rotate(-1.5deg);background:#FFF3E0" if i == 1 else ""}">'
              f'{ic("grip", 22, 3)}{th(k, 44, 10)}<b style="flex:1;font-size:15px">{PROD[k][0]}</b></div>'
              for i, k in enumerate(['corona', 'cafe', 'naranja', 'abrigos', 'gris', 'amigas']))
) + '<div style="position:absolute;left:0;right:0;bottom:0;padding:12px 16px 18px;background:#FFFFFF;border-top:2px solid #E6EDDC">' + btn('Guardar orden') + '</div>')

m_categorias = (ah('Categorías', back=True, right=f'<a href="#" class="btn red" style="display:flex;align-items:center;gap:4px;padding:10px 14px;font-size:14px">{ic("plus", 18, 2.6, "#FFFFFF")}Nueva</a>') + body(
    '<p class="p" style="font-size:15px;line-height:1.45">Arrastrá para cambiar el orden del menú de la tienda.</p>'
    + ''.join(f'<div class="card" style="display:flex;gap:10px;align-items:center;padding:10px 12px;border-radius:16px">{ic("grip", 22, 3)}'
              f'<span style="flex:1"><b style="font-size:15px">{t}</b><br><span class="mu" style="font-size:13px">{n}</span></span><span class="sw {"on" if v else ""}" aria-label="Visible"></span></div>'
              for t, n, v in [('Stickers', '12 productos', True), ('Prints', '8 productos', True), ('Pins', '3 productos', True), ('Llaveros', 'Sin productos · oculta', False)])
    + '<p class="hint">El interruptor muestra u oculta la categoría en la tienda.</p>'
) + tabbar('Más'))

# ===== Configuración, zonas y mail club =====
m_config = (ah('Configuración', back=True) + body(
    '<p class="t" style="font-size:19px">Datos para transferencias</p>'
    + field('Alias', 'noahs.space.mp') + field('CBU o CVU', '0000003100012345678901') + field('Titular de la cuenta', 'Noah [apellido]')
    + '<p class="hint" style="margin-top:-4px">Revisalos bien: si están mal, la plata no te llega.</p>'
    + '<p class="t" style="font-size:19px;margin-top:6px">Avisos de pedidos</p>'
    + '<div class="card it" style="display:flex;flex-direction:column;gap:10px">' + toggle('Avisos por WhatsApp', True) + field('Tu número', '381 555-0100')
    + '<p class="hint" style="margin:0">Para activarlo, mandale una vez desde tu celular el mensaje que te indica CallMeBot (el servicio que te manda los avisos). Después no hace falta repetirlo.</p></div>'
) + '<div style="position:absolute;left:0;right:0;bottom:0;padding:12px 16px 18px;background:#FFFFFF;border-top:2px solid #E6EDDC">' + btn('Guardar cambios') + '</div>')

m_config2 = (ah('Configuración', back=True) + body(
    field('Email para avisos', 'noah@ejemplo.com')
    + '<div class="card it" style="display:flex;flex-direction:column;gap:12px">'
    + toggle('Avisos en este celular', True, 'Para recibirlos, agregá el panel a la pantalla de inicio desde el menú del navegador.')
    + f'<a href="#" class="btn out" style="padding:10px;font-size:14px">Mandarme un aviso de prueba</a></div>'
    + '<p class="t" style="font-size:19px;margin-top:6px">Mail club</p>'
    + field('Día de corte', '20', hint='Lo que se compra hasta ese día entra en la carta del mes.')
    + '<p class="t" style="font-size:19px;margin-top:6px">Stock bajo</p>'
    + field('Avisarme cuando queden', '3', hint='Unidades o menos. Vale para todos los productos.')
) + '<div style="position:absolute;left:0;right:0;bottom:0;padding:12px 16px 18px;background:#FFFFFF;border-top:2px solid #E6EDDC">' + btn('Guardar cambios') + '</div>')

def zona(n, prov, precio, plazo, on=True):
    return (f'<a href="#" class="card it" style="text-decoration:none;display:block{"" if on else ";background:#F4F1EE"}"><div class="row" style="align-items:center"><b style="font-size:16px">{n}</b>'
            f'<span class="tag {"ok" if on else "cn"}">{"Activa" if on else "Pausada"}</span></div>'
            f'<p class="p mu" style="font-size:13px;line-height:1.45;margin-top:4px">{prov}</p>'
            f'<div class="row" style="margin-top:8px;font-size:15px"><b>{precio}</b><span class="mu" style="font-size:13px">{plazo}</span></div></a>')
m_zonas = (ah('Zonas de envío', back=True, right=f'<a href="#" class="btn red" style="display:flex;align-items:center;gap:4px;padding:10px 14px;font-size:14px">{ic("plus", 18, 2.6, "#FFFFFF")}Nueva</a>') + body(
    '<p class="p" style="font-size:14px;line-height:1.45">Un precio por pedido, sin importar cuántas cosas lleve. Cargalo con el cotizador de Andreani.</p>'
    + zona('Tucumán', 'Tucumán', '$1.900', '2 a 4 días')
    + zona('Norte', 'Salta, Jujuy, Santiago del Estero, Catamarca y 3 más', '$2.700', '3 a 6 días')
    + zona('Centro', 'Buenos Aires, CABA, Córdoba, Santa Fe y 4 más', '$3.400', '4 a 7 días')
    + zona('Sur', 'Neuquén, Río Negro, Chubut y 3 más', '$4.600', '6 a 10 días', False)
) + tabbar('Más'))

PROVS = ['Salta', 'Jujuy', 'Tucumán', 'Catamarca', 'Sgo. del Estero', 'Chaco', 'Formosa', 'Misiones', 'Corrientes', 'La Rioja']
SEL = {'Salta', 'Jujuy', 'Catamarca', 'Sgo. del Estero', 'Chaco', 'Formosa', 'La Rioja'}
m_zona = (ah('Norte', back=True, over='Editar zona') + body(
    field('Nombre', 'Norte')
    + '<div style="display:flex;gap:10px"><div style="flex:1">' + field('Precio', '$ 2.700') + '</div><div style="flex:1">' + field('Plazo', '3 a 6 días') + '</div></div>'
    + '<div><span class="lab">Provincias · 7 elegidas</span><div style="display:flex;flex-wrap:wrap;gap:6px">'
    + ''.join(f'<span class="chip {"on" if p in SEL else ""}" style="height:34px;font-size:13px;padding:0 12px">{p}</span>' for p in PROVS)
    + '<span class="chip" style="height:34px;font-size:13px;padding:0 12px">Ver las 24</span></div>'
    '<p class="hint">Si una provincia está en dos zonas, gana la que está más arriba en la lista.</p></div>'
    + field('Códigos postales (opcional)', 'Ninguno', full=False, hint='Si un código postal está en otra zona, gana el código postal.')
    + '<div class="card it">' + toggle('Zona activa', True, 'Si la pausás, esas provincias no pueden comprar con envío.') + '</div>'
) + '<div style="position:absolute;left:0;right:0;bottom:0;padding:12px 16px 18px;background:#FFFFFF;border-top:2px solid #E6EDDC">' + btn('Guardar zona') + '</div>')

def edicion(mes, tema, e, txt, tc):
    return (f'<a href="#" class="card it" style="text-decoration:none;display:flex;gap:12px;align-items:center">'
            f'<span style="width:52px;height:52px;border-radius:14px;background:{tc};box-shadow:inset 0 0 0 2px #4A2E1E;display:flex;align-items:center;justify-content:center;flex-shrink:0">{ic("mail", 24)}</span>'
            f'<span style="flex:1"><b style="font-size:16px">{mes}</b><br><span class="mu" style="font-size:13px">{tema}</span><span style="display:block;margin-top:6px">{e}</span>'
            f'<span class="hint" style="display:block;margin-top:4px">{txt}</span></span>{ic("chev", 18)}</a>')
m_mail = (ah('Mail club', back=True, right=f'<a href="#" class="btn red" style="display:flex;align-items:center;gap:4px;padding:10px 14px;font-size:14px">{ic("plus", 18, 2.6, "#FFFFFF")}Nueva</a>') + body(
    edicion('Diciembre', 'Gatitos navideños', '<span class="tag ok">A la venta</span>', 'Hasta el 20 · 18 vendidas', '#C3D9B3')
    + edicion('Enero', 'Verano en el cerro', '<span class="tag" style="background:#E3DCD6">Oculta</span>', 'Sale a la venta el 21/12 si la publicás', '#FFF3E0')
    + edicion('Noviembre', 'Té de la tarde', '<span class="tag cn">Cerrada</span>', '31 vendidas', '#FFFFFF')
    + '<div style="background:#FFF3E0;border-radius:16px;padding:12px 14px;font-size:14px;line-height:1.5">Si el 20 no hay otra publicada, el inicio de la tienda muestra “La próxima edición abre pronto”.</div>'
) + tabbar('Más'))

m_edicion = (ah('Enero', back=True, over='Editar edición') + body(
    '<div class="row"><div style="flex:1">' + field('Mes', 'Enero 2027', right=ic('chevd', 18)) + '</div></div>'
    + field('Temática', 'Verano en el cerro', hint='Si es sorpresa, dejala vacía.')
    + field('Texto del banner', '¡Unite a mi mail club de enero!')
    + f'<div><span class="lab">Imagen del banner</span><div class="opt" style="gap:10px">{ic("img", 22)}<span style="flex:1;font-size:14px"><b>banner-enero.png</b></span><a href="#" class="lnk">Cambiar</a></div></div>'
    + '<div style="display:flex;gap:10px"><div style="flex:1">' + field('Precio en papel', '$ 4.500') + '</div><div style="flex:1">' + field('Precio digital', '$ 2.200') + '</div></div>'
    + '<div class="card it">' + toggle('Publicada', False, 'Sale a la venta el 21 de diciembre, cuando cierra la de diciembre.') + '</div>'
) + '<div style="position:absolute;left:0;right:0;bottom:0;padding:12px 16px 18px;background:#FFFFFF;border-top:2px solid #E6EDDC">' + btn('Guardar edición') + '</div>')

m_productos_vacio = (ah('Productos', right=f'<a href="#" class="btn red" style="display:flex;align-items:center;gap:4px;padding:10px 14px;font-size:14px">{ic("plus", 18, 2.6, "#FFFFFF")}Nuevo</a>') + body(
    '<div style="text-align:center;padding:80px 12px 0">'
    f'<img src="{ARTE}gato-gris.png" alt="" style="width:110px">'
    '<p class="t" style="font-size:22px;margin-top:10px">Todavía no hay productos</p>'
    '<p class="p" style="font-size:15px;line-height:1.5;margin-top:8px">Empezá por uno: con una foto, el nombre y el precio ya se puede vender.</p>'
    + btn('Cargar mi primer producto', 'red', 'display:inline-block;margin-top:16px;padding:13px 20px;font-size:15px') + '</div>'
) + tabbar('Productos', 0))

# ---------- escritorio ----------
SIDE = [('Inicio', 'home', ''), ('Pedidos', 'ped', '2'), ('Productos', 'prod', ''), ('Categorías', 'folder', ''), ('Mail club', 'cat', ''), ('Zonas de envío', 'map', ''), ('Configuración', 'cog', '')]
def desk(act, inner):
    links = ''.join(f'<a href="#" class="{"on" if t == act else ""}">{ic(k, 22)}{t}{f"<span class=n>{n}</span>" if n else ""}</a>' for t, k, n in SIDE)
    side = (f'<nav class="side" aria-label="Secciones del panel"><p class="logo" style="margin:0 0 4px 14px">Noah’s space</p><p class="ov" style="margin:0 0 18px 14px">Panel</p>{links}'
            f'<span style="flex:1"></span><a href="#">{ic("shop", 22)}Ver mi tienda</a><a href="#">{ic("out", 22)}Salir</a></nav>')
    return (f'<div style="width:1360px;height:880px;box-sizing:border-box;background:#FFFFFF;color:#4A2E1E;font-family:\'Nunito\',sans-serif;overflow:hidden;display:flex;position:relative">'
            f'{side}<main style="flex:1;min-width:0;padding:34px 44px;box-sizing:border-box;position:relative">{inner}</main></div>')
def dtitle(t, over='', right=''):
    o = f'<p class="ov" style="margin-bottom:4px">{over}</p>' if over else ''
    return f'<div class="row" style="align-items:flex-end;margin-bottom:22px"><div>{o}<h1 class="t" style="font-size:36px">{t}</h1></div>{right}</div>'
NUEVO = lambda t: f'<a href="#" class="btn red" style="display:flex;align-items:center;gap:6px;padding:12px 20px;font-size:16px">{ic("plus", 20, 2.6, "#FFFFFF")}{t}</a>'

def daviso(color, icon, titulo, num, txt, accion):
    return (f'<div class="card" style="padding:20px;background:{color};display:flex;flex-direction:column;gap:10px"><div class="at">{ic(icon, 28)}'
            f'<p class="p" style="flex:1;font-size:17px;font-weight:800">{titulo}</p><span class="big" style="font-size:38px">{num}</span></div>'
            f'<p class="p" style="font-size:15px;line-height:1.5;flex:1">{txt}</p><a href="#" class="btn dark" style="align-self:flex-start;padding:11px 18px;font-size:15px">{accion}</a></div>')
d_inicio = desk('Inicio', dtitle('Hola, Noah', 'Miércoles 9 de diciembre')
    + '<p class="p" style="font-size:17px;margin:-8px 0 18px">Esto es lo que necesita tu atención hoy:</p>'
    + '<div style="display:grid;grid-template-columns:repeat(4,1fr);gap:16px">'
    + daviso('#FFF3E0', 'file', 'Comprobantes por revisar', 2, 'Fijate que la plata haya entrado y confirmá el pago.', 'Revisar')
    + daviso('#FFF3E0', 'alert', 'Mercado Pago para revisar', 1, 'NS-0035 se pagó por otro monto.', 'Ver el pedido')
    + daviso('#E6EDDC', 'truck', 'Pedidos para despachar', 3, 'El más viejo está pagado desde el lunes.', 'Ver pedidos')
    + daviso('#FFFFFF', 'clock', 'Transferencias por vencer', 1, 'NS-0039 vence hoy a las 18:40 y no mandó el comprobante.', 'Ver pedido') + '</div>'
    + '<div style="display:grid;grid-template-columns:1fr 1fr;gap:18px;margin-top:18px">'
    + '<div class="card" style="padding:20px"><div class="row" style="margin-bottom:12px"><p class="t" style="font-size:20px">Stock bajo</p><a href="#" class="lnk">Ver productos</a></div>'
    + ''.join(f'<div class="at" style="padding:7px 0;border-top:2px solid #E6EDDC">{th(k, 40, 10)}<b style="flex:1;font-size:15px">{PROD[k][0]}</b>{t}<a href="#" class="lnk" style="margin-left:12px">Editar stock</a></div>'
              for k, t in [('cafe', '<span class="tag or">Quedan 2</span>'), ('naranja', '<span class="tag or">Queda 1</span>'), ('gris', '<span class="tag ag">Agotado</span>')]) + '</div>'
    + '<div class="card" style="padding:20px"><div class="row" style="margin-bottom:12px"><p class="t" style="font-size:20px">Últimos pedidos</p><a href="#" class="lnk">Ver todos</a></div>'
    + ''.join(f'<div class="row" style="align-items:center;padding:9px 0;border-top:2px solid #E6EDDC;font-size:15px"><b style="width:80px">{n}</b><span style="flex:1">{c}</span>{tag(e)}<b style="width:80px;text-align:right">{t}</b></div>'
              for n, c, e, t in [('NS-0042', 'Lucía Pérez', 'rv', '$15.300'), ('NS-0041', 'Martín Gómez', 'rv', '$4.800'), ('NS-0040', 'Sofía Díaz', 'pd', '$22.100')]) + '</div></div>')

FILAS = [('NS-0042', 'Lucía Pérez', 'lucia@ejemplo.com', 'rv', '$15.300', 'Hoy 10:42'), ('NS-0041', 'Martín Gómez', 'martin@ejemplo.com', 'rv', '$4.800', 'Hoy 9:15'),
         ('NS-0040', 'Sofía Díaz', 'sofia@ejemplo.com', 'pd', '$22.100', 'Ayer'), ('NS-0039', 'Juan Ríos', 'juan@ejemplo.com', 'ep', '$9.600', 'Ayer'),
         ('NS-0038', 'Ana Luna', 'ana@ejemplo.com', 'cm', '$7.200', 'Lun 7'), ('NS-0037', 'Pedro Sosa', 'pedro@ejemplo.com', 'en', '$3.100', 'Vie 4'),
         ('NS-0036', 'Carla Paz', 'carla@ejemplo.com', 'cn', '$5.400', 'Jue 3')]
d_pedidos = desk('Pedidos', '<div style="display:flex;gap:26px;height:100%">'
    '<div style="flex:1;min-width:0">' + dtitle('Pedidos')
    + f'<div class="in" style="border-radius:999px;max-width:420px;margin-bottom:14px">Buscar por número o email{ic("search", 20)}</div>'
    + '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:18px">' + ''.join(f'<a href="#" class="chip {"on" if t == "Todos" else ""}" style="height:36px;font-size:14px">{t}{f" · {n}" if n else ""}</a>' for t, n in CHIPS) + '</div>'
    + '<table class="tb"><tr><th>Pedido</th><th>Comprador</th><th>Estado</th><th style="text-align:right">Total</th></tr>'
    + ''.join(f'<tr class="{"sel" if i == 0 else ""}"><td><b>{n}</b><br><span class="mu" style="font-size:13px">{w}</span></td><td>{c}<br><span class="mu" style="font-size:13px">{m}</span></td><td>{tag(e)}</td><td style="text-align:right;font-weight:800">{t}</td></tr>'
              for i, (n, c, m, e, t, w) in enumerate(FILAS)) + '</table></div>'
    '<div class="card" style="width:410px;flex-shrink:0;padding:22px;display:flex;flex-direction:column;gap:14px;margin:-6px -14px -14px 0;overflow:hidden">'
    '<div class="row" style="align-items:center"><p class="t" style="font-size:26px">NS-0042</p>' + tag('rv') + '</div>'
    '<p class="p mu" style="font-size:14px;margin-top:-8px">Hoy 10:42 · Transferencia · Lucía Pérez</p>'
    '<div style="display:flex;gap:14px;align-items:flex-start"><div style="width:120px;flex-shrink:0;background:#2E1D13;border-radius:14px;padding:10px;box-sizing:border-box"><div style="transform:scale(.42);transform-origin:top left;width:236px;height:150px">'
    + RECIBO + '</div></div><div style="flex:1"><p class="p" style="font-size:15px;line-height:1.5">Tiene que haber entrado <b>$15.300</b>. Fijate en tu cuenta antes de confirmar.</p>'
    '<a href="#" class="btn out" style="display:inline-block;padding:8px 14px;font-size:14px;margin-top:10px">Ver grande</a></div></div>'
    '<div style="display:flex;gap:10px">' + btn('Confirmar pago', 'red', 'flex:1;padding:13px') + btn('Rechazar', 'out', 'flex:1;padding:13px') + '</div>'
    '<div class="hr"></div><div><p class="t" style="font-size:17px;margin-bottom:6px">Productos</p>'
    + linea('Print café · físico × 1', '$6.500') + linea('Gato con corona · físico × 2', '$3.600') + linea('Print amigas · PNG', '$2.500') + linea('Envío · Norte', '$2.700') + linea('Total', '$15.300', True) + '</div>'
    '<div class="hr"></div><div><div class="row"><p class="t" style="font-size:17px;margin-bottom:6px">Envío</p><a href="#" class="lnk">Copiar</a></div><p class="p" style="font-size:14px;line-height:1.5">Av. Mate de Luna 1234, 2° B · San Miguel de Tucumán, Tucumán · CP 4000 · 381 555-0142</p></div>'
    '<div class="hr"></div><div><p class="t" style="font-size:17px;margin-bottom:6px">Historial</p><p class="p" style="font-size:14px;line-height:1.6"><b>Subió el comprobante</b> · hoy 10:58<br><b>Pedido recibido</b> · hoy 10:42</p></div>'
    '</div></div>')

d_rechazar = d_pedidos.replace('</main></div>', '<div class="dim"></div><div class="card" role="dialog" style="position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:480px;padding:28px">'
    '<p class="t" style="font-size:26px">¿Rechazar este comprobante?</p>'
    '<p class="p" style="font-size:16px;line-height:1.55;margin:12px 0 16px">El pedido NS-0042 vuelve a “Esperando pago” y Lucía puede subir otro comprobante hasta mañana a las 10:42. El stock sigue reservado.</p>'
    + MOTIVO + '<div style="display:flex;gap:10px;justify-content:flex-end;margin-top:20px">' + btn('Volver', 'out', 'padding:13px 22px') + btn('Rechazar y avisarle', 'red', 'padding:13px 22px') + '</div></div></main></div>')

PRODS_D = [('corona', '$1.800', '—', '<span class="tag ok">14</span>', True), ('cafe', '$6.500', '$2.500', '<span class="tag or">Quedan 2</span>', True),
           ('naranja', '$1.800', '—', '<span class="tag or">Queda 1</span>', True), ('abrigos', '$6.500', '$2.500', '<span class="tag ok">9</span>', True),
           ('gris', '$1.800', '—', '<span class="tag ag">Agotado</span>', True), ('chicas', '$6.500', '$2.500', '<span class="tag ok">6</span>', False),
           ('amigas', '—', '$2.500', '<span class="mu">Solo PNG</span>', True)]
d_productos = desk('Productos', dtitle('Productos', right='<div style="display:flex;gap:10px"><a href="#" class="btn out" style="padding:12px 20px;font-size:16px">Ordenar</a>' + NUEVO('Nuevo producto') + '</div>')
    + f'<div style="display:flex;gap:12px;align-items:center;margin-bottom:18px"><div class="in" style="border-radius:999px;width:360px">Buscar producto{ic("search", 20)}</div>'
    + ''.join(f'<a href="#" class="chip {"on" if t == "Todos" else ""}" style="height:36px;font-size:14px">{t}</a>' for t in ['Todos', 'Stickers', 'Prints', 'Pins', 'Llaveros']) + '</div>'
    + '<table class="tb"><tr><th></th><th>Producto</th><th>Categoría</th><th>Precio físico</th><th>Precio PNG</th><th>Stock</th><th>Visible</th></tr>'
    + ''.join(f'<tr><td style="width:44px">{th(k, 44, 10)}</td><td><b>{PROD[k][0]}</b></td><td>{PROD[k][2]}</td><td>{pf}</td><td>{pd}</td><td>{st}</td><td><span class="sw {"on" if v else ""}"></span></td></tr>'
              for k, pf, pd, st, v in PRODS_D) + '</table>')

d_form = desk('Productos', dtitle('Print café', 'Editar producto', '<div style="display:flex;gap:10px"><a href="#" class="btn out" style="padding:12px 20px;font-size:16px">Ver en la tienda</a>' + btn('Guardar cambios', 'red', 'padding:12px 22px') + '</div>')
    + '<div style="display:grid;grid-template-columns:1.15fr 1fr;gap:24px">'
    '<div style="display:flex;flex-direction:column;gap:14px"><div class="card" style="padding:20px"><span class="lab">Fotos</span><div style="display:flex;gap:12px">'
    + foto('cafe', 1, True) + foto('abrigos', 2) + foto('amigas', 3)
    + f'<div style="width:92px;height:92px;border-radius:14px;border:2px dashed #4A2E1E;display:flex;flex-direction:column;align-items:center;justify-content:center;font-size:13px;font-weight:800;gap:2px;box-sizing:border-box">{ic("plus", 22)}Sumar</div>'
    '</div><p class="hint">Arrastrá las fotos para cambiar el orden. La primera es la portada. También podés soltarlas acá desde la compu.</p></div>'
    '<div class="card" style="padding:20px;display:flex;flex-direction:column;gap:12px">' + field('Nombre', 'Print café')
    + field('Descripción', 'Print A5 en papel ilustración de 300 g. Un café con amigas en una tarde de lluvia.', cls='ta') + field('Categoría', 'Prints', right=ic('chevd', 18)) + '</div>'
    '<div class="card" style="padding:16px 20px;display:flex;gap:30px"><div style="flex:1">' + toggle('Visible en la tienda', True) + '</div><div style="flex:1">' + toggle('Destacado en el inicio', False) + '</div></div></div>'
    '<div style="display:flex;flex-direction:column;gap:14px">'
    '<div class="card" style="padding:20px;display:flex;flex-direction:column;gap:12px">' + toggle('Formato físico', True, 'Se envía por Andreani.')
    + '<div style="display:flex;gap:12px"><div style="flex:1">' + field('Precio', '$ 6.500') + '</div><div style="flex:1">' + field('Stock', '2') + '</div></div></div>'
    '<div class="card" style="padding:20px;display:flex;flex-direction:column;gap:12px">' + toggle('Formato digital (PNG)', True, 'Se descarga después de pagar.') + field('Precio', '$ 2.500')
    + ARCHIVOS + '</div>'
    '<a href="#" class="lnk" style="color:#B83A26;align-self:flex-start;margin-top:6px">Borrar producto</a></div></div>')

d_config = desk('Configuración', dtitle('Configuración', right=btn('Guardar cambios', 'red', 'padding:12px 22px'))
    + '<div style="display:grid;grid-template-columns:1fr 1fr;gap:24px">'
    '<div class="card" style="padding:22px;display:flex;flex-direction:column;gap:12px"><p class="t" style="font-size:21px">Datos para transferencias</p>'
    + field('Alias', 'noahs.space.mp') + field('CBU o CVU', '0000003100012345678901') + field('Titular de la cuenta', 'Noah [apellido]')
    + '<div style="background:#FFF3E0;border-radius:16px;padding:12px 14px;font-size:14px;line-height:1.5"><b>Así lo ve quien compra:</b><br>Alias noahs.space.mp · CBU 0000003100012345678901 · Titular Noah [apellido]</div>'
    '<p class="hint" style="margin:0">Revisalos bien: si están mal, la plata no te llega.</p></div>'
    '<div style="display:flex;flex-direction:column;gap:18px"><div class="card" style="padding:22px;display:flex;flex-direction:column;gap:12px"><p class="t" style="font-size:21px">Avisos de pedidos</p>'
    + field('Email', 'noah@ejemplo.com')
    + '<div style="display:flex;gap:12px;align-items:flex-end"><div style="flex:1">' + field('WhatsApp', '381 555-0100') + '</div><div style="padding-bottom:9px">' + toggle('', True) + '</div></div>'
    + '<p class="hint" style="margin:-4px 0 0">Para activarlo, mandale una vez desde tu celular el mensaje que te indica CallMeBot (el servicio que te manda los avisos).</p>'
    + toggle('Avisos en esta compu', True, 'Te llega un aviso cuando entra un pedido o un comprobante.') + '</div>'
    '<div class="card" style="padding:22px;display:flex;gap:16px"><div style="flex:1"><p class="t" style="font-size:21px;margin-bottom:10px">Mail club</p>'
    + field('Día de corte', '20', hint='Lo que se compra hasta ese día entra en la carta del mes.') + '</div><div style="flex:1"><p class="t" style="font-size:21px;margin-bottom:10px">Stock bajo</p>'
    + field('Avisarme cuando queden', '3', hint='Unidades o menos, en todos los productos.') + '</div></div></div></div>')

ZONAS_D = [('Tucumán', 'Tucumán', '$1.900', '2 a 4 días', True), ('Norte', 'Salta, Jujuy, Santiago del Estero, Catamarca, Chaco, Formosa, La Rioja', '$2.700', '3 a 6 días', True),
           ('Centro', 'Buenos Aires, CABA, Córdoba, Santa Fe, Entre Ríos, San Luis, La Pampa, Mendoza', '$3.400', '4 a 7 días', True),
           ('Sur', 'Neuquén, Río Negro, Chubut, Santa Cruz, Tierra del Fuego, San Juan', '$4.600', '6 a 10 días', False)]
d_zonas = desk('Zonas de envío', dtitle('Zonas de envío', right=NUEVO('Nueva zona'))
    + '<p class="p" style="font-size:16px;line-height:1.5;margin:-8px 0 18px;max-width:760px">Un precio por pedido, sin importar cuántas cosas lleve. Cargalo con el cotizador de Andreani. Arrastrá para elegir cuál gana si dos zonas comparten provincia.</p>'
    + '<table class="tb"><tr><th></th><th>Zona</th><th>Provincias</th><th>Precio</th><th>Plazo</th><th>Activa</th><th></th></tr>'
    + ''.join(f'<tr><td style="width:24px">{ic("grip", 20, 3)}</td><td><b>{n}</b></td><td style="max-width:380px">{p}</td><td><b>{pr}</b></td><td>{pl}</td><td><span class="sw {"on" if a else ""}"></span></td><td><a href="#" class="lnk">Editar</a></td></tr>'
              for n, p, pr, pl, a in ZONAS_D) + '</table>'
    + '<div style="background:#FFF3E0;border-radius:16px;padding:14px 16px;font-size:15px;line-height:1.5;margin-top:20px;max-width:760px">'
    '<b>Faltan provincias:</b> Misiones y Corrientes no están en ninguna zona activa. Desde ahí no se puede comprar con envío.</div>')

d_mail = desk('Mail club', dtitle('Mail club', right=NUEVO('Nueva edición'))
    + '<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:18px">'
    + ''.join(f'<div class="card" style="padding:20px;background:{bg};display:flex;flex-direction:column;gap:8px"><div class="row" style="align-items:center"><p class="t" style="font-size:24px">{m}</p>{e}</div>'
              f'<p class="p" style="font-size:15px">{t}</p><p class="hint" style="margin:0">{x}</p><a href="#" class="btn out" style="align-self:flex-start;padding:9px 16px;font-size:14px;margin-top:6px">Editar</a></div>'
              for m, t, e, x, bg in [('Diciembre', 'Gatitos navideños', '<span class="tag ok">A la venta</span>', 'Hasta el 20 · 18 vendidas', '#E6EDDC'),
                                     ('Enero', 'Verano en el cerro', '<span class="tag" style="background:#E3DCD6">Oculta</span>', 'Sale a la venta el 21/12 si la publicás', '#FFF3E0'),
                                     ('Noviembre', 'Té de la tarde', '<span class="tag cn">Cerrada</span>', '31 vendidas', '#FFFFFF')]) + '</div>'
    + '<div class="card" style="padding:22px;margin-top:22px;display:flex;gap:26px;align-items:center;background:#F2A541;position:relative;overflow:visible">'
    f'<img src="{ARTE}gato-sobre.png" alt="" style="width:120px">'
    '<div style="flex:1"><p class="ov" style="color:#4A2E1E">Así se ve hoy en el inicio de la tienda</p><p class="t" style="font-size:26px;margin-top:6px">¡Unite a mi mail club!</p>'
    '<p class="p" style="font-size:15px;margin-top:6px">Comprá hasta el 20 para recibir la carta de diciembre. En papel o digital, sin suscripción.</p></div></div>'
    + '<p class="hint" style="font-size:15px;margin-top:16px">Si el 20 no hay otra publicada, el inicio muestra “La próxima edición abre pronto” con la suscripción al newsletter.</p>')

# ---------- dudas ----------
DECISIONES = [
 ('Stock bajo', 'Cuando quedan 3 unidades o menos. Es un solo número para toda la tienda y Noah lo cambia en Configuración.'),
 ('Rechazar un comprobante', 'Noah escribe el motivo, que es obligatorio. El comprador recibe el email “No pudimos confirmar tu pago” con ese motivo, y el pedido vuelve a “Esperando pago” para que suba otro comprobante dentro del plazo. No cancela ni devuelve el stock.'),
 ('Cancelar a mano', 'Solo antes del pago, y el comprador recibe el email de pedido cancelado. Por ahora no hay devoluciones de pedidos pagados.'),
 ('Marcar entregado', 'Un botón secundario chico en el detalle de un pedido “En camino”. Si Noah no lo toca, se marca solo a los 15 días.'),
 ('Pagos de Mercado Pago para revisar', 'Una tarjeta más en el inicio, que lleva al pedido con el aviso.'),
 ('WhatsApp', 'En Configuración, junto al interruptor, una ayuda corta: hay que mandarle una vez un mensaje a CallMeBot desde el teléfono para activarlo.'),
 ('Archivos digitales', 'Un producto puede tener varios archivos, con una lista para agregar y quitar.'),
 ('Orden', 'Productos y categorías se ordenan arrastrando, en una pantalla aparte.'),
 ('Zonas sin cubrir', 'Queda el aviso cuando hay provincias sin ninguna zona activa.'),
 ('Fuera de esta entrega', 'Newsletter y reseñas.'),
]
d_dudas = ('<div style="width:1360px;height:880px;box-sizing:border-box;padding:56px 72px;background:#FFFFFF;color:#4A2E1E;font-family:\'Nunito\',sans-serif">'
           '<h1 class="t" style="font-size:40px">Decisiones</h1><p class="p" style="font-size:17px;margin:10px 0 26px">Lo que Agustín resolvió sobre el flujo del panel. Las pantallas ya lo muestran así.</p>'
           '<div style="display:grid;grid-template-columns:1fr 1fr;gap:14px 28px">'
           + ''.join(f'<div class="card" style="padding:14px 18px;border-radius:16px"><p class="p" style="font-size:16px;font-weight:800">{t}</p><p class="p" style="font-size:14.5px;line-height:1.5;margin-top:4px">{x}</p></div>' for t, x in DECISIONES)
           + '</div></div>')

# ---------- armado ----------
PAGES = [
 board([('Inicio con pendientes', m_inicio), ('Inicio sin pendientes', m_inicio_vacio), ('Más secciones', m_mas)]),
 board([('Pedidos', m_pedidos), ('Pedido con comprobante', m_detalle), ('Pedido, más abajo', m_detalle_abajo)]),
 board([('Ver el comprobante', m_comprobante), ('Rechazar el pago', m_rechazar), ('Filtro sin pedidos', m_pedidos_vacio)]),
 board([('Después de rechazar', m_reenvio), ('Pedido en camino', m_camino), ('Pago de Mercado Pago para revisar', m_mp)]),
 board([('Pedido para despachar', m_confirmado), ('Cargar el seguimiento', m_despachar), ('Cancelar un pedido', m_cancelar)]),
 board([('Productos', m_productos), ('Producto: fotos y datos', m_form1), ('Producto: formatos', m_form2)]),
 board([('Ordenar productos', m_orden), ('Categorías', m_categorias), ('Sin productos', m_productos_vacio)]),
 board([('Configuración', m_config), ('Configuración, más abajo', m_config2), ('Zonas de envío', m_zonas)]),
 board([('Editar una zona', m_zona), ('Mail club', m_mail), ('Editar una edición', m_edicion)]),
 d_inicio, d_pedidos, d_rechazar, d_productos, d_form, d_config, d_zonas, d_mail, d_dudas,
]
cover = ('<div style="width:1360px;height:880px;box-sizing:border-box;background:#FFFFFF;color:#4A2E1E;font-family:\'Nunito\',sans-serif;display:flex;align-items:center;gap:64px;padding:80px">'
         f'<img src="{ARTE}mini-noah.png" alt="" style="width:400px">'
         '<div><h1 class="t" style="font-size:60px">Noah’s space<br>Maquetas del panel</h1>'
         '<p class="p" style="font-size:20px;line-height:1.55;max-width:660px;margin-top:24px">El panel donde Noah maneja la tienda: pedidos, transferencias, productos, envíos y mail club. Pensado para usarlo sola desde el celular, con los mismos colores y letras de la tienda pero más tranquilo. Primero el celular, de a tres pantallas por página, y después la compu.</p>'
         '<p class="p" style="font-size:16px;line-height:1.5;max-width:660px;margin-top:18px">Los nombres, montos, direcciones y productos son de ejemplo. Lo que está entre corchetes lo completa Noah. La última página junta las decisiones sobre el flujo.</p></div></div>')
html = (f'<!doctype html><html lang="es"><head><meta charset="utf-8"><title>Noah\'s space · Maquetas del panel</title>{FONTS}'
        f'<style>{CSS}@page{{size:1360px 880px;margin:0}}html,body{{margin:0}}.pg{{display:block;page-break-after:always;overflow:hidden;width:1360px;height:880px;position:relative}}a{{text-decoration:none}}</style></head>'
        f'<body>{"".join(f"<section class=pg>{p}</section>" for p in [cover] + PAGES)}</body></html>')
open('maquetas-panel.html', 'w', encoding='utf-8').write(html)
print('ok', len(PAGES) + 1, 'páginas')
