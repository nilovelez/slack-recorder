# Chrome Web Store listing

Everything the Chrome Web Store developer dashboard asks for, ready to copy. The package is `dist/slack-huddle-recorder-<version>.zip`, built with `node scripts/build.mjs`. The images are in `store/images/`, rendered from `store/src/` with `node store/render.mjs`.

## Package

- **File:** `dist/slack-huddle-recorder-1.0.1.zip` (1.0.0 and 1.0.1 both approved on 2026-12-20)
- **Store page:** https://chromewebstore.google.com/detail/huddle-recorder-for-slack/jhmnhdbcielbgmhknecbmccblclakeom
- **Visibility (first release):** Unlisted (only people with the link can find and install it). Switch to Public after a WordPress group has tried it.
- **Distribution:** all regions.

## Store listing

**Name** (from the manifest): Huddle Recorder for Slack

**Summary** (from the manifest, at most 132 characters):

- English: Records Slack huddles opened in Chrome as one automatically composed video: grid, active speaker and screen share.
- Spanish: Graba las juntas (huddles) de Slack en Chrome como un solo vídeo, compuesto solo: cuadrícula, quien habla y pantalla compartida.

**Category:** Productivity › Communication (if the dashboard offers only top-level categories: Productivity).

**Language:** English (Spanish is included through `_locales/es`; add a Spanish listing with the texts below).

The store shows the summary right above the description, as if it were its first line: the description must not start by saying the same.

### Description (English)

```
Hold your meetings in Slack and keep the recording: a class, a talk, your community or your team.

Open the huddle in Chrome and press Record. When you finish, the video is in your Downloads folder, ready to publish. No editing, no technical skills, and it works with any Slack workspace.

WHAT YOU GET
• Everyone in a grid when nobody stands out.
• The person speaking, full screen.
• A shared screen, large, with the presenter's camera in a corner.
• Everyone's audio, including yours, and the sound of a shared screen.
• Profile photos for people without a camera.
• An MP4 video (1080p, 30 fps) in your Downloads folder.

HOW TO RECORD
1. Open Slack in Chrome (app.slack.com), not in the Slack desktop app.
2. Join the huddle and open it in its own window (the extension shows a hint with a button for it).
3. Press ● Record at the top of the huddle window, and tell the attendees.
4. Press ■ Stop when you finish. The video is saved to Downloads.

Keep the huddle window visible while recording: even a small part of it on screen is enough.

NOTHING IS LOST
The video is written to the browser's storage while it is recorded. If you leave the huddle or close its window by mistake, it is saved anyway. If Chrome closes, Slack offers to save the recording the next time you open it.

PRIVATE BY DESIGN
Everything happens on your computer. Nothing is sent to the developer or anyone else: no accounts, no analytics.

Free software (GPL 2.0 or later): https://github.com/nilovelez/slack-recorder

Huddle Recorder for Slack is not created by, affiliated with, or supported by Slack Technologies, LLC.
```

### Description (Spanish)

```
Haz tus reuniones en Slack y quédate con la grabación: una clase, una charla, tu comunidad o tu equipo.

Abre la junta en Chrome y pulsa Grabar. Al terminar, tienes el vídeo en la carpeta Descargas, listo para publicar. No hay que editar nada ni tener conocimientos técnicos, y funciona con cualquier espacio de trabajo de Slack.

QUÉ CONSIGUES
• Todo el mundo en cuadrícula cuando nadie destaca.
• Quien habla, a pantalla completa.
• La pantalla compartida en grande, con la cámara de quien presenta en una esquina.
• El audio de todos, también el tuyo, y el sonido de la pantalla compartida.
• La foto de perfil de quien no tiene cámara.
• Un vídeo MP4 (1080p, 30 fps) en tu carpeta Descargas.

CÓMO GRABAR
1. Abre Slack en Chrome (app.slack.com), no en la aplicación de escritorio.
2. Entra en la junta y ábrela en su propia ventana (la extensión te muestra un aviso con un botón para hacerlo).
3. Pulsa ● Grabar arriba en la ventana de la junta y avisa a los asistentes.
4. Pulsa ■ Detener al terminar. El vídeo se guarda en Descargas.

Mantén visible la ventana de la junta mientras grabas: basta con que se vea un trozo.

NO SE PIERDE NADA
El vídeo se va guardando en el almacenamiento del navegador mientras se graba. Si sales de la junta o cierras su ventana sin querer, se guarda igualmente. Si Chrome se cierra, Slack te ofrece guardar la grabación la próxima vez que lo abras.

PRIVADA POR DISEÑO
Todo ocurre en tu ordenador. No se envía nada al desarrollador ni a nadie: sin cuentas, sin analítica.

Software libre (GPL 2.0 o posterior): https://github.com/nilovelez/slack-recorder

Huddle Recorder for Slack no ha sido creada por Slack Technologies, LLC, ni está afiliada a ella ni cuenta con su respaldo.
```

### Images

| Field | File |
|---|---|
| Store icon (128×128) | `extension/icons/icon-128.png` |
| Screenshots (1280×800), English | `store/images/en/`, `1-button.png` to `4-saved.png`, in that order |
| Screenshots (1280×800), Spanish | `store/images/es/`, the same four |
| Small promo tile (440×280) | `store/images/promo-small-440x280.png` |

The store shows the screenshots in a carousel about 590 px wide, with 90 px thumbnails: one idea, one short title and one big picture each. To change them, edit `store/src/slides.html`.

### Links

- **Homepage:** https://huddlerecorder.nilovelez.com/ (was the GitHub repository; change it in the dashboard once the website is live)
- **Support:** https://github.com/nilovelez/slack-recorder/issues

## Privacy practices

**Single purpose:**

```
Record a Slack huddle opened in Chrome as one automatically composed video (grid, active speaker, screen share with the presenter's camera) and save it to the Downloads folder.
```

**Permission justifications:**

- **downloads:**
  ```
  Saves the finished recording to the Downloads folder and checks when the download is complete, so the temporary copy kept in the browser's storage during the recording can be deleted. Without it, recordings could not be cleaned up safely.
  ```
- **Host permission https://*.slack-edge.com/\*:**
  ```
  Slack serves participants' profile photos from this domain without CORS headers. The extension downloads them to draw people who have no camera in the recorded video; a web page cannot read these images without breaking the recording. No other request is made to this domain.
  ```
- **Content scripts on https://app.slack.com/\*:**
  ```
  The extension runs inside Slack's web page and huddle window to read the huddle (participants, who is speaking, screen share) and record its video and audio. It does nothing on any other site.
  ```

**Remote code:** No, I am not using remote code. (All code is in the package; no external scripts, no `eval`.)

**Data usage:** the extension does not collect or transmit user data. Everything it reads is processed on the user's computer, and the only network requests are for profile photos from Slack's own servers. Leave every data type unchecked, and certify:

- I do not sell or transfer user data to third parties, outside of the approved use cases.
- I do not use or transfer user data for purposes that are unrelated to my item's single purpose.
- I do not use or transfer user data to determine creditworthiness or for lending purposes.

**Privacy policy URL:** https://huddlerecorder.nilovelez.com/privacy/ (was https://github.com/nilovelez/slack-recorder/blob/main/PRIVACY.md; change it in the dashboard once the website is live)

## Account

Published with Nilo Vélez's Google account. The Chrome Web Store developer account has a one-time registration fee and asks for a verified contact email; the account holder sets these up.
