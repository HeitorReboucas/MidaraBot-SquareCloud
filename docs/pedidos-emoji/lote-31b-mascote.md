# Lote 31b: a mascote julgando o prato (26/11/2026)

Pedido do dono (minigame "Cozinhar com capricho", `src/ui/cozinha-imagem.ts`, `desenharPrato`): no fim, a mascote prova
e reage pela nota. ✨ Bom usa `rp_mascote` e 😅 Raspando usa `rp_raspando` (já existem); faltam a cara do 🌟 Excelente e a
do 💦 Mal. São **só imagem** (sem envio ao Discord, sem entrada em `EMOJIS`): `assets/emojis/rp_mascote_encantada.png` e
`rp_mascote_decepcionada.png`. Sem elas, a cena usa `rp_mascote`.

Referências (-i): rp_mascote, rp_raspando (a mascote já aprovada, no estilo dos ícones) e ref9, ref3 (aparência).

```
You are making custom emoji icons for a Discord roleplay server set in modern-day Japan (cozy, cute, kawaii
sticker style). The server has a MASCOT, a cute demon girl. The first two attached pictures are her APPROVED icons
(rp_mascote = default smile, rp_raspando = nervous smile): copy that exact drawing, framing and style. The other
attached pictures show her design. Your job: 2 new expressions, one image file each, with your image generation
tool, saved in `assets/emojis/_bruto/` with the exact file names below. She is the judge who tastes the player's
cooking in a cooking minigame.

## The mascot (keep her EXACTLY as in the approved icons; only the expression changes)
- Cute chibi bust (big head, small shoulders), same framing and size as rp_mascote.
- Long, voluminous, messy wavy pastel-pink hair with ONE white streak in the bangs.
- Two curled ram horns, dark charcoal with grey ridges. Long floppy pink lop ears at the sides, in the hair.
- Heterochromia: the eye on the viewer's LEFT is dark grey-black with a white cross "+"; the eye on the viewer's
  RIGHT is pink-red with a ring-shaped pupil. (When an expression changes the eyes, keep this difference visible.)
- Black high collar with little white cross stitches, big black bow with a small silver bell, dark grey gothic
  blouse with tiny white cross marks.

## Icon style (same as the approved icons)
- Bold clean dark-berry outline (#6E1D47), soft cel shading, one small white shine, thin white sticker border.
- Readable at 32 pixels: big clear expression. Transparent background, nothing behind her. No text or letters.
- Head and shoulders only, cute and wholesome. No food, plate, spoon or drink in the picture: just her face.

## Icons
- rp_mascote_encantada.png: "delighted, this food is perfect!". Eyes wide open and sparkling (a small four-point
  star shine inside each eye, the cross eye keeps its cross, the ring eye keeps its ring), big happy open-mouth
  smile, rosy blush, two tiny sparkles floating next to her head.
- rp_mascote_decepcionada.png: "disappointed, the food got burnt". Sad droopy eyes looking down (cross eye and ring
  eye still recognizable), eyebrows tilted up in the middle, small wobbly frown, one small tear at the corner of an
  eye, a tiny grey puff of smoke floating next to her head. Sad but still cute, not crying hard.

## Rules
1. ONE image per icon, ONE icon in it. Never a sheet or several variations.
2. After each one, check: same mascot as rp_mascote (pink hair, white streak, ram horns, cross eye and ring eye,
   black bow with bell), same framing, transparent background, nothing cropped. If it fails, regenerate it.
3. HOW TO SAVE: your image tool also writes the PNG under `$CODEX_HOME/generated_images/<session>/`. After EACH image,
   copy the newest PNG of that folder to `assets/emojis/_bruto/<file name>` with a shell copy command and check the
   copied file is over 100 KB. Never write the image from base64 inside a command.
4. Only write inside `assets/emojis/_bruto/`. Do not modify, move or delete any other file, and do not overwrite
   an existing file.
5. If you cannot produce real raster images with an image generation tool, STOP and tell me. No SVG or code drawings.

## MANDATORY: finish the whole list
Generate both icons in this single run before writing any final report.
```
