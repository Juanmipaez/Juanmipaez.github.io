---
title: Focus Mode for WhatsApp Web
summary: A browser extension that hides Status, Channels and Communities, so you only see your chats. Published on Firefox Add-ons.
status: done
stack: [JavaScript, CSS, WebExtensions]
role: Personal project.
repo: https://github.com/Juanmipaez/whatsapp_focus_extension
demo: https://addons.mozilla.org/en-US/firefox/addon/focus_mode/
demoKind: addon
order: 5
---

## What it is

WhatsApp Web, without the parts that distract. The extension hides the Status, Channels and Communities buttons. Each one has its own switch, and a main switch turns everything on or off without reloading the page.

It works in Firefox and in Chromium-based browsers from the same source, in Spanish and English. It collects no data and asks for a single permission: storage, to remember your switches.

<figure>
<a href="/projects/whatsapp-focus/popup.png"><img src="/projects/whatsapp-focus/popup.png" width="1280" height="800" loading="lazy" alt="Store image of the extension's popup in Spanish, with the main switch on and separate switches for Status, Channels and Communities." /></a>
<figcaption>The popup, in Spanish.</figcaption>
</figure>

## How it works

WhatsApp Web redraws its interface all the time and has no stable IDs, so deleting the buttons doesn't last. Instead, the extension:

1. **Finds** each button by its accessible label (in several languages) or its icon, with a size check so it never matches a chat.
2. **Tags** it with an attribute. Nothing is removed from the page.
3. **Hides** the tagged buttons with one CSS rule, so turning a section on or off is only adding or removing a class.
4. **Keeps up** with a `MutationObserver` that checks the page again when it changes.

## How to run

[Install it from Firefox Add-ons](https://addons.mozilla.org/en-US/firefox/addon/focus_mode/), or build it with Python 3:

```sh
git clone https://github.com/Juanmipaez/whatsapp_focus_extension
cd whatsapp_focus_extension
python3 build.py   # writes the Firefox and Chrome builds to dist/
```

The [README](https://github.com/Juanmipaez/whatsapp_focus_extension#readme) explains how to load it in each browser. The extension isn't affiliated with WhatsApp or Meta.
