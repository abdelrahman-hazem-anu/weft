# WEFT: how it looks and why

**Idea.** The shop is a cutting room. Everything hangs from one rail, is clipped, pinned or sewn, and one red thread holds it together.
**Colours**, taken from the second look in the "Color theory" video (one loud colour, only where you want eyes):

| Role | Value | Used for |
|---|---|---|
| Cloth | `#E4E6E4` | page, with a fine weave |
| Paper | `#F4F5F4` | cards, tags, fields |
| Ink | `#302E2F` | text, the rail, the clips |
| Deep | `#161415` | the notice at the top, text on red |
| Loud | `#FE3242` | the cloth, the thread, the one main button |

The shop itself is grey, so the clothes bring the colours and red is the only part of the shop that calls. Text on red is Deep (5.0:1), never white. Red as small text is the darker `#B3121F`.

**Type.** Archivo, one variable family: very wide and heavy for the name, normal for reading. Sofia Sans Condensed for tags, labels and prices, like the print on a clothes label.
**Effect.** Cloth. A net of points, each tied to its neighbours, moves by itself and is drawn with WebGL. On the front page it is a red cloth you can pull.
Between two pages a red cloth falls over the screen (plain CSS). The photos of the clothes never move: they hang flat from clips, in their own colours.
**Signature.** The red thread with a needle that runs down the front page as you scroll, passes through a few knots and ends at the foot.
**Motion verb.** Fall and settle. 200 to 700 ms, `cubic-bezier(.5,.08,.3,1)`; tags and labels swing a little and come to rest.
**At rest.** A light wind moves the cloth on the front page. Everything else is still.
**Without WebGL or with reduced motion.** The same front page as a still photo with a still cloth, all photos in place, and pages switch without the falling cloth.
**Pictures.** Free photos from Unsplash, cropped to one family: plain ground, one person, cut at the waist on the same line, so that every top fits every bottom in the look book. Three were black and white and have been coloured.
**Admin, "Cutting room".** The same paper with a grid, tabs along the top like cards in a drawer, dimension lines under the numbers, and one red line in the charts: this period. The period before is a dashed grey line.
