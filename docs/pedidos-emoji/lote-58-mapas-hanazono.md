# Lote 58: mapas de Hanazono (29/11/2026)

Depois do protótipo do 🌸 Parque das Cerejeiras (lote 57b/57c, aprovado pelo dono: objetos PINTADOS na cena, versão quebrada
editada da mesma imagem), mais 4 canais de Hanazono, um de cada tipo: interior (Konbini 24h), praia, rua e estação.
Moradia de jogador fica sem mapa por enquanto (pedido do dono).

Uma rodada do Codex por canal (nunca duas ao mesmo tempo), com o parque (`chao_v2.png`) como referência de estilo e escala.
Saem em `assets/mapas/_bruto/<canal>/chao.png` e `chao_quebrado.png` e viram `assets/mapas/<canal>/chao.webp` e
`chao_quebrado.webp`. Depois: conferir o alinhamento pela diferença, marcar a planta e as lâmpadas em `src/data/mapas.ts`.

O começo de todo pedido é o bloco COMUM; depois vem o bloco do canal.

## COMUM

```
You are painting game map art for a Discord roleplay server set in modern-day Japan (slice of life, cozy, cute).
The attached image is an approved map from the same game (a park). Match it EXACTLY in style and scale: cozy top-down RPG
map seen from above with a slight 3/4 tilt (you see the tops of things and a little of their front), soft anime painting,
clean lines, soft cel shading, light from the upper left with soft shadows to the lower right, soft varied pastels.
Scale: the map is a 20 x 12 grid of 80 px squares (the grid is NOT drawn); a person standing would fit in about one square,
a park bench is about 1.5 squares long. Big furniture (desks, tables, shelves, benches, beds) sits on whole
squares, and walkways between rows of furniture are at least one full square (80 px) wide. Every object is painted INTO the scene (shadows and ground touching its base), each
one a little different (angles, sizes), never the same copy pasted twice.
Bright neutral daytime light (the game tints it for night by code), lamps and screens OFF. No people, no animals, no text,
no letters, no numbers, no logos, no signs with writing, no watermark, NO grid lines.

You will make 2 images, 1600 x 960 PNG each, and save them in the folder given below. Do not write or change anything
outside that folder.
- Image 1, `chao.png`: the place described below, with all its objects.
- Image 2, `chao_quebrado.png`: EDIT Image 1 and keep EVERYTHING identical pixel for pixel (same framing, same everything),
  except that the objects listed as breakable are now broken IN PLACE (described below). Nothing else changes.

MANDATORY: generate BOTH images, Image 2 by editing Image 1, before you answer. Do not stop after the first, do not ask
for confirmation. At the end, list the 2 file names you saved.
```

## 🏪 konbini-24h

```
Folder: `assets/mapas/_bruto/konbini-24h/`
THE PLACE: the inside of a small Japanese 24-hour convenience store, seen from above with the roof removed (a cutaway).
Light grey and white floor tiles. The walls are a thin border around the store (top, left and right edges of the image).
- Bottom strip (the last row and a half): the outside sidewalk with the glass front wall and an automatic sliding glass door
  in the middle; outside, a cigarette-free bench area with 2 trash/recycling bins and a small bicycle parking with 2 bicycles.
- Along the top wall: a long row of glass-door drink fridges (cold drinks, no labels with text).
- Along the left wall: a magazine rack by the front window and a copy/ATM machine.
- Middle: 3 parallel aisles of low shelves (snacks, onigiri, bento, instant noodles, toiletries: colorful but no text) with
  walkable aisles between them, running from top to bottom.
- Right side: the checkout counter (L-shaped) with a register, a steaming oden pot, a fried-chicken warmer case and a coffee
  machine; behind it a door to the staff room.
- A small round mint floor mat at the door.
BREAKABLE (Image 2): the 3 shelf aisles knocked over or crooked with snacks and onigiri scattered on the floor; two fridge
glass doors cracked like a spider web with a few bottles on the floor; the magazine rack knocked over with magazines spread;
the coffee machine smashed and leaking a puddle; the 2 trash bins outside knocked over with litter; the 2 bicycles fallen.
The counter, walls, door, floor and register stay intact.
```

## 🏖️ praia-de-hanazono

