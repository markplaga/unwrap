# Unwrap

Wrap any link as a gift. Paste a web address, pick a setting, paper, ribbon and tag, and send the link it gives you. Whoever opens it finds a wrapped box, pulls the ribbon, opens the paper, lifts the lid and reads your card. Then they can pass it on, or start a brand new gift of their own.

Live: https://markplaga.github.io/unwrap/

## How it works

- It's a plain website. There is nothing to install or build, and no server.
- The whole gift (link, names, note, choices) is written into the end of its own link, after the `#`. Browsers don't send that part to the web host, so nothing is stored anywhere. Anyone who has the link can open the gift.
- Only ordinary `http` and `https` addresses can be wrapped, and the card always shows where the link goes before it's opened.
- "Show QR code" draws the same link as a code, on your own device. Someone scans it and the wrapped gift opens on their phone.
- "See it in your room" uses the phone's camera, in the browser only. Nothing is recorded or sent. Where the browser supports room tracking (Chrome on Android, Meta Quest) the gift is anchored to a real surface.

## Files

- `index.html`, `style.css`
- `js/main.js` the page and the unwrapping steps
- `js/gift.js` the box, paper, ribbon and tag
- `js/stage.js` settings, light and shadows
- `js/papers.js` wrapping papers and ribbon colours. Add one here and it shows up in the picker.
- `js/link.js` packs a gift into a link and checks addresses
- `js/code.js` draws the QR code
- `js/room.js` camera and room view
- `js/sound.js` ribbon, paper and lid sounds
- `scenes/` the Blender scripts that made the five settings

## Credits

three.js (MIT). qrcode-generator by Kazuhiko Arase (MIT). Fonts: La Belle Aurore and Hanken Grotesk (SIL Open Font License). The settings are original Blender renders, lit in part with the CC0 studio lights that ship with Blender (by Greg Zaal, Poly Haven).
