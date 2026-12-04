from base64 import b64encode
import json
from pathlib import Path
import re
from zipfile import ZipFile, ZIP_DEFLATED


kit = Path(__file__).parent
original = kit
scripts = ["calendarioData.js", "personalizacion.js", "ilustraciones.js", "juegos.js",
           "editor.js", "app.js"]
web_files = ["index.html", "style.css", "manifest.webmanifest", "sw.js", "icon.svg",
             "icon-192.png", "icon-512.png", "icon-maskable-512.png", *scripts]


def patch(text, before, after):
    if text.count(before) != 1:
        raise ValueError("No se encontró un cambio esperado en la plantilla.")
    return text.replace(before, after)


def encoded(files):
    return json.dumps({name: b64encode(payload).decode("ascii") for name, payload in files.items()}, separators=(",", ":"))


def neutral_data(source):
    return (source.replace("anio: 2026", "anio: new Date().getFullYear()")
            .replace("Mi Princesa", "Mi amor")
            .replace("mi princesa", "mi amor")
            .replace("MI PRINCESA", "MI AMOR")
            .replace("Con amor, tu niño", "Con amor")
            .replace('¿Cómo firmé la dedicatoria de la portada?', '¿Qué día celebramos Navidad?')
            .replace('["Tu niño", "Tu amigo", "Tu vecino"]', '["25 de diciembre", "1 de diciembre", "31 de diciembre"]'))


def android_app(source):
    return (source.replace('if (shipped && !matchMedia', 'if (!window.CalendarioAndroid && shipped && !matchMedia')
            .replace('if ("serviceWorker" in navigator', 'if (!window.CalendarioAndroid && "serviceWorker" in navigator')
            .replace('const download = gameButton("Guardar recuerdo", "primary", async () => {', '''const download = gameButton("Guardar recuerdo", "primary", async () => {
      if (window.CalendarioAndroid) {
        window.CalendarioAndroid.guardarRecuerdo(item.urlFoto);
        return;
      }'''))


def editable_script(source):
    source = patch(source, 'function draftOperation(db, mode, update)', 'function draftOperation(db, mode, update, key = "borrador")')
    source = patch(source, 'store.get("borrador") : store.put(update, "borrador")', 'store.get(key) : store.put(update, key)')
    source = patch(source, '    const box = element("div");', '    url.closest("label").hidden = true;\n    const box = element("div");')
    start = source.index('  $("shareButton").addEventListener')
    finish = source.index('\n  }));', start) + len('\n  }));')
    source = source[:start] + '''  $("shareButton").addEventListener("click", () => runBusy(async () => {
    say("Preparando y firmando tu aplicación…");
    const apk = await buildCalendarApk(editedDraft(), database);
    saveBlob(apk, "Calendario-de-Adviento.apk");
    say("APK descargado. Ábrelo en un celular Android para instalarlo.");
  }));''' + source[finish:]
    start = source.index('async function buildGiftZip(draft)')
    finish = source.index('  const encoded = new TextEncoder();', start)
    source = source[:start] + '''async function buildGiftFiles(draft) {
  const files = exportFiles.map(name => [name, decodeKitBytes(KIT_WEB_FILES[name])]);
''' + source[finish:]
    source = patch(source, '  return zipFiles(files);', '  return files;')
    source = patch(source, 'function zipFiles(files)', 'function zipFiles(files, align = false)')
    source = patch(source, '    const header = new DataView(new ArrayBuffer(30));', '''    const unpaddedStart = offset + 30 + label.length;
    const padding = align && unpaddedStart % 4 ? (4 - unpaddedStart % 4) : 0;
    const extra = new Uint8Array(padding ? 4 + padding : 0);
    if (padding) {
      const field = new DataView(extra.buffer);
      field.setUint16(0, 0xd935, true);
      field.setUint16(2, padding, true);
    }
    const header = new DataView(new ArrayBuffer(30));''')
    source = patch(source, '    header.setUint16(26,label.length,true);', '''    header.setUint16(26,label.length,true);
    header.setUint16(28,extra.length,true);''')
    source = patch(source, '    entry.setUint32(42,offset,true);', '''    entry.setUint16(30,0,true);
    entry.setUint32(42,offset,true);''')
    source = patch(source, 'parts.push(header.buffer,label,bytes);', 'parts.push(header.buffer,label,extra,bytes);')
    source = patch(source, 'offset += header.byteLength + label.length + bytes.length;', 'offset += header.byteLength + label.length + extra.length + bytes.length;')
    return source


