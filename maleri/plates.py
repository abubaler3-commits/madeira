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
 'intro': (W, NO, 'vast quiet desert valley at dawn under an immense empty pale sky, low ink mountains on the horizon, a few dry thorn trees, large empty space above', 11),
 'v2':  (W, NO, 'the night sky opened wide, torn clouds drawn aside to the left and right like curtains, calm deep blue space full of stars between them, thin desert horizon far below, stillness', 21),
 'v4': (W, NO, 'an ancient desert cemetery with every grave broken open, rows of deep rectangular black empty pits, stone slabs thrown aside, heaps of earth, dust rising from the holes, wide pale sky, high viewpoint', 44),
 'v5':  (W, NO, 'a perfectly flat endless empty plain under an immense pale sky, smooth silent earth to the horizon, a thin line of light on the horizon, minimal', 51),
 'v6a': (G, ONE, 'a poor porter in a beige robe and white turban, bent double under an enormous bundle of firewood on his back, much larger than himself, walking up a steep stony mountain path toward the light, seen from behind, wide shot', 64),
 'v6b': (G, NO, 'a long straight road with a single trail of footprints leading to a bright horizon, the left half of the land green with flowers, the right half scorched black earth with burnt trees, symmetrical', 62),
 'v7':  (G, ONE, 'one man in a plain white robe seen from behind and slightly from the side, raising an open book that shines with golden light in his right hand, green garden at sunrise, wide shot', 71),
 'v9':  (G, BAD+', crowd, face, portrait, deformed', 'one man in a white robe seen from behind walking through an arched garden gate covered in roses toward a stone house with an open door and warm light, a small child running to meet him, fruit trees, stream', 91),
 'v11': (K, ONE, 'one lone man on his knees seen from behind, bent over with his head in his hands, tiny in an immense dark empty void, black ink clouds', 111),
 'v12': (O, 'ship, boat, water, sea, ocean, building, house, tree, ' + NO, 'an immense wall of roaring flames filling the whole picture, blazing red and orange fire, flying sparks, black smoke above, cracked burning black ground below', 125),
 'v13': (S, ONE, 'a rich lamp-lit room with a low table full of food and fruit, golden lamps, carpets and cushions, one man in a fine robe reclining at the table seen from behind, through the large window a black storm with lightning approaches', 131),
 'v14': (K, NO, 'one withered dead plant in cracked dry earth in front of an old leaning gravestone, desolate desert, dark sky, blowing dust', 141),
 'v15': (K.replace('one accent of dark red','one accent of fresh green'), NO, 'one fresh green sprout with new leaves in cracked dry earth in front of an old leaning gravestone, desert, rays of white light breaking through the dark sky', 141),
 'v16': (O, NO, 'the red afterglow after sunset over the desert, blazing crimson and violet sky in long bands, dark dunes and palm trees, beginning of night', 161),
 'v17': (O, NO, 'deep blue night over a desert oasis, thousands of stars, flocks of birds returning to the palm trees, camels and sheep resting beside small mud houses with warm lit windows', 171),
 'v19a': (O, ONE.replace('woman, ','')+', adult, hat, old man, tall', 'a tiny toddler boy, two years old, in a little white robe, seen from behind, taking his first steps on a long straight road between blossoming trees, spring morning', 194),
 'v19b': (O, ONE, 'one strong young man in a white robe seen from behind walking alone on a long straight road, green trees, bright summer day', 191),
 'v19c': (O, ONE, 'one very old man in a white robe with a walking stick, bent back, seen from behind walking alone on a long straight road, bare trees, snow, grey winter evening', 191),
 'v20': (S, NO, 'a dark empty room with a great closed wooden door, brilliant golden light blazing through the cracks around the door, light beams across the floor', 201),
 'v21a': (S, NO, 'a closed old leather book on a carved wooden folding stand in a quiet mosque with arches, a beam of light from a high window, dust in the light', 211),
 'v21b': (S, ONE, 'one empty prayer rug on the floor of a quiet mosque lit by a shaft of golden light, one man in a dark robe walking away into the shadow, his back turned', 212),
 'v24': (O, NO, 'an endless black volcanic valley with a river of fire far below, black storm clouds, red glow, ash falling, terrifying', 241),
 'v25a': (P, NO, 'a paradise garden, clear rivers flowing beneath trees heavy with fruit, waterfalls, flowers, golden morning light, white birds', 251),
 'v25b': (P, NO, 'an endless avenue of fruit trees along a shining river stretching to infinity, radiant light on the horizon, flowers', 252),
 'outro': (G, NO, 'quiet dawn, a single green tree beside still water, vast pale empty sky, soft gold light, large empty space above', 991),
}
def jobs(ids, seed=0, steps=16): return [dict(id=i + ('_%d' % seed if seed else ''), p=J[i][0] + ', ' + J[i][2], n=J[i][1], seed=J[i][3] + seed, steps=steps) for i in ids]
if __name__ == '__main__': json.dump(jobs(sys.argv[3:], int(sys.argv[2])), open(sys.argv[1], 'w'))
