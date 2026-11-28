"""Draw and synthesize the Paper Launch edition. Requires Python and Pillow."""
import json
import math
import random
import struct
import wave
from pathlib import Path

from PIL import Image, ImageDraw


EXTENSION = Path(__file__).resolve().parents[1] / 'extension'
MEDIA = EXTENSION / 'media'
SAMPLE_RATE = 24000
INK = '#37284b'
CREAM = '#fff6df'
PINK = '#df5b6f'
PINE = '#24776f'
GOLD = '#edb447'
WASH = '#f7ead0'
SPRITES = {}
AUDIO = {}


def canvas(width=96, height=96):
    image = Image.new('RGBA', (width, height))
    return image, ImageDraw.Draw(image)


def poly(draw, points, color, edge=None, width=2):
    draw.polygon(points, fill=color)
    if edge:
        draw.line([*points, points[0]], fill=edge, width=width, joint='curve')


def disk(draw, x, y, radius, color):
    draw.ellipse((x-radius, y-radius, x+radius, y+radius), fill=color)


def ray_polygon(x, y, radii, start=-math.pi/2):
    return [(x+r*math.cos(start+i*math.tau/len(radii)),
             y+r*math.sin(start+i*math.tau/len(radii))) for i, r in enumerate(radii)]


def save(key, name, image, size=None):
    if size and size != image.size:
        image = image.resize(size, Image.Resampling.LANCZOS)
    file = name + '.png'
    image.save(MEDIA / file, optimize=True)
    SPRITES[key] = {
        'file': file,
        'width': image.width,
        'height': image.height,
        'origin': [image.width / 2, image.height / 2],
    }


def projectile(kind, movement='still'):
    image, draw = canvas()
    if kind == 'letter':
        poly(draw, [(7,35),(65,17),(85,37),(87,66),(30,82),(10,62)], '#f88588', INK, 4)
        poly(draw, [(10,36),(30,82),(45,53)], '#a23965')
        poly(draw, [(30,82),(87,66),(58,54)], '#f46f87')
        poly(draw, [(8,35),(65,17),(84,38),(58,61)], '#ffb3a5')
        draw.line([(18,35),(58,61),(79,40)], fill='#752c5c', width=3)
        draw.rounded_rectangle((51,53,64,66), radius=2, fill=CREAM)
        draw.line((56,59,60,57), fill=INK, width=2)
    elif kind == 'pinwheel':
        poly(draw, [(50,5),(87,29),(89,56),(50,90),(14,65),(9,32)], '#52c1ac', INK, 4)
        poly(draw, [(50,5),(48,47),(9,32)], '#ace8c9')
        poly(draw, [(87,29),(48,47),(89,56)], '#b9eed7')
        poly(draw, [(50,90),(48,47),(14,65)], PINE)
        poly(draw, [(48,47),(89,56),(50,90)], '#24998c')
        disk(draw, 48, 47, 8, INK)
        disk(draw, 48, 47, 3, CREAM)
    elif kind == 'dart':
        poly(draw, [(7,60),(24,14),(56,32),(90,35),(51,72),(18,83)], GOLD, INK, 4)
        poly(draw, [(24,14),(90,35),(31,52)], '#ffdc81')
        poly(draw, [(7,60),(32,52),(18,83)], '#bf5f5a')
        poly(draw, [(18,83),(32,52),(90,35),(51,72)], '#d48242')
        draw.line((24,24,31,51,76,40), fill=CREAM, width=3)
    else:
        poly(draw, [(13,24),(52,11),(83,34),(84,73),(53,88),(18,71)], '#4d4269', INK, 5)
        poly(draw, [(14,24),(52,11),(83,34),(47,50)], '#a18ec1')
        poly(draw, [(47,50),(83,34),(84,73),(53,88)], '#6c4788')
        poly(draw, [(14,26),(47,51),(52,88),(18,71)], '#554267')
        poly(draw, [(48,24),(64,31),(57,39),(42,32)], CREAM)
        draw.line((57,55,60,72,73,66), fill='#ea8d9e', width=4)
    if movement == 'impact':
        for i, point in enumerate([(11,16),(80,12),(89,78)]):
            a, b = point
            poly(draw, [(a,b),(a+5,b+8),(a-8,b+6)], CREAM if i%2 else PINK)
    if movement == 'dash':
        draw.line((4,30,27,26), fill='#f8d671', width=4)
        draw.line((2,67,14,63), fill='#ed9a60', width=4)
    if movement == 'fly':
        draw.line((12,17,22,13), fill='#fff7e1', width=3)
    return image


