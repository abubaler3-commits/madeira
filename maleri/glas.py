# The Danish film: the same recitation told in a world of glass. Everything is clear, cold glass in deep teal darkness, and one warm copper light runs through all of it; the camera follows that light from thing to thing.
# Nobody is in it. Only the two hands that the surah itself speaks of (the right hand, and behind the back) are seen, as glass, without a body.
import json, sys, rejse as RJ
LOOK = 'High-end cinematic 3D scientific visualization, macro lens, seen close from a slightly low three-quarter angle, large in the frame, strong sense of depth. Everything is smoky blue grey translucent glass like a living x-ray, soft diffused light, delicate soft rim light, fine inner structures visible through the surface; inside it thin filaments of warm peach copper light and tiny drifting ember sparks. Background deep desaturated teal to blue black with a soft gradient and faint out of focus shapes of the same glass far behind. Shallow depth of field, volumetric haze, photographic realism, elegant, restrained. Vertical picture, the subject in the upper two thirds, the lower third dark, soft and quiet. No people, no faces, no writing, no letters.'
MOVE = 'One unbroken slow cinematic camera flight. Translucent glass in deep teal darkness, glowing copper light travels through the glass like a living current, tiny ember sparks drift past the camera. Elegant fluid motion, high-end 3D visualization. Nobody is in the scene.'
P = { # id: (what the picture shows, what happens there)
 'intro': ('one perfect intact transparent glass dome of the heavens standing over a thin disc of dark still water, hundreds of tiny stars and faint thin copper orbit lines inside the dome, one small warm ember glowing in its centre',
   'A small ember lights up in the dark, copper light spreads up through a transparent dome of the heavens, star after star lights inside it, thin orbit lines turn slowly.'),
 'v1': ('looking up at the immense curved glass vault of the night heavens above a dark flat horizon, filled with thousands of tiny stars, one huge jagged crack of molten copper light tears it open from the top down to the horizon, thick broken glass edges, curved pieces of the vault drifting apart to the left and to the right',
   'The glass heaven cracks: a glowing fissure tears from the top down to the horizon and opens wide, curved pieces of glass drift apart to both sides, warm light pours through.'),
 'v2': ('two enormous curved translucent glass shells of the heaven standing opened to the left and to the right, many thin layers in the glass, concentric rings of copper light spreading through the layers like waves of sound, deep space with stars between the shells',
   'Rings of copper light spread through the layers of glass like waves of sound, and the two enormous shells obey and glide slowly open to the left and to the right, stars stream between them.'),
 'v3': ('a translucent glass mountain range seen as a geological cross section, the peaks sinking down and melting into one endless flat smooth sheet of glass, glowing copper strata lines inside stretched long and straight toward the horizon',
   'The glass mountains sink and flatten, the whole land is stretched out wide and smooth, the glowing lines inside it are pulled long and straight to the horizon.'),
 'v4': ('a cross section through dark translucent glass earth with rows of empty hollow rounded chambers in the ground, every chamber open at the top, streams of glowing copper sparks and fine dust rising out of every opening into the dark sky above',
   'The glass earth heaves, one hollow chamber after another opens and throws its glowing sparks high up into the dark, until the chambers are left empty.'),
 'v5': ('an endless field of thin translucent glass blades of grass, every blade bowed low in the same direction, one fine copper thread of light in each blade, seen from low above the ground, the field runs to a dark horizon',
   'A wave of copper light runs through the field and every blade of glass grass bows down low in the same direction, row after row to the horizon.'),
 'v6a': ('a very long steep narrow staircase of translucent glass steps climbing upward through darkness, one small bright copper ember half way up, a trail of glowing light on all the steps behind it, faint warm light far above',
   'A small glowing ember climbs step after step up the endless steep glass staircase, leaving light on every step behind it, the camera climbs with it toward the warm light above.'),
 'v6b': ('one thick translucent glass vessel with a glowing copper current inside that divides into two branches, the right branch opens into delicate glowing glass flowers and leaves, the left branch turns into cracked black coal with grey smoke',
   'The glowing current reaches the place where the way divides: to the right glass flowers open and shine, to the left the branch blackens and smokes, the camera turns to the right.'),
 'v7': ('one open translucent glass hand, palm up, seen close, fine glowing copper veins in it, holding a small open book of glass whose blank pages shine with warm copper light, sparks rising from the pages, only the hand and the wrist',
   'Copper light runs through the veins of a glass hand up into the open glass book it holds, the blank pages turn lightly and shine brighter, sparks rise from them.'),
 'v8': ('a translucent glass abacus, rows of round clear glass beads on thin glowing copper rods, small sparks inside the beads, some beads sliding, seen slightly from the side in dark space',
   'Clear glass beads glide lightly and without effort along the glowing rods of a glass abacus, one row after another comes to rest and shines.'),
 'v9': ('a translucent glass garden house with rows of pointed arches, warm copper light glowing out of every window and out of its wide open door, glass palm trees and glass roses around it, a small glowing stream leading to the door',
   'The camera flies along a small glowing stream toward a glass house, light goes on in window after window, the wide door stands open, glass palms sway and petals drift in the warm light.'),
 'v10': ('one cold dark translucent glass hand seen from behind, reaching backwards into darkness, holding a closed black burnt book out of which thick black smoke pours, almost all light gone out, last faint copper points dying in the veins, only the hand and the wrist',
   'The light in the veins of the cold glass hand goes out point by point, thick black smoke pours from the black closed book it holds behind it, the darkness closes in.'),
 'v11': ('a tall slender translucent glass tower breaking apart and collapsing in darkness, hundreds of sharp glass shards flying, its copper light spilling out and going out, dark smoke',
   'A tall glass tower cracks and collapses, hundreds of shards fly past the camera, its light spills out and goes out, dark smoke rolls.'),
 'v12': ('a deep pit seen from its rim, black jagged glass walls, far down in it a roaring whirl of molten orange glass and fire, sparks and heat rising, darkness around the rim',
   'Molten orange glass whirls and surges in the deep black pit, waves of fire beat against the walls, storms of sparks rise, the camera sinks toward the rim.'),
 'v13': ('one large thin transparent bubble of glass floating over a black abyss, inside it a tiny rich banquet table with golden dishes, fruit and a lit chandelier, a fine crack beginning at the edge of the bubble, darkness all around',
   'Inside a thin floating glass bubble a small rich feast glitters with light, the bubble sways over the black abyss, a fine crack runs over it and the lights flicker.'),
 'v14': ('one single small dry dead seed lying deep down in cold dark translucent glass soil, closed and wrinkled, thin dead roots around it, no warm light at all, cold grey blue, cross section',
   'A dry dead seed lies still in cold dark glass earth, dust sinks slowly through the soil, everything is quiet and without light, the camera glides closer to it.'),
 'v15': ('a seed in dark translucent glass soil bursting open with bright copper light, glowing roots running down through the ground, one fresh translucent sprout with two leaves rising above the surface, cross section',
   'The dead seed bursts open with copper light, glowing roots shoot down through the glass earth, a sprout breaks the surface, rises and unfolds its leaves.'),
 'v16': ('an immense deep red afterglow after sunset, layers of thin translucent clouds like veils of glass glowing crimson and copper over the horizon of a dark calm glass sea, the sun is gone, dark teal sky above',
   'The deep red afterglow burns behind thin veils of glass clouds, the red light moves over the dark glass sea and slowly sinks, the camera flies low over the water.'),
 'v17': ('hundreds of small translucent glass birds flying home at night in one great curved stream under a deep teal sky with thousands of stars, a tiny copper light in every bird, dark rocks below',
   'Night falls, stars come out by the thousand, hundreds of glass birds with a small light in each gather from every side into one great stream and glide home.'),
 'v18': ('one gigantic perfectly round full moon of translucent glass, fine craters on its surface, thin veins of copper light deep inside it, soft silver glow, thin mist, above a dark still sea',
   'The glass moon fills with light from the edge until it is perfectly round and full, silver light floods out over the dark sea, thin mist glides past it.'),
 'v19': ('macro of a translucent glass butterfly that has just come out of its cracked empty glass chrysalis, both hanging from a thin glass twig, its large wings half unfolded, copper veins of light running out through the wings, a small glass caterpillar on the twig out of focus',
   'On a thin glass twig the chrysalis opens, a glass butterfly climbs out and slowly unfolds its wings, copper light runs out through the veins of the wings.'),
 'v20': ('a large closed translucent glass padlock with its fine inner mechanism visible, a glowing copper key floating right in front of the keyhole, untouched, darkness around',
   'A glowing copper key hangs right in front of the closed glass lock and turns slowly in the air, light plays through the mechanism inside, but nothing opens it.'),
 'v21a': ('a closed thick ornate book with a geometric star pattern on its cover, lying on a carved translucent glass book stand, wide circles of copper light spreading out from it through the dark like waves of sound, golden dust',
   'Wide circles of copper light spread from the closed book on its glass stand, wave after wave through the dark like sound, golden dust trembles in the air.'),
 'v21b': ('one single empty translucent prayer rug woven of fine glass threads lying on the dark glass floor of a vast empty hall, rows of dark glass pointed arches fading away behind it, one cold beam of light on it, nobody there',
   'Waves of light pass over an empty prayer rug of glass threads on the floor of a vast dark hall, nobody comes, the light slowly leaves it, the camera glides low over the floor.'),
 'v22': ('a bright stream of copper light breaking against a wall of black jagged obsidian spikes, the light splashing back in sparks, the black stone cold and dark',
   'A stream of copper light beats against a wall of black jagged stone again and again, it splashes back in sparks, the stone stays dark and new spikes push out.'),
 'v23': ('a translucent anatomical glass heart with fine vessels, deep inside it a hidden knot of black smoke, one thin sharp beam of copper light shining right through the glass and into the black knot',
   'A glass heart beats in the dark, a knot of black smoke writhes hidden inside it, a thin sharp beam of light passes right through the glass and shines into it.'),
 'v24': ('heavy black storm clouds over a cracked black ground, molten orange cracks glowing through the ground to the horizon, red hot sparks falling like rain',
   'Black clouds roll, the dark ground cracks open and molten orange light surges in the cracks, red hot sparks rain down, the camera flies low over it.'),
 'v25a': ('one magnificent translucent glass date palm seen from below, long feathery arching fronds, long heavy hanging clusters of many small glowing copper dates, light streaming up through the trunk from glowing roots, small glass flowers around it, soft warm haze',
   'Light streams up from the roots through the trunk of a tall glass date palm, the leaves unfold, cluster after cluster of dates begins to glow, petals drift in the warm haze.'),
 'v25b': ('an endless clear river with copper and silver light in it, flowing between two rows of translucent glass fruit trees and flowers all the way to a far bright horizon',
   'The camera flies along an endless river of light between two rows of glass fruit trees, the water glitters, petals drift by, it goes on and on without end.'),
 'outro': ('an immense calm spiral galaxy with a warm copper core hanging over a perfectly still dark lake, its reflection in the water, thin mist, countless fine stars, peace',
   'An immense galaxy turns slowly over a perfectly still dark lake, its light trembles softly in the water, thin mist drifts, sparks rise and go out one by one.'),
}
R = [(r[0], r[1], r[2], *P[r[0]]) for r in RJ.R]
LAP = 1/3 # seconds on each side of a joint: the camera dives into the light of one thing and draws back out of the next
GLOW = {} # where the light of each picture is strongest at the end of its stretch (x, y in tenths of the screen): there the camera dives in
PORT = {r[0]: dict(x=.5, y=.36, fra='glas') for r in R[:-1]}
SLOW = {'intro': .6, 'outro': .5, 'v6a': .8, 'v25a': .75, 'v25b': .8}
def joint(x): return round(x*6)/6
def frames(k): i, a, b = R[k][0], joint(R[k][1]), joint(R[k][2]); L = b-a+(LAP if k else 0)+(LAP if i in PORT else 0); return int(round(L*24*SLOW.get(i, .85)/4))*4+1
EMBER, DUST = (104, 166, 255), (214, 206, 190)
AIR = {i: [('spark', dict(col=EMBER, n=46, s=.62, v=.10, w=(.03, -.05), a=.75, vp=(.5, .4))), ('dot', dict(col=DUST, n=60, s=.6, v=.07, w=(.02, -.01), a=.30, vp=(.5, .4)))] for i in P}
for i in ('v10', 'v14'): AIR[i] = AIR[i][1:] # no warm light where there is none
def pictures(): return {i: p[0][0].upper()+p[0][1:]+'. '+LOOK for i, p in P.items()}
def moves(): return {'g_'+i: p[1]+' '+MOVE for i, p in P.items()}
if __name__ == '__main__': json.dump({'billeder': pictures, 'bevaegelser': moves}[sys.argv[1]](), open(sys.argv[2], 'w'), indent=1)