with ZipFile(kit / "base-android.zip") as base:
    configuration = {name: base.read(name) for name in base.namelist() if not name.endswith("/")}
    assert {"AndroidManifest.xml", "resources.arsc", "classes.dex"} <= configuration.keys()
    assert all(name in {"AndroidManifest.xml", "resources.arsc", "classes.dex"} or name.startswith("res/") for name in configuration)
assets = {name: (original / name).read_bytes() for name in web_files}
assets["calendarioData.js"] = neutral_data(assets["calendarioData.js"].decode()).encode()
assets["app.js"] = android_app(assets["app.js"].decode()).encode()
assets["index.html"] = assets["index.html"].decode().replace("Mi Princesa", "Mi amor").encode()
assert assets["personalizacion.js"].decode().strip().endswith("window.calendarioPersonalizado = null;")
assert not any(name.startswith("fotos/") for name in assets)

html = assets["index.html"].decode().replace("\r\n", "\n")
html = re.sub(r'  <link rel="(?:apple-touch-icon|manifest)"[^\n]+\n', "", html)
html = patch(html, 'href="icon.svg"', 'href="data:image/svg+xml;base64,' + b64encode(assets["icon.svg"]).decode() + '"')
css = assets["style.css"].decode() + """
.kit-editor { display:flex; justify-content:center; margin:0 0 22px; }
.kit-editor button { background:#f3e5c3; border-color:#f3e5c3; color:#26382a; }
"""
html = patch(html, '  <link rel="stylesheet" href="style.css">', "  <style>\n" + css + "\n  </style>")
for name in scripts:
    html = patch(html, '  <script defer src="' + name + '"></script>\n', "")
html = patch(html, '      <button id="editButton" class="quiet" type="button">Personalizar</button>\n', "")
html = patch(html, '    <div class="grid-head">', '''    <div class="kit-editor">
      <button id="editButton" class="primary" type="button">Personalizar</button>
    </div>
    <div class="grid-head">''')
html = patch(html, 'Crear versión para regalar', 'Generar APK para Android')
html = patch(html, 'Guarda tus cambios en este navegador o exporta el calendario para llevarlo a otro dispositivo.',
             'Cuando esté listo, puedes descargar tu APK para Android.')
html = patch(html, '  <title>Para Mi amor · Calendario de Adviento</title>', '  <title>Editor · Calendario de Adviento</title>')
code = [
    "const KIT_ANDROID_FILES = " + encoded(configuration) + ";",
    "const KIT_WEB_FILES = " + encoded(assets) + ";",
    *(assets[name].decode() for name in scripts[:4]),
    editable_script((original / "editor.js").read_text(encoding="utf-8")),
    (kit / "firma-apk.js").read_text(encoding="utf-8"),
    (original / "app.js").read_text(encoding="utf-8"),
]
assert all("</script" not in block.lower() for block in code)
html = patch(html, "</body>", "<script>\n" + "\n\n".join(code) + "\n</script>\n</body>")
editable = kit / "Abrir calendario.html"
editable.write_text(html, encoding="utf-8")
with ZipFile(kit / "Kit-Calendario-de-Adviento.zip", "w", ZIP_DEFLATED) as package:
    for name in (editable.name, "LEEME.txt"):
        package.write(kit / name, name)
