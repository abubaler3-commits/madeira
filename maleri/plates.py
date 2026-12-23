# The words each new plate is painted from. Every plate shows what the tafsir of its verse says. A person appears only where the verse speaks of one, alone, from behind.
import json, sys
W = 'loose watercolor and ink painting on cream textured paper, delicate ink lines, soft washes, ink splatter, fine art'
G = 'warm luminous watercolor and gouache painting, soft golden light, textured paper, fine art'
K = 'dramatic black ink wash painting, charcoal and sumi ink on rough paper, deep blacks, one accent of dark red, fine art'
O = 'rich oil painting, visible thick brushstrokes, deep luminous colour, fine art masterpiece'
S = 'charcoal and sepia ink drawing with warm golden light, chiaroscuro, textured paper, fine art'
P = 'luminous impressionist oil painting, radiant golden light, lush colour, fine art masterpiece'
BAD = 'text, writing, letters, calligraphy, watermark, signature, frame, border, white margin, cartoon, comic, anime, 3d render, photo, blurry, lowres, halo, wings, glowing figure'
NO = 'people, person, human, figure, silhouette of a man, crowd, face, statue, ' + BAD
ONE = 'crowd, group, many people, two people, woman, face, portrait, nude, deformed, extra limbs, ' + BAD
J = {
 'intro': (W, 'tree, plant, bush, cactus, ' + NO, 'a wide silent desert valley at dawn under an immense calm pale sky, soft low ink mountains far away, smooth sand, almost empty', 11),
 'v2':  (W, NO, 'the night sky opened wide, torn clouds drawn aside to the left and right like curtains, calm deep blue space full of stars between them, thin desert horizon far below, stillness', 21),
 'v4': (W, 'cactus, tree, boxes, coffin, building, road, car, ' + NO, 'an ancient desert cemetery on a cracked barren plain, many open empty graves, deep dark rectangular pits with heaps of thrown out earth beside them, pale dust rising, grey sky, dark hills on the horizon', 44),
 'v5':  (W, 'flowers, trees, animal, water, ' + NO, 'a vast flat plain of pale dry grass, every single stem bowed low to the ground in the same direction, the whole earth bending down, sweeping parallel lines to the horizon, wide calm grey sky with soft light', 51),
 'v6a': (G, ONE+', hood, logs, wheat, tractor', 'one lone farmer in a plain long robe and white turban seen from behind, bent over, digging hard dry earth with a long wooden hoe, long straight furrows running away to a glowing horizon, wide desert field, warm low sun haze', 64),
 'v6b': (G, NO, 'a road that divides in two, the left road leads into a green blooming garden in sunlight, the right road leads into burnt black land with dead trees and dark smoke, footprints in the dust in the foreground', 64),
 'v7':  (G, ONE, 'one man in a plain white robe seen from behind and slightly from the side, raising an open book that shines with golden light in his right hand, green garden at sunrise, wide shot', 71),
 'v9':  (G, BAD+', crowd, face, portrait, deformed', 'one man in a white robe seen from behind walking through an arched garden gate covered in roses toward a stone house with an open door and warm light, a small child running to meet him, fruit trees, stream', 91),
 'v11': (K, ONE+', rope, squatting', 'one lone man fallen to his knees, seen from behind, his back bent and his head buried in his hands, small in an immense dark empty plain, heavy black ink clouds pressing down', 113),
 'v12': (O, 'ship, boat, water, sea, ocean, building, house, tree, ' + NO, 'an immense wall of roaring flames filling the whole picture, blazing red and orange fire, flying sparks, black smoke above, cracked burning black ground below', 125),
 'v13': (O, ONE+', window frame closeup', 'a rich warm room glowing with golden lamps, a low table full of food and fruit, carpets and silk cushions, one man in a fine robe sitting at the table seen from behind at ease, behind the open arch a huge black storm cloud with lightning rolls in over the desert', 133),
 'v14': (K, NO, 'one withered dead plant in cracked dry earth in front of an old leaning gravestone, desolate desert, dark sky, blowing dust', 141),
 'v15': (K.replace('one accent of dark red','one accent of fresh green'), NO, 'one fresh green sprout with new leaves in cracked dry earth in front of an old leaning gravestone, desert, rays of white light breaking through the dark sky', 141),
 'v16': (O, 'sun, sun disc, sunrise, ' + NO, 'twilight after the sun has gone, only the deep red afterglow left along the horizon, crimson fading up into violet and dark blue night, first star, black silhouettes of dunes and palm trees', 163),
 'v17': (O, 'camel, horse, deformed animal, moon, ' + NO, 'deep blue night over a quiet desert village of mud houses with small warm lit windows, a flock of white sheep resting close together beside the wall, birds sleeping in a palm tree, a vast sky with thousands of stars, milky way', 173),
 'v19a': (O, ONE.replace('woman, ','')+', adult, hat, hood, old man, tall, beard', 'a tiny toddler boy, two years old, in a little white tunic, seen from behind, taking his first steps on a long straight road between two rows of blossoming trees, fresh spring morning', 194),
 'v19b': (O, ONE+', hood, bathrobe, belt, hat, old', 'one strong young man in a long plain white thobe and small white cap, seen from behind, walking upright on a long straight road between two rows of green trees, bright summer day', 195),
 'v19c': (O, ONE+', hood, hat, coat, young', 'one very old man in a long grey robe and white turban, bent back, leaning on a wooden staff, seen from behind, walking slowly on a long straight road between two rows of bare trees, snow, grey winter evening', 196),
 'v20': (S, NO, 'a pitch dark empty room, one tall closed door, blinding golden light from outside shining through the gap all around the door and under it, long rays of light on the dark floor, strong contrast', 203),
 'v21a': (S, 'church, gothic, cross, window tracery, open book, pages, ' + NO, 'a closed green book with a golden arabesque cover lying on a carved wooden folding stand, in the prayer hall of an old mosque, rows of horseshoe arches, hanging lanterns, one beam of golden light falling on the book, dust in the light', 213),
 'v21b': (S, ONE, 'one empty prayer rug on the floor of a quiet mosque lit by a shaft of golden light, one man in a dark robe walking away into the shadow, his back turned', 212),
 'v24': (O, NO, 'an endless black volcanic valley with a river of fire far below, black storm clouds, red glow, ash falling, terrifying', 241),
 'v25a': (P, 'autumn, orange leaves, ' + NO, 'a paradise garden in fresh deep green, crystal clear river flowing beneath trees heavy with ripe red and golden fruit, small waterfalls, white and pink flowers, soft golden morning light, white birds', 253),
 'v25b': (P, 'autumn, orange leaves, yellow leaves, fallen fruit, sun disc, ' + NO, 'an endless avenue of deep green fruit trees with red and golden fruit on both sides of a clear shining river stretching to infinity, fresh green grass, white flowers, radiant soft light on the horizon', 253),
 'outro': (G, NO, 'quiet dawn, a single green tree beside still water, vast pale empty sky, soft gold light, large empty space above', 991),
}
def jobs(ids, seed=0, steps=16): return [dict(id=i + ('_%d' % seed if seed else ''), p=J[i][0] + ', ' + J[i][2], n=J[i][1], seed=J[i][3] + seed, steps=steps, w=896, h=1152) for i in ids]
if __name__ == '__main__': json.dump(jobs(sys.argv[3:], int(sys.argv[2])), open(sys.argv[1], 'w'))