def stamp(style, damage):
    image, draw = canvas()
    if style == 'chief':
        poly(draw, [(13,50),(18,32),(31,30),(37,11),(63,11),(73,30),
                    (85,32),(92,50),(82,84),(67,89),(29,89),(15,80)], '#57406f', INK, 4)
        draw.rounded_rectangle((30,22,69,35), radius=5, fill='#f9ce75')
        draw.line((38,28,61,28), fill=INK, width=2)
    else:
        poly(draw, [(8,28),(23,17),(64,12),(88,29),(86,76),(72,87),(24,91),(11,76)], '#846694', INK, 4)
    poly(draw, [(12,72),(24,82),(70,80),(84,69),(82,83),(69,90),(25,93),(13,83)], '#675679', INK, 2)
    poly(draw, [(22,49),(36,40),(66,40),(76,49),(68,66),(33,66),(23,58)], '#f4dec0', INK, 3)
    if damage < 3:
        disk(draw, 49 + damage*2, 53, 6-damage, INK)
        disk(draw, 51+damage*2, 51, 2, '#f2dba5')
    else:
        draw.line((44,53,54,57,61,50), fill=INK, width=4)
    if style == 'sealed':
        poly(draw, [(10,29),(18,13),(75,8),(88,23),(77,37),(16,41)], '#9fdbd5', INK, 4)
        draw.line((24,19,69,15), fill=CREAM, width=4)
    else:
        draw.ellipse((44,13,54,24), outline=CREAM, width=2)
    if damage >= 2:
        draw.line((13,38,25,45,20,56,31,68), fill='#eaa2a8', width=2)
    if damage >= 3:
        draw.line((74,65,63,75,66,83), fill='#eaa2a8', width=2)
    return image


def block(style, damage, length):
    width = 134 if length == 4 else 194
    image, draw = canvas(width, 36)
    base, tint, shade = {
        'paper': ('#dc9e79','#f4c99b','#a1626b'),
        'board': ('#967eaf','#c6a5d0','#674c83'),
        'acetate': ('#8ed0c1','#c6f3d8','#438e8e'),
    }[style]
    poly(draw, [(2,5),(width-11,3),(width-3,10),(width-4,29),(width-15,33),(3,32)], base, INK, 3)
    draw.line((7,9,width-15,7), fill=tint, width=2)
    draw.line((6,27,width-10,28), fill=shade, width=4)
    rng = random.Random(5 + length)
    for x in range(13,width-13,13):
        end = min(width-8,x+rng.randrange(8,18))
        y = rng.randrange(12,24)
        draw.line((x,y,end,y-3), fill=tint, width=2)
    for i in range(damage-1):
        x = width*(i+1)/5
        draw.line([(x,8),(x-5,15),(x+7,19),(x+2,27)], fill=shade, width=2)
    return image