```
Folder: `assets/mapas/_bruto/praia-de-hanazono/`
THE PLACE: a small sunny beach in a flowery seaside town.
- Top third: the sea, turquoise near the shore and deeper blue at the top edge, gentle white foam lines where waves touch the
  sand.
- A wooden pier starts on the sand in the upper-right area and goes up into the sea, past the top edge.
- Middle: light cream sand with a few shells and footprints; 3 colorful beach parasols (mint, butter yellow, lilac stripes)
  each with a beach towel or a folding beach chair under it; a beach volleyball net with two poles; a tall white lifeguard
  chair; a couple of smooth rocks near the water on the left.
- A small wooden shaved-ice (kakigori) stall with a striped awning on the sand near the lower left, with a small cooler box.
- Bottom strip: a low stone sea wall / promenade with wide steps going down to the sand in the middle, 2 old-fashioned
  promenade lamp posts on it, a bench, and a few potted hibiscus.
BREAKABLE (Image 2): the 3 parasols snapped and fallen with the towels and chairs tumbled; the volleyball net torn with one
pole leaning; the shaved-ice stall's awning ripped and the stall cracked, cooler knocked over with ice spilled; the lifeguard
chair cracked and leaning; the promenade bench split; the potted hibiscus broken with soil spilled. The sea, pier, sand, sea
wall, steps, rocks and the 2 lamp posts stay intact.
```

## 🌆 ruas-residenciais

```
Folder: `assets/mapas/_bruto/ruas-residenciais/`
THE PLACE: a quiet Japanese residential neighborhood crossing, seen from above.
- Two narrow asphalt streets cross in a plus shape near the middle (one left-right, one top-bottom), light grey asphalt with
  faded white edge lines (no letters painted on the road).
- The 4 corners are the front yards of small Japanese houses: low concrete block walls with small gates, a bit of garden
  (potted plants, a small tree, a trimmed hedge), the edge of each house roof at the image border (the houses themselves
  are mostly outside the image).
- Wooden or concrete utility poles at the street edges (4 of them), with a couple of thin wires crossing the image.
- A drink vending machine against one corner wall; a round convex traffic mirror on a pole at the crossing; a small
  garbage collection spot with a green net; 2 bicycles parked by a gate; a mailbox at a gate; a small stone Jizo shrine
  with a red bib in one corner; a few potted flowers along the walls.
BREAKABLE (Image 2): the vending machine glass cracked and dented with cans on the street; the traffic mirror shattered and
bent; the 2 bicycles fallen and twisted; the mailbox knocked off; the potted plants broken with soil on the street; the
garbage net torn with bags spilled; a section of one hedge slashed. The streets, block walls, gates, houses, utility poles,
wires and the Jizo shrine stay intact.
```

## 🚉 estação-de-hanazono

```
Folder: `assets/mapas/_bruto/estação-de-hanazono/`
THE PLACE: the small station of a seaside home town, seen from above.
- Top part: the railway: two rails on gravel running left to right across the whole image, with a short bit of fence behind.
- Below it: a single long concrete platform with a yellow tactile line along the edge, running left to right, with a thin
  roof cover in the middle part (draw the roof as a light translucent canopy so the benches under it are still visible),
  3 wooden benches, a drink vending machine, a timetable board (blank, no text) and 2 platform lamps.
- Middle: a small wooden station building (cutaway, roof removed) with 2 automatic ticket gates, a ticket machine, a tiny
  staff window, connecting the platform to the square below.
- Bottom part: the station square: a bus stop with a small shelter, a taxi waiting spot marked on the asphalt (no
  letters), bicycle parking with 3 bicycles, a taiyaki street stall with a little awning, flower planters, a clock on a
  pole (no numbers, just hands), and 2 street lamps.
BREAKABLE (Image 2): the 3 benches split; the vending machine glass cracked and dented with cans on the floor; the taiyaki
stall's awning ripped and counter cracked; the bus shelter glass shattered; the bicycles fallen; the flower planters
broken with soil spilled; the timetable board knocked down. The rails, platform, canopy, station building, ticket gates,
ticket machine, lamps and the clock stay intact.
```

## 🧺 lavanderia-bolhas

```
Folder: `assets/mapas/_bruto/lavanderia-bolhas/`
THE PLACE: the inside of a small Japanese coin laundry, seen from above with the roof removed (a cutaway). Light mint and
white floor tiles; the walls are a thin border around the room (top, left and right edges).
- Bottom strip: the outside sidewalk with the glass front and a sliding glass door in the middle, a potted plant and a
  bicycle by the door.
- Along the top wall: a row of 6 front-loading washing machines (round glass doors, some with colorful laundry inside).
- Along the right wall: a stack of 4 big dryers, round glass doors.
- Along the left wall: a coin/detergent vending machine and a small sink with a folding counter.
- Middle: a long folding table, 4 plastic chairs in pastel colors, a low shelf full of old manga (no readable text), 2
  laundry carts with baskets, a small round side table with a plant.
BREAKABLE (Image 2): two washing machines with the glass doors cracked and water and foam leaking on the floor; the folding
table split; the plastic chairs knocked over and one cracked; the manga shelf toppled with manga spread on the floor; the 2
laundry carts overturned with clothes spilled; the detergent vending machine dented with its panel cracked. The walls,
door, dryers, sink and floor stay intact.
```

## 💊 farmácia-hanazono

