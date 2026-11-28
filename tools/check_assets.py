"""Check the assets required by the public extension."""
import json
import re
import wave
from pathlib import Path

from PIL import Image


ROOT = Path(__file__).resolve().parents[1]
EXTENSION = ROOT / 'extension'
SINGLE_SPRITES = """
ABOUT_BIRDS_1 BACKGROUND_1_LAYER_1 BACKGROUND_1_LAYER_2
MENU_LOGO FOREGROUND_1_LAYER_1 FOREGROUND_1_LAYER_2
BUTTON_EMPTY BUTTON_MENU BUTTON_NEXTLEVEL BUTTON_RESTART BUTTON_RESUME
BUTTON_SOUNDS_OFF_SMALL BUTTON_SOUNDS_SMALL BUTTON_X_CLOSE INGAME_BUTTON_PAUSE
MENU_TUTORIALS UI_SCORE_BOX_GREY UI_SCORE_STAR_GREY UI_SCORE_STAR_YELLOW
BIRD_RED BIRD_RED_COLLISION BIRD_RED_FLYING
BIRD_BLUE BIRD_BLUE_COLLISION BIRD_BLUE_YELL
BIRD_YELLOW BIRD_YELLOW_COLLISION BIRD_YELLOW_FLYING BIRD_YELLOW_SPECIAL
BIRD_GREY BIRD_GREY_2 BIRD_GREY_FLYING BLOCK_EXTRA_TNT
SLING_SHOT_01_BACK SLING_SHOT_01_FRONT TRAIL_WHITE_1 TRAIL_WHITE_2
""".split()
FRAME_COUNTS = {
    'PIGLETTE_SMALL_0': 3, 'PIGLETTE_HELMET_0': 3, 'PIGLETTE_KING_0': 3,
    'BIG_STAR_': 3, 'EXPLOSION_CLOUD_': 6, 'SMOKE_CLOUD_': 6,
    'RED_FEATHER_': 3, 'BLUE_FEATHER_': 3, 'YELLOW_FEATHER_': 3,
    'ROCK_PARTICLE_': 3, 'WOOD_PARTICLE_': 3, 'LIGHT_PARTICLE_': 5,
}


def check():
    manifest = json.loads((EXTENSION / 'manifest.json').read_text(encoding='utf-8'))
    assert manifest['name'] == 'BiliMash · 纸团弹射队'
    assert manifest['version'] == '1.0.0'
    for size, file in manifest['icons'].items():
        with Image.open(EXTENSION / file) as png:
            png.load()
            assert png.size == (int(size), int(size)), file

    media = json.loads((EXTENSION / 'media-index.json').read_text(encoding='utf-8'))
    sprites, audio = media['sprites'], media['audio']
    frames = {prefix + str(index) for prefix, count in FRAME_COUNTS.items() for index in range(1, count + 1)}
    blocks = {f'BLOCK_{kind}_{damage}_{length}' for kind in ['WOOD', 'ROCK', 'LIGHT'] for damage in range(1, 5) for length in [4, 6]}
    assert set(sprites) == set(SINGLE_SPRITES) | frames | blocks
    expected_audio = set(re.findall(r"'([\w-]+)'", (ROOT / 'src/rendering/media.ts').read_text(encoding='utf-8').split('const AUDIO_CUES = [')[1].split('] as const')[0]))
    assert set(audio) == expected_audio

    files = {item['file'] for item in sprites.values()} | set(audio.values())
    assert files == {file.name for file in (EXTENSION / 'media').iterdir() if file.is_file()}
    assert len(files) == len(sprites) + len(audio)
    for item in sprites.values():
        file = item['file']
        with Image.open(EXTENSION / 'media' / file) as png:
            png.load()
            assert png.format == 'PNG' and png.size == (item['width'], item['height']), file
            assert png.mode == 'RGBA' and png.getbbox() is not None, file
    for cue, file in audio.items():
        with wave.open(str(EXTENSION / 'media' / file)) as sound:
            assert sound.getnchannels() == 1 and sound.getsampwidth() == 2, file
            assert sound.getnframes() > 400 and sound.readframes(sound.getnframes()).strip(b'\0'), file
    print(f'{len(sprites)} sprites, {len(audio)} audio cues and {len(manifest["icons"])} icons verified')


if __name__ == '__main__':
    check()