def ui_tile(glyph, background='#f8d6bd'):
    image, draw = canvas()
    poly(draw, [(13,19),(75,15),(89,27),(85,80),(16,83)], '#b284a1', INK, 3)
    poly(draw, [(8,14),(76,12),(86,23),(82,73),(72,82),(12,78)], background, INK, 3)
    draw.line((16,20,71,18), fill=CREAM, width=3)
    if glyph == 'menu':
        for y in [37,46,55]:
            disk(draw, 32, y, 2, INK)
            draw.line((40,y,62,y), fill=INK, width=4)
    elif glyph == 'next':
        poly(draw, [(28,42),(54,42),(54,34),(67,46),(54,59),(54,51),(28,51)], INK)
    elif glyph == 'restart':
        draw.arc((30,29,64,63), 30, 304, fill=INK, width=5)
        poly(draw, [(59,30),(66,34),(64,43),(54,36)], INK)
    elif glyph == 'resume':
        poly(draw, [(36,30),(64,46),(36,62)], INK)
    elif glyph == 'pause':
        draw.rectangle((34,33,41,62), fill=INK)
        draw.rectangle((53,33,60,62), fill=INK)
    elif glyph == 'exit':
        draw.line((34,37,60,60), fill=INK, width=5)
        draw.line((60,37,34,60), fill=INK, width=5)
    elif glyph == 'help':
        draw.arc((36,28,58,47), 185, 476, fill=INK, width=4)
        draw.line((46,47,46,52), fill=INK, width=4)
        disk(draw, 46, 60, 3, INK)
    elif glyph == 'sound':
        poly(draw, [(26,41),(35,41),(46,29),(46,67),(35,55),(26,55)], INK)
        draw.arc((37,34,69,62), -52, 52, fill=INK, width=4)
    elif glyph == 'mute':
        image, draw = canvas()
        draw.line((29,65,67,29), fill='#f8dbc7', width=11)
        draw.line((29,65,67,29), fill='#a8386b', width=5)
    return image


def badge(mode):
    image, draw = canvas()
    if mode == 'mark':
        poly(draw, [(8,17),(78,12),(89,20),(91,79),(78,89),(15,85),(6,73)], '#e38f99', INK, 4)
        poly(draw, [(8,11),(77,7),(88,17),(86,73),(77,83),(15,79),(5,67)], '#61446e', INK, 4)
        poly(draw, [(23,48),(74,22),(55,58),(42,51),(36,66),(32,51)], '#fff4dc')
        poly(draw, [(32,51),(74,22),(42,51),(36,66)], '#f4a5a0')
        draw.line((17,57,24,57), fill='#b9dfc6', width=3)
        disk(draw, 14, 57, 2, '#b9dfc6')
    elif mode == 'dim':
        poly(draw, ray_polygon(48,48,[34,15]*4), '#a997b6', '#655473', 4)
        poly(draw, ray_polygon(48,48,[15,6]*4), '#e0cfdc')
    else:
        poly(draw, ray_polygon(48,48,[35,14]*4), GOLD, '#9b5472', 4)
        poly(draw, ray_polygon(48,48,[20,7]*4), '#ffe4ab')
        disk(draw, 48, 48, 3, CREAM)
    return image


