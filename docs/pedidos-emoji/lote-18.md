# Pedido de emojis: lote 18 (sistemas)

Skill pedir-emoji. O bloco abaixo vai para o Codex.

```
You are helping me build a set of custom emoji icons for a Discord roleplay server set in modern-day Japan,
slice of life: school, friendships, romance, work and city life (cafés, train stations, shrines, beaches,
karaoke). Cozy and cute — never fantasy, medieval or combat. The visual identity is PINK, in the old "Amino"
aesthetic: kawaii stickers, sakura petals, ribbon bows, sparkles and little hearts.

## Your job
Generate 12 icon images listed in "ICONS TO GENERATE" below (12 in total), one image file per icon, using
your image generation tool. Save them in the project folder `assets/emojis/_bruto/` with the exact file name given.

## Step 1 - learn the style
Before generating anything, look at the reference images attached to this request: the attached approved icons from this server (match their style exactly: outline, shading, palette, sticker border).
They show the palette and the mood (pastel pink, polka dots, sakura, ribbon bow, dashed "stitch" lines).
Every new icon must look like it belongs to that family. Do NOT copy the default phone emoji (Twemoji, Apple,
Google): replacing those generic emojis is the whole point.

## Style rules (apply to every icon)
- Cute kawaii sticker icon, a single object centered, filling about 80% of a square 1:1 canvas.
- Bold clean dark-berry outline (#6E1D47), flat pastel colors with soft cel shading (base, shadow, highlight)
  and one small white shine, puffy rounded shapes, and a thin white sticker border outside the outline.
- Colors: THIS BATCH IS NOT PINK-THEMED. Use the colors that make sense for each subject (a demon is dark red and
  purple, an angel is white-cream and gold, an elf has forest greens, a die is ivory, a trash can is grey-blue...),
  slightly pastel and soft. Pink only where it really belongs or as a tiny accent. Keep the same outline, shading,
  shine and sticker border as the references, so the set still looks like the same family.
- Keep it simple and chunky: no tiny details, no thin lines. Never use pure white as a large fill (use cream
  #FFF3F8), so it stays visible on a white background.
- Must stay readable when shrunk to 32 pixels (and ideally 20). It will also sit inside a small white disc.
- Transparent background (PNG with alpha). Nothing behind the icon: no color, no gradient, no shadow, no glow,
  no floor, no frame, no checkerboard pattern.
- No text, no letters, no numbers, no watermark.
- A tiny sparkle or similar motif is OPTIONAL here; never force a sakura or a bow where it does not fit.

## Rules for the work
1. ONE image per icon, with ONE single icon in it. Never a sheet, a grid or several variations.
2. Generate them one at a time. After each one, look at it and check: same style as the references, fully
   transparent background, nothing cropped, readable when small, and clearly different from the other icons.
   If it fails, regenerate it (do not keep a bad one).
3. Output size: square, at least 1024x1024, PNG with transparency.
4. Only write inside `assets/emojis/_bruto/` (and the review sheet below). Do not modify, move or delete any
   other file in the project, and do not overwrite an icon that already exists.
5. If you cannot produce real raster images with an image generation tool, STOP and tell me. Do not replace
   the images with SVG, emoji characters or code-drawn shapes.
6. When all icons are done, create `assets/emojis/_revisao_lote-18.png` showing every new icon on a dark strip (#313338) and on a
   white strip, so I can check them. Then list the files you created and any icon you were not happy with.

## ICONS TO GENERATE (file name: where it is used and the single object to draw)

Quality bar: an icon is NOT done if it could be a default phone emoji or stock clip art. Each one needs a
distinct silhouette, at least three shades per color (base, shadow, highlight), and the kawaii sticker look.

IMPORTANT: design an ORIGINAL icon for this server. Do not redraw the phone emoji in pastel colors: invent your own composition, add the small details described, and give it a personality of its own.
These icons appear SMALL inside chat text (about 20 px) and on buttons. Keep them simple, bold and readable.

- rp_presente.png: used for gifts and the 'give an item' screen. Draw a square gift box in red with a gold ribbon and a big bow on top. It must not look like the default phone emoji.
- rp_relogio.png: used for the job clock-in (ponto), hours and schedules. Draw a round alarm clock in sky blue with two bells on top and the hands at ten past ten (no numbers). It must not look like the default phone emoji.
- rp_chave.png: used for bank passwords, keys and unlocking. Draw a single golden old-style key with a heart-shaped bow (handle). It must not look like the default phone emoji.
- rp_recibo.png: used for receipts, bank statements and purchases. Draw a white-cream paper receipt with a zigzag torn bottom, grey line bars (no text) and a small green check stamp. It must not look like the default phone emoji.
- rp_grafico.png: used for investments and earnings going up. Draw a small chart card with three rising green bars and a curved arrow going up and to the right. It must not look like the default phone emoji.
- rp_bussola.png: used for travel between cities and directions. Draw a round brass compass with a red and white needle. It must not look like the default phone emoji.
- rp_grupo.png: used for passengers, people and groups. Draw two simple friendly person silhouettes side by side (one lavender, one mint), round heads, no faces details. It must not look like the default phone emoji.
- rp_dinheiro.png: used for money moving: transfers, payments, salary (Mi-Yens). Draw a small stack of green banknotes with a gold coin and little motion lines, no symbols or numbers on the notes. It must not look like the default phone emoji.
- rp_trofeu.png: used for the bank ranking and top positions. Draw a shiny golden trophy cup with two handles on a small dark base. It must not look like the default phone emoji.
- rp_sinal.png: used for the phone signal bars (phone working). Draw a phone signal icon: four rising rounded bars in mint green, all filled. It must not look like the default phone emoji.
- rp_sem_sinal.png: used for no phone / no signal. Draw the same four rising rounded bars in grey with a small red circle-slash badge in the corner. It must not look like the default phone emoji.
- rp_loja_departamento.png: used for department stores and the store list. Draw a tall department store building with a striped awning, big glass windows and a little flag on top, no text or logo. It must not look like the default phone emoji.

## MANDATORY: finish the whole list
Do not stop after the first few icons and do not hand back a partial report. Keep going until every icon in
the list above exists as its own PNG file in `assets/emojis/_bruto/`, then make the review sheet.
```

## Depois que o Codex terminar

- Recortar só os 12 deste lote, conferir, `npm run emojis -- executar`, `npm run montar -- --mensagens`, reiniciar o bot.