```
Folder: `assets/mapas/_bruto/farmácia-hanazono/`
THE PLACE: the inside of a bright Japanese drugstore, seen from above with the roof removed (a cutaway). White and light
lilac floor tiles; the walls are a thin border around the store (top, left and right edges).
- Bottom strip: the outside sidewalk with the glass front and an automatic door in the middle, and a small sale cart with
  boxes of tissues outside (no text).
- Along the top wall: the pharmacy counter with a glass window, shelves of medicine boxes behind it, a small consultation
  booth with two stools.
- Middle: 3 aisles of shelves: skincare and face masks (pastel bottles and sheet-mask packs), cold medicine and
  vitamins, toiletries; walkable aisles between them.
- Right side: the checkout counter with a register and a jar of ginger candies; a blood pressure machine with a chair.
- Left wall: a cosmetic tester table with a round mirror, a basket stand by the door.
BREAKABLE (Image 2): the 3 aisle shelves knocked over with bottles and boxes scattered and a pink lotion puddle; the tester
table cracked with the mirror shattered; the basket stand knocked over; the sale cart outside overturned; the blood
pressure machine knocked off its stand. The walls, door, pharmacy counter, checkout counter and floor stay intact.
```

## 🏢 prefeitura-de-hanazono

```
Folder: `assets/mapas/_bruto/prefeitura-de-hanazono/`
THE PLACE: the main service hall of a small Japanese town hall, seen from above with the roof removed (a cutaway). Polished
light wood floor; the walls are a thin border around the hall (top, left and right edges).
- Bottom strip: the outside front plaza with the entrance doors in the middle, a flower bed on each side and a white clock
  pillar (clock with hands only, no numbers).
- Along the top: a long service counter split into 4 windows with low partitions, chairs on the staff side, stacks of
  papers and stamp pads.
- Middle: 4 rows of waiting benches (light blue seats) facing the counter; a ticket number machine on a stand (screen off).
- Left wall: a big community bulletin board with colorful posters (shapes only, no text) and a rack of leaflets.
- Right wall: a writing desk with pens on chains and forms, a water cooler, a potted big plant, a small kids' corner with
  a play mat and soft blocks.
BREAKABLE (Image 2): the waiting benches knocked over and two split; the ticket machine knocked down; the writing desk
cracked with forms scattered; the water cooler knocked over with a puddle; the leaflet rack toppled with leaflets spread;
the potted plant broken with soil spilled; the bulletin board torn with posters fallen. The walls, doors, service counter,
partitions, clock pillar and floor stay intact.
```

## 🏠 apartamentos-hanazono

```
Folder: `assets/mapas/_bruto/apartamentos-hanazono/`
THE PLACE: the ground floor and front courtyard of a five-story apartment building in a seaside town, seen from above.
- Top part: the building's ground floor as a cutaway (roof removed): an entrance hall with a glass door, a wall of metal
  mailboxes (no names), an elevator door and a staircase going up, a small notice board (no text), and the edge of the
  building with green-planted balconies just visible at the top border.
- Middle: the courtyard: concrete paving with a few square planters full of flowers and small trees, 2 benches, a small
  bicycle parking with a roof (4 bicycles), a garbage collection shed with green bins.
- Left: a tiny garden corner with a rocking spring toy for kids and a sandbox-sized flower bed.
- Bottom strip: the sidewalk and a narrow street with a drink vending machine and a street lamp.
BREAKABLE (Image 2): the 2 benches split; the bicycles fallen; the planters cracked with soil and flowers spilled; the
garbage bins knocked over with bags spilled; the vending machine glass cracked with cans on the sidewalk; the spring toy
bent and fallen. The building, hall, mailboxes, elevator, stairs, paving, bike roof, shed, street and lamp stay intact.
```

## 🏡 casas-de-hanazono

```
Folder: `assets/mapas/_bruto/casas-de-hanazono/`
THE PLACE: a quiet dead-end lane of small family houses, seen from above.
- A narrow paved lane enters from the bottom edge in the middle and ends in a small round turnaround in the upper middle.
- On both sides: the front gardens of 4 small Japanese houses (the house fronts with their entrances, genkan steps and
  sliding doors at the image sides and top; roofs mostly outside the image), each with a low gate, hydrangea bushes
  (blue, lilac, pink), a small vegetable patch or flower pots, a clothesline with laundry in one yard, a small car or
  bicycle in another.
- In the lane: a utility pole with wires, a street lamp, a small round mirror on a pole, a garbage net spot, a kid's
  tricycle left outside.
- Each house different (colors of walls and gates: cream, mint, light wood, pale blue).
BREAKABLE (Image 2): the hydrangea bushes slashed down; the flower pots broken with soil spilled; the clothesline snapped
with laundry on the ground; the bicycle and the tricycle fallen and bent; the car's windshield cracked; one low gate
knocked off its hinges; the mirror shattered; the garbage net torn with bags spilled. The houses, walls, lane, utility
pole, wires and the street lamp stay intact.
```