def scenes():
    image, draw = canvas(720,480)
    draw.rectangle((0,0,720,480), fill=WASH)
    for y in range(0,480,24):
        draw.line((0,y,720,y), fill='#e9d9be')
    for x in range(0,720,24):
        draw.line((x,0,x,480), fill='#e9d9be')
    rng = random.Random(12)
    for _ in range(6800):
        x, y = rng.randrange(720), rng.randrange(480)
        draw.point((x,y), fill=rng.choice(['#faf0d9','#f3e4c7','#efe1c8','#fff5e2']))
    for x,y,w,h in [(158,58,74,33),(421,98,121,41),(624,40,69,25),(308,217,82,45)]:
        poly(draw, [(x,y),(x+w,y-11),(x+w+9,y+h),(x+7,y+h+9)], '#efddc8')
        draw.line((x+13,y+6,x+w-6,y-3), fill='#f9efda', width=3)
    save('BACKGROUND_1_LAYER_1','paper-grid',image)

    image, draw = canvas(640,120)
    for x,y,width,color in [(8,21,100,'#ad718c'),(100,44,119,'#9474a5'),
                           (220,7,80,'#81aea0'),(292,36,100,'#c47888'),
                           (381,49,145,'#9b7d9e'),(528,22,111,'#d39c87')]:
        poly(draw, [(x-20,120),(x,y),(x+width-17,y+11),(x+width,120)], color)
        for i in range(3):
            draw.line((x+7,y+19+7*i,x+width-23,y+25+7*i), fill='#e6c3ad', width=2)
    save('BACKGROUND_1_LAYER_2','paper-stack',image)

    image, draw = canvas(262,90)
    draw.rounded_rectangle((2,5,258,87), radius=16, fill='#413153', outline='#c093ab', width=5)
    for y in [13,77]:
        draw.line((20,y,244,y), fill='#b886a7', width=1)
    save('UI_SCORE_BOX_GREY','score-tag',image)

    image, draw = canvas(280,130)
    draw.rectangle((0,0,280,130), fill='#60486e')
    for y in range(12,130,14):
        draw.line((0,y,280,y), fill='#886e91',width=2)
        draw.line((0,y+3,280,y+3), fill='#4e3b61')
    save('FOREGROUND_1_LAYER_1','paper-edge',image)

    image, draw = canvas(280,24)
    poly(draw, [(0,5),(40,4),(59,7),(90,3),(132,5),(183,2),(213,6),(262,2),
                (280,5),(280,19),(189,21),(133,20),(58,22),(0,19)], '#dba490')
    for x in range(-4,282,19):
        draw.line((x,17,x+13,7), fill='#ffe3a9', width=2)
    save('FOREGROUND_1_LAYER_2','paper-tape',image)

    image, _ = canvas(230,106)
    image.alpha_composite(projectile('letter').rotate(12, Image.Resampling.BICUBIC),(7,6))
    image.alpha_composite(projectile('pinwheel').resize((68,68),Image.Resampling.LANCZOS),(86,25))
    image.alpha_composite(projectile('dart').resize((72,72),Image.Resampling.LANCZOS),(149,31))
    save('ABOUT_BIRDS_1','paper-team',image)


def launcher():
    back, draw = canvas(31,200)
    poly(draw, [(20,37),(28,49),(21,149),(29,181),(24,193),(6,194),
                (7,171),(11,133),(14,66),(12,49)], '#846687', INK, 3)
    draw.line((22,63,15,146,18,177), fill='#f9c9a2', width=3)
    save('SLING_SHOT_01_BACK','press-post-far',back)
    front, draw = canvas(47,153)
    poly(draw, [(14,38),(25,40),(31,50),(27,64),(32,100),(39,132),
                (46,146),(43,150),(3,149),(3,143),(15,126),(16,80),(10,55)], '#a6748d', INK, 3)
    draw.line((21,58,22,106,29,136), fill='#f5caa6', width=3)
    draw.line((13,44,24,47), fill='#ffedca', width=5)
    draw.line((29,132,40,145), fill='#63466d', width=3)
    save('SLING_SHOT_01_FRONT','press-post-near',front)
    image, draw = canvas()
    poly(draw, [(10,26),(68,15),(87,32),(83,79),(24,88),(11,71)], '#d5838b', INK, 4)
    poly(draw, [(10,26),(68,15),(87,32),(22,45)], '#febf9c', INK, 3)
    poly(draw, ray_polygon(53,59,[17,7]*4), '#5b3f6b')
    draw.line([(38,22),(47,11),(60,10)], fill='#edba60', width=3)
    save('BLOCK_EXTRA_TNT','coral-ink-box',image)


def fragment(colors, index):
    image, draw = canvas(72,72)
    rng = random.Random(index*59)
    points = [(rng.randrange(12,30),rng.randrange(10,31)),(rng.randrange(43,60),rng.randrange(12,26)),
              (rng.randrange(33,58),rng.randrange(45,64)),(rng.randrange(12,24),rng.randrange(34,57))]
    poly(draw, points, colors[0], colors[1], 2)
    poly(draw, [points[0],points[1],points[2]], colors[2])
    return image


