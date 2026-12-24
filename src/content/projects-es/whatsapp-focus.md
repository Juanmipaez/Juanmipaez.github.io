---
# Spanish translation of src/content/projects/whatsapp-focus.md. DRAFT by Claude: review the wording.
summary: Una extensión de navegador que oculta Estados, Canales y Comunidades para que solo veas tus chats. Publicada en Firefox Add-ons.
role: Proyecto personal.
---

## Qué es

WhatsApp Web, sin lo que distrae. La extensión oculta los botones de Estados, Canales y Comunidades. Cada uno tiene su propio interruptor, y uno principal activa o desactiva todo sin recargar la página.

Funciona en Firefox y en navegadores basados en Chromium con el mismo código, en español y en inglés. No recopila datos y pide un solo permiso: almacenamiento, para recordar tus interruptores.

<figure>
<a href="/projects/whatsapp-focus/popup.png"><img src="/projects/whatsapp-focus/popup.png" width="1280" height="800" loading="lazy" alt="Imagen de la tienda con la ventana de la extensión: el interruptor principal activado e interruptores para Estados, Canales y Comunidades." /></a>
<figcaption>La ventana de la extensión.</figcaption>
</figure>

## Cómo funciona

WhatsApp Web redibuja su interfaz todo el tiempo y no tiene identificadores estables, así que borrar los botones no dura. En cambio, la extensión:

1. **Encuentra** cada botón por su etiqueta de accesibilidad (en varios idiomas) o por su ícono, y revisa el tamaño para no confundirlo nunca con un chat.
2. **Lo marca** con un atributo. No se elimina nada de la página.
3. **Oculta** los botones marcados con una sola regla de CSS, así que activar o desactivar una sección es solo agregar o quitar una clase.
4. **Se mantiene al día** con un `MutationObserver` que revisa la página cuando cambia.

## Cómo ejecutarlo

[Instálala desde Firefox Add-ons](https://addons.mozilla.org/en-US/firefox/addon/focus_mode/), o constrúyela con Python 3:

```sh
git clone https://github.com/Juanmipaez/whatsapp_focus_extension
cd whatsapp_focus_extension
python3 build.py   # genera las versiones de Firefox y Chrome en dist/
```

El [README](https://github.com/Juanmipaez/whatsapp_focus_extension#readme) (en inglés) explica cómo cargarla en cada navegador. La extensión no está afiliada a WhatsApp ni a Meta.
