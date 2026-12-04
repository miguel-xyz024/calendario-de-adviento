# 🎄 Calendario de Adviento en pareja

Un calendario de 24 sorpresas para regalarle a tu pareja. Escribe tus cartas, añade tus fotos y prepara un reto para cada día de diciembre. Al resolverlo, se descubre el recuerdo.

## Crea tu regalo

1. [Descarga el kit personalizable](./Kit-Calendario-de-Adviento.zip?raw=true) y extrae los archivos.
2. Abre **Abrir calendario.html** en Chrome o Edge desde tu computador.
3. Pulsa **Personalizar** para cambiar la portada, los mensajes y las fotos. Usa **Modo vista previa** para probar los 24 regalos.
4. Pulsa **Generar APK para Android**. Comparte el archivo **Calendario-de-Adviento.apk** que descarga el navegador.

Cada regalo se habilita en su fecha. La app Android funciona sin conexión y guarda el progreso en el celular. La edición y la generación del APK se hacen en el navegador.

## Qué incluye

- Siete tipos de reto: rompecabezas, juego deslizante, memorama, raspa y gana, trivia, palabra secreta y sopa de letras.
- Una foto y una carta personalizables para cada día.
- Cuatro pistas, un contador de regalos abiertos y la opción de guardar las fotos reveladas.
- Un respaldo editable en JSON para continuar en otro momento.

## Desarrollo

Ejecuta `node abrir.mjs` en la raíz y abre `http://127.0.0.1:8734/`. No hay dependencias de npm.

| Archivo | Contenido |
| --- | --- |
| `calendarioData.js` | Portada, textos de ejemplo y configuración de los 24 días |
| `editor.js`, `app.js`, `juegos.js` | Editor, calendario y motores de juego |
| `manifest.webmanifest`, `sw.js` | Instalación y caché de la versión web |
| `firma-apk.js`, `ensamblar-kit.py` | Firma local y generación del kit descargable |
| `MainActivity.java`, `AndroidManifest.xml`, `styles.xml` | Contenedor Android y selector para guardar fotos |

Después de modificar la versión web ejecuta `python ensamblar-kit.py` con Python 3.9 o posterior para regenerar el ZIP. El script usa `base-android.zip` como contenedor compilado. Si modificas el código nativo, actualiza esa base con Android SDK antes de regenerar el kit.

## Próximas ideas

Más minijuegos, otras fechas especiales para celebrar juntos y nuevos diseños para personalizar el regalo. Puedes abrir un [issue](../../issues) para proponer una idea o indicar un error.
