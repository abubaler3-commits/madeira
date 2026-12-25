# The journey: one world, one unbroken flight, nobody in the picture. The camera itself is the human being the surah speaks to.
import json, sys
LOOK = 'Epic cinematic film still from a high-end commercial, photorealistic, shot on large format camera with a wide anamorphic lens, volumetric light, dramatic contrast, rich amber and deep blue colour grade, fine natural detail, deep focus, vertical full frame picture filled from edge to edge, the lower part calm and softly lit with visible texture. Completely uninhabited, no people, no figures, no writing.'
MOVE = 'One unbroken cinematic drone shot, the camera flies forward without stopping. Photorealistic, epic, dramatic light, fluid natural motion, high-end commercial. Nobody is in the scene.'
KEEP = ' Keep the same place, the same horizon and the same camera direction, photorealistic cinematic film still, no people, no writing.'
# id, from, to, what the picture shows (None: starts where the one before ended), what happens there
R = [
 ('intro', 0.00, 6.20, 'a vast silent desert of smooth sand dunes at first light, softly lit golden sand with clear wind ripples, a far range of dark mountains on the horizon, immense calm clear deep blue sky with a soft warm glow at the horizon',
  'The camera glides low and fast over endless dunes toward dark mountains, wind whips veils of sand off the crests, thin clouds race across the calm sky, the light slowly grows.'),
 ('v1', 6.20, 9.80, None,
  'The whole sky cracks open like a breaking dome. A huge jagged gap tears through the heaven from the top down to the horizon and widens fast, glowing cracks shoot out to both sides, behind the broken sky golden clouds and a deep field of stars and a blue galaxy appear, golden light pours down over the dunes, the camera rises toward the opening.'),
 ('v2', 9.80, 12.60, 'the heaven torn wide open: a gigantic ragged opening in a sea of storm clouds, towering cloud walls pushed apart to the left and to the right with glowing edges, through the opening deep space full of brilliant stars and a blue nebula, seen from high in the sky, clouds below, no fabric, no curtains',
  'The two halves of the heaven roll away to the left and to the right, gigantic walls of cloud folding back, thousands of stars appear and stream past the camera as it flies fast through the opening.'),
 ('v3', 12.60, 13.98, 'high aerial view of a gigantic rugged mountain range in an endless desert, cold early light, long shadows',
  'The mountains sink and crumble into dust, the ground is stretched out flat and smooth in every direction, a wave of dust runs to the horizon, the camera dives down toward the plain.'),
 ('v4', 13.98, 16.45, 'a flat cracked desert plain bursting open, many deep rectangular open pits in long rows, fountains of earth and stones and dust thrown high up out of them, low camera near the ground, dramatic side light',
  'The earth heaves and throws out what is inside it, fountains of soil, stones and dust explode upward out of the rows of open pits one after another, the ground shakes, debris flies past the camera.'),
 ('v5', 16.45, 19.61, 'an empty endless flat plain of untouched sand, long perfectly parallel ripples in the sand running straight away toward a bright clearing horizon, thin veils of the last dust falling to the ground, silver morning light after a storm, untouched surface without any tracks',
  'All the dust falls and lies down, a great wave runs through the whole plain and every ripple of sand bows flat in the same direction, the air clears, the camera flies low over the empty earth.'),
 ('v6a', 19.61, 23.70, 'one single line of fresh footprints in the sand leading up a steep long dune toward a bright low sun on the horizon, hard wind, long shadows, seen from close to the ground',
  'The camera follows a lonely line of footprints up a steep dune against hard wind, sand streams across them, the footprints go on and on toward the low sun, the camera climbs faster and reaches the crest.'),
 ('v6b', 23.70, 27.89, 'an ancient narrow footpath of pale sand that forks in two on the crest of a sand dune: the right fork winds down into a lush green valley with palm trees and a river in golden sunlight, the left fork winds down into a black burnt valley with thick smoke and red glow, untouched nature, bare sand and stones, no asphalt, no road markings',
  'The camera reaches the place where the road divides, on the left black smoke and red glow roll over burnt ground, on the right golden light moves over green trees and water, the camera turns right and flies down into the green valley.'),
 ('v7', 27.89, 31.60, 'a sunlit green garden, on the right side of the picture a large old open book with blank glowing pages rests on a white stone pedestal, golden light pours out of it, soft leaves and flowers around, morning sun beams',
  'On the right a large open book shines with golden light, its pages turn in the breeze one after another, leaves and golden dust fly past, sunbeams move through the trees, the camera flies toward the open pages.'),
 ('v8', 31.60, 35.63, 'extreme close view across the open pages of an old book, a few dark ink stains on the paper dissolving into fine dust that lifts off and blows away, the paper beneath clean and glowing with warm light, no letters',
  'Dark ink stains on the pages loosen, turn into fine dust and blow away on the wind, page after page turns lightly and lies clean and shining, the camera glides over the paper toward the light.'),
 ('v9', 35.63, 39.37, 'a tall ornate golden garden gate with arabesque geometric pattern standing open, behind it a path of white marble between roses, palm trees and fruit trees with small water channels, leading to a radiant white marble Andalusian garden palace with rows of pointed arches and warm light inside, radiant morning light',
  'The tall golden gate swings wide open, the camera flies through it and along the path toward the shining house, rose petals whirl in the air, fountains spray, trees sway, warm light streams out of the windows.'),
 ('v10', 39.37, 44.18, 'a dark narrow stone passage filled with cold fog, on the left side of the picture a black scorched closed book lies on a broken stone, thick black smoke pouring out from between its pages, faint cold light from behind',
  'In a dark cold stone passage a black scorched book on the left pours out thick black smoke, burnt scraps of paper swirl up around it, the fog rolls in and closes around, the camera is pulled past the book deeper into the dark.'),
 ('v11', 44.18, 47.14, 'a mighty old palace tower of mud brick collapsing in a black storm, whole walls breaking apart and falling, clouds of dust, dark sky',
  'A mighty tower breaks apart and falls, whole walls crash down into huge clouds of dust, the storm tears roofs and beams away, stones fly, the camera flies through the falling ruin.'),
 ('v12', 47.14, 49.17, 'a boundless ocean of fire seen from the air, dense rolling waves of orange and red flame like a stormy sea covering everything from the bottom edge to a far horizon, dark smoke low above it, sparks drifting, black red sky',
  'Huge waves of fire roll and surge toward the camera like a stormy sea, dense flames whip and break, storms of sparks fly past, black smoke rolls, the camera flies low and fast over the burning waves.'),
 ('v13', 49.17, 53.19, 'a lavish empty banquet hall at night, a long table with golden dishes, fruit and dozens of burning candles, silk curtains, through the wide row of tall open arches behind it a low dark thunderstorm front with grey rain sweeps in over the hills',
  'A hard wind bursts into the rich banquet hall from the storm outside, the silk curtains whip, the candles blow out one after another, golden cups tip over and roll, darkness creeps over the table as the camera flies along it.'),
 ('v14', 53.19, 55.80, 'one single dead bare tree in an endless grey cracked dry desert under a heavy dark sky, roots exposed, dust blowing',
  'A dead bare tree stands in grey cracked earth, a hard wind breaks off its last dry twigs and carries them away, dust and sand stream over the roots, the camera flies toward the tree.'),
 ('v15', 55.80, 60.69, None,
  'Rain falls and the dead comes back to life: green shoots break out of the cracked ground and spread, buds burst and leaves unfold all over the tree, sun rays break through the clouds, water glitters, fast growth like a time lapse.'),
 ('v16', 60.69, 62.99, 'deep red afterglow after sunset over a desert oasis, the whole sky crimson fading to violet, dark silhouettes of palm trees, still water reflecting the red sky, the sun is gone',
  'The red afterglow burns across the whole sky and slowly deepens into violet, streaks of cloud drift fast, palm leaves sway, the red light ripples in the water, the camera flies low over it.'),
 ('v17', 62.99, 65.16, None,
  'Night falls fast over the oasis like a time lapse, the sky turns deep blue, stars come out by the thousand, flocks of birds stream home and settle in the palms, the water turns dark and still, a thin crescent moon rises.'),
 ('v18', 65.16, 67.40, None,
  'The thin crescent moon grows and fills with light until it is a perfectly round gigantic full moon, its silver light floods over the water and the palms, thin clouds glide across it, the camera rises toward it.'),
 ('v19', 67.40, 70.83, 'one single tree in full white and pink blossom on a green hill in bright spring light, petals in the air, wide sky',
  'One tree goes through all its stages like a time lapse: the blossom falls, the leaves grow thick and green, turn golden and blow away, the trunk grows old and crooked, and snow falls on the bare branches.'),
 ('v20', 70.83, 73.32, 'a gigantic old wooden double door standing in a dark stone wall, slightly open, blinding warm golden light streaming out through the gap and across the dark floor, dust in the beam',
  'The gigantic doors swing wide open, a flood of warm golden light bursts through and sweeps over the dark floor, dust whirls in it, the way in stands open, the camera flies in through the door.'),
 ('v21a', 73.32, 76.00, 'the inside of a grand empty old mosque, tall arches, long beams of golden sunlight falling on rows of red prayer carpets, a closed ornate book on a carved wooden stand in the light, a brass lantern hanging above',
  'Beams of golden light move through the grand empty mosque, the brass lanterns swing, dust glitters in the beams, the camera glides past the closed book on its carved stand and low over the carpets.'),
 ('v21b', 76.00, 78.71, 'low view across one empty prayer carpet on the floor of a grand old mosque, a beam of golden light on it, everything around in shadow, columns behind',
  'The beam of light slides over the empty prayer carpet that nobody uses and then leaves it, shadow creeps fast over the floor and the columns, dust sinks through the last light, the camera glides low over the carpet.'),
 ('v22', 78.71, 81.71, 'a thick dark stone wall with tall heavy iron window shutters standing half open, brilliant sunlight outside, hard beams of light cut through the dark dusty room',
  'Heavy iron shutters slam shut one after another against the brilliant light outside, each bang cuts off a beam, bolts slide in, dust falls from the wall, the room becomes darker and darker.'),
 ('v23', 81.71, 84.72, 'an old iron bound wooden chest with a big lock standing alone in a pitch dark room, black smoke seeping out through its cracks, one sharp beam of light from above falling on it and shining into the cracks',
  'In the dark a locked iron bound chest shakes, black smoke seeps out through every crack, a sharp beam of light from above finds it and shines right through the cracks into the inside, the camera flies toward the lock.'),
 ('v24', 84.72, 88.13, 'a river of glowing lava winding through a black volcanic valley under a dark red sky, erupting volcano far away, ash and sparks in the air',
  'A river of lava pours fast through a black valley, waves of fire surge and spill over, the volcano erupts, ash and sparks storm past, the camera flies low along the burning river.'),
 ('v25a', 88.13, 92.00, 'a breathtaking green paradise valley with a crystal clear river, many waterfalls, flowers on both banks, golden morning light and light mist, white birds flying',
  'A crystal clear river rushes through a green paradise valley, waterfalls pour down on both sides, flowers sway, white birds fly alongside, mist glows in the golden light, the camera flies low over the water.'),
 ('v25b', 92.00, 95.80, 'a clear shining river flowing between two endless rows of green trees heavy with ripe red and golden fruit, soft grass, flowers, radiant golden light at the end',
  'The camera flies along the shining river between endless rows of trees heavy with ripe fruit, branches sway, light glitters on the ripples, petals and birds drift by, it goes on and on without end.'),
 ('outro', 95.80, 104.04, 'one great green tree beside a perfectly calm lake at golden dawn, wide soft empty sky, gentle mountains far away, reflection in the water, peace',
  'Golden dawn over a calm lake, the great tree sways softly, light ripples spread on the water, birds lift from the branches, thin clouds glide over the wide sky, the camera drifts slowly forward.'),
]
# what an action works towards: (the picture it is made from, how it is changed)
MAAL = {
 'v1': ('intro', 'The dawn sky above this desert has cracked open like a broken dome: one gigantic wide jagged gap runs through the middle of the sky from the top edge down to the horizon, soft dazzling white light and glowing clouds shine out of the gap, the two halves of the dark blue sky are pushed apart to the left and right, broad light falls on the dunes. It is not lightning, it is a wide open gap in the sky.'),
 'v3': ('v3', 'All the mountains are gone. The whole land is now one endless perfectly flat smooth plain, stretched out to the horizon, thin dust hanging in the air.'),
 'v13': ('v13', 'All the candles are blown out and smoking, the hall lies in cold blue darkness, golden cups have tipped over, the silk curtains are torn by the wind, the black storm fills the arches.'),
 'v15': ('v14', 'After rain the same tree is now completely covered in fresh bright green leaves, the cracked ground is covered with fresh green grass and small flowers, puddles of water glitter, golden sun rays break through the clouds.'),
 'v17': ('v16', 'It is now deep blue night. Thousands of stars fill the sky, a thin crescent moon stands in the middle of the sky, birds sit in the palm trees, a few camels lie resting beside the dark water.'),
 'v18': ('v17', 'The thin crescent is now one gigantic perfectly round brilliant full moon in the middle of the starry sky, silver light on the water, the palms and the resting camels.'),
 'v19': ('v19', 'Remove all blossom, all flowers and all leaves from the tree: only the bare dark naked branches of an old winter tree remain, a thin line of snow lies on the branches, deep snow covers the hill, snow is falling from a pale grey sky.'),
 'v22': ('v22', 'Both windows are now shut with solid black riveted iron plates that cover them completely, no daylight comes in, only hair thin glowing lines around the edges of the iron plates, the stone room lies in deep darkness.'),
}
# where the camera flies through into the next place: point on the screen, colour of the light at the edge (blue, green, red), None: it simply goes on
W, D = (190, 225, 255), (0, 0, 0)
PORT = {
 'v1': dict(x=.5, y=.32, farve=(255, 245, 235), glød=90), 'v2': dict(x=.5, y=.5, farve=(255, 220, 190), glød=30), 'v3': dict(x=.5, y=.55, farve=(130, 160, 190), glød=20), 'v4': dict(x=.5, y=.45, farve=(130, 170, 210), glød=30), 'v5': dict(x=.5, y=.38, farve=W, glød=60),
 'v6a': dict(x=.5, y=.35, farve=W, glød=80), 'v6b': dict(x=.7, y=.45, farve=(130, 230, 220), glød=40), 'v7': dict(x=.68, y=.45, farve=W, glød=90), 'v8': dict(x=.5, y=.35, farve=W, glød=90), 'v9': dict(x=.5, y=.4, fra='venstre', s=.3, ind=.3, ud=.3, farve=D, glød=0),
 'v10': dict(x=.5, y=.42, farve=D, glød=0), 'v11': dict(x=.5, y=.55, farve=(60, 140, 255), glød=90), 'v12': dict(x=.5, y=.45, farve=(90, 170, 255), glød=70), 'v13': dict(x=.5, y=.33, farve=D, glød=0), 'v15': dict(x=.5, y=.40, farve=(120, 220, 255), glød=50),
 'v18': dict(x=.5, y=.30, farve=(255, 245, 235), glød=80), 'v19': dict(x=.5, y=.45, farve=(255, 250, 245), glød=40), 'v20': dict(x=.5, y=.42, farve=W, glød=90), 'v21a': dict(x=.5, y=.55, farve=W, glød=50), 'v21b': dict(x=.5, y=.40, farve=D, glød=0), 'v22': dict(x=.5, y=.42, farve=D, glød=0),
 'v23': dict(x=.5, y=.45, farve=(60, 130, 255), glød=90), 'v24': dict(x=.5, y=.33, farve=W, glød=110), 'v25a': dict(x=.5, y=.38, farve=W, glød=60), 'v25b': dict(x=.5, y=.36, farve=W, glød=80),
}
SLOW = {'intro': .5, 'outro': .5, 'v3': 1, 'v12': 1} # how much of real speed: calm stretches need fewer made frames
def pictures(): return {r[0]: r[3][0].upper() + r[3][1:] + '. ' + LOOK for r in R if r[3]}
def changes(): return {'m_' + k: v[1] + KEEP for k, v in MAAL.items()}
def moves(): return {r[0]: r[4] + ' ' + MOVE for r in R}
def joint(x): return round(x*6)/6
def frames(k, lap=1/4): i, a, b = R[k][0], joint(R[k][1]), joint(R[k][2]); L = b-a + (lap if k and R[k-1][0] in PORT else 0) + (lap if i in PORT else 0); return int(round(L*24*SLOW.get(i, .85)/4))*4+1
TRO = ('v13', 'v14', 'v17', 'v18', 'v24') # these stay closer to our own flight: otherwise the smoke turns to shapes and the tree grows a branch
def plan(kdir, gdir, seeds={}):
    P = []
    for k, r in enumerate(R): P.append({'id': r[0], 'n': frames(k), 'seed': seeds.get(r[0], 1), 'steps': 4 if r[0] in TRO else 3, 'fra': 2 if r[0] in TRO else 1, 'guide': f'{gdir}/{r[0]}', **({'p': {'v3': 'v5', 'v17': 'v16'}[r[0]]} if r[0] in ('v3', 'v17') else {}), **({'img': f'{kdir}/{r[0]}.png'} if r[3] else {'efter': R[k-1][0]})})
    return P
if __name__ == '__main__': P = plan('k', 'g'); print(*[(p['id'], p['n'], 'efter' if 'efter' in p else 'img', 'maal' if 'maal' in p else '') for p in P], sep='\n'); print(sum((p['n']-1)//4+1 for p in P))