def effects():
    for kind, name, colors, count in [
        ('RED_FEATHER','fold-confetti',('#d2557d','#772e57','#ffad9f'),3),
        ('BLUE_FEATHER','pinwheel-confetti',('#418c81','#28685f','#ace5c5'),3),
        ('YELLOW_FEATHER','dart-confetti',('#d6974c','#985248','#ffcf76'),3),
        ('ROCK_PARTICLE','board-chip',('#81658f','#543f72','#bea0cb'),3),
        ('WOOD_PARTICLE','paper-chip',('#c1846b','#935365','#ffd6a7'),3),
        ('LIGHT_PARTICLE','acetate-chip',('#6bb3a4','#387989','#bef0d3'),5),
    ]:
        for index in range(1,count+1):
            save(f'{kind}_{index}',f'{name}-{index}',fragment(colors,index))
    for frame in range(1,7):
        for style, prefix, colors in [
            ('ink-ripple','EXPLOSION_CLOUD',('#f29c93','#c56286','#f5cd85')),
            ('paper-ripple','SMOKE_CLOUD',('#c4a7c4','#8c6aab','#f7dcaf')),
        ]:
            image, draw = canvas()
            radius = 15 + 4 * frame
            disk(draw, 48, 48, radius+7, '#f7e5c4')
            disk(draw, 48, 48, radius+2, colors[1])
            disk(draw, 48, 48, radius-2, colors[0])
            poly(draw, ray_polygon(48,48,[radius-3,radius*.45]*8), colors[2])
            for point in ray_polygon(48,48,[radius+9]*8,start=frame*.15):
                disk(draw, *point, 3 if frame<4 else 2, colors[1])
            save(f'{prefix}_{frame}',f'{style}-{frame}',image)
    for i in range(1,3):
        image, draw = canvas(32,32)
        poly(draw, [(4,16),(16,3),(28,16),(16,29)], CREAM if i==2 else '#fba991', '#95628e', 2)
        save(f'TRAIL_WHITE_{i}',f'trajectory-{i}',image)


def images():
    for key, style, versions in [
        ('RED','letter',[('', 'still'),('_COLLISION', 'impact'),('_FLYING', 'fly')]),
        ('BLUE','pinwheel',[('', 'still'),('_COLLISION', 'impact'),('_YELL', 'fly')]),
        ('YELLOW','dart',[('', 'still'),('_COLLISION', 'impact'),('_FLYING', 'fly'),('_SPECIAL','dash')]),
        ('GREY','ink',[('', 'still'),('_2', 'impact'),('_FLYING', 'fly')]),
    ]:
        for suffix, movement in versions:
            save('BIRD_'+key+suffix,style+'-'+movement,projectile(style,movement))
    for key, style in [('SMALL','stamp'),('HELMET','sealed'),('KING','chief')]:
        for damage in range(1,4):
            save(f'PIGLETTE_{key}_0{damage}',f'{style}-{damage}',stamp(style,damage))
    for key, style in [('WOOD','paper'),('ROCK','board'),('LIGHT','acetate')]:
        for damage in range(1,5):
            for length in [4,6]:
                save(f'BLOCK_{key}_{damage}_{length}',f'{style}-{length}-{damage}',block(style,damage,length))
    for key, glyph in [
        ('BUTTON_EMPTY','level'),('BUTTON_MENU','menu'),('BUTTON_NEXTLEVEL','next'),
        ('BUTTON_RESTART','restart'),('BUTTON_RESUME','resume'),('BUTTON_SOUNDS_OFF_SMALL','mute'),
        ('BUTTON_SOUNDS_SMALL','sound'),('BUTTON_X_CLOSE','exit'),('INGAME_BUTTON_PAUSE','pause'),
        ('MENU_TUTORIALS','help'),
    ]:
        save(key,'control-'+glyph,ui_tile(glyph))
    save('UI_SCORE_STAR_GREY','badge-dim',badge('dim'))
    save('UI_SCORE_STAR_YELLOW','badge-gold',badge('gold'))
    for i in range(1,4):
        save(f'BIG_STAR_{i}',f'award-{i}',badge('gold').rotate(i*11,Image.Resampling.BICUBIC))
    launcher()
    scenes()
    effects()
    mark = badge('mark')
    save('MENU_LOGO','paper-fold-mark',mark)
    for size in (16, 32, 48, 128):
        mark.resize((size,size), Image.Resampling.LANCZOS).save(EXTENSION / 'icons' / f'icon{size}.png', optimize=True)


def save_audio(cue, values):
    file = cue + '.wav'
    AUDIO[cue] = file
    signal = [round(max(-1,min(1,value)) * 32767) for value in values]
    with wave.open(str(MEDIA / file), 'wb') as sound:
        sound.setparams((1, 2, SAMPLE_RATE, 0, 'NONE', 'not compressed'))
        sound.writeframes(struct.pack(f'<{len(signal)}h', *signal))


def melody(cue, notes, step=.18, ring=.47):
    values = [0.] * round((len(notes)*step+ring) * SAMPLE_RATE)
    for index, group in enumerate(notes):
        start = round(index*step*SAMPLE_RATE)
        for note, amplitude in group:
            frequency = 440*2**((note-69)/12)
            for i in range(round(ring*SAMPLE_RATE)):
                t = i/SAMPLE_RATE
                envelope = min(1,t*300) * math.exp(-t*6.5) * min(1,(ring-t)*14)
                tone = math.sin(math.tau*frequency*t) + .2*math.sin(math.tau*2.006*frequency*t)
                values[start+i] += envelope * tone * amplitude
    save_audio(cue,values)


def audio():
    tune = [57,64,66,72,69,66,64,None,55,62,67,71,69,64,62,None,
            53,60,64,69,67,64,60,None,52,59,64,67,69,67,64,None]
    parts = []
    for i, note in enumerate(tune):
        notes = [] if note is None else [(note,.10)]
        if i%4 == 0:
            bass = [45,43,41,40][i//8]
            notes += [(bass,.15),(bass+7,.065)]
        parts.append(notes)
    melody('paper-loop',parts,step=.26,ring=.49)
    melody('win', [[(72,.23)],[(67,.16),(76,.19)],[(72,.2),(81,.17)]])
    melody('lost', [[(67,.17)],[(64,.18)],[(59,.17)]])
    melody('fan-out', [[(74,.21)],[(79,.17)],[(83,.14)]],step=.05,ring=.16)
    melody('confirm', [[(69,.16),(76,.10)]],ring=.22)
    melody('select', [[(64,.15),(71,.11)]],ring=.16)
    for i, (cue, duration, frequency, sweep, grit) in enumerate([
        ('stretch',.17,190,530,.28),('release',.24,575,-1840,.12),('impact',.14,170,-290,.21),
        ('ink-burst',.43,120,-188,.36),('stamp-hit',.15,292,-620,.18),('stamp-clear',.22,420,-930,.21),
        ('acetate-hit',.10,1450,-42,.11),('board-hit',.16,145,-354,.24),('paper-hit',.11,390,-389,.26),
        ('acetate-break',.32,1720,-253,.29),('board-break',.26,155,-484,.36),('paper-break',.18,404,-488,.39),
        ('boost',.24,235,2470,.13),
    ]):
        rng = random.Random(101 + i)
        values = []
        for frame in range(round(duration*SAMPLE_RATE)):
            t = frame/SAMPLE_RATE
            phase = math.tau*(frequency*t+.5*sweep*t*t)
            envelope = min(1,t*430) * max(0,1-t/duration)**2
            value = .29*math.sin(phase) + .07*math.sin(phase*1.97) + grit*rng.uniform(-1,1)
            values.append(envelope*value)
        save_audio(cue,values)


def main():
    MEDIA.mkdir(parents=True,exist_ok=True)
    (EXTENSION / 'icons').mkdir(parents=True,exist_ok=True)
    images()
    audio()
    record = json.dumps({'sprites':SPRITES,'audio':AUDIO},indent=2,sort_keys=True) + '\n'
    (EXTENSION / 'media-index.json').write_text(record,encoding='utf-8')


if __name__ == '__main__':
    main()
