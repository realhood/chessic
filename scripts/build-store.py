# Renders Chrome Web Store images from store/raw/*.png captures of the side panel (needs Google Chrome).
# Writes store/screenshot-1..5.png (1280x800) and store/promo-small.png (440x280).
import subprocess, pathlib, html

CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
root = pathlib.Path(__file__).resolve().parent.parent
store = root / 'store'
icon = (root / 'public' / 'icon128.png').as_uri()

shots = [
    ('1-drill.png', 'Remember your openings', 'Drill every position in your repertoire. Spaced repetition brings each one back just before you would forget it.'),
    ('2-play.png', 'Play a bot that plays like a human', 'Maia plays like a real 1100 to 1900 player. See the score and every mistake as it happens, with an optional blunder guard.'),
    ('3-review.png', 'Review your games with Stockfish', 'See the game on a graph, the same accuracy Chess.com or Lichess shows, and every mistake with the better move.'),
    ('4-puzzle.png', 'Puzzles from your openings', '5,600+ real-game puzzles across 136 openings, plus 30 lessons and 8 famous traps to learn.'),
    ('5-games.png', 'See where your games left your prep', 'Load your finished Lichess and Chess.com games. Your opening mistakes go straight back into review.'),
]

STYLE = """
* { box-sizing: border-box; margin: 0; }
body { width: W; height: H; overflow: hidden; font-family: -apple-system, 'Helvetica Neue', Arial, sans-serif;
  background: radial-gradient(120% 120% at 0% 0%, #2f8f4e 0%, #14532d 60%, #0c3a1f 100%); color: #f8f2e4; }
"""

def render(page: str, out: pathlib.Path, w: int, h: int):
    # Render at 2x and scale down to the exact store size: supersampling gives crisper text and edges.
    tmp = store / '_render.html'
    big = store / '_render@2x.png'
    tmp.write_text(page.replace('W;', f'{w}px;').replace('H;', f'{h}px;'))
    subprocess.run([CHROME, '--headless=new', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=2',
                    f'--window-size={w},{h}', f'--screenshot={big}', tmp.as_uri()], check=True, capture_output=True)
    subprocess.run(['sips', '-s', 'format', 'png', '-z', str(h), str(w), str(big), '--out', str(out)], check=True, capture_output=True)
    tmp.unlink()
    big.unlink()
    print('wrote', out.relative_to(root))

for i, (img, title, sub) in enumerate(shots, 1):
    page = f"""<html><head><style>{STYLE}
.text {{ position: absolute; left: 90px; top: 0; bottom: 0; width: 560px; display: flex; flex-direction: column; justify-content: center; gap: 26px; }}
.brand {{ display: flex; align-items: center; gap: 14px; font-size: 24px; font-weight: 600; opacity: .9; }}
.brand img {{ width: 48px; height: 48px; }}
h1 {{ font-size: 56px; line-height: 1.05; font-weight: 800; letter-spacing: -0.02em; }}
p {{ font-size: 24px; line-height: 1.45; color: #d9eadf; }}
.panel {{ position: absolute; right: 110px; top: 20px; width: 386px; height: 760px; border-radius: 18px; overflow: hidden;
  box-shadow: 0 30px 70px rgb(0 0 0 / .45), 0 0 0 1px rgb(255 255 255 / .08); background: #161512; }}
.panel {{ position: absolute; }}
.panel > img {{ width: 100%; display: block; }}
/* Captures predate the rename: redraw the header's brand with the current name, same size and colours as the panel. */
.rebrand {{ position: absolute; left: 0; top: 0; width: 200px; height: 44px; background: #22201c; display: flex; align-items: center;
  gap: 8px; padding-left: 11px; font: 700 14.4px/1 -apple-system, 'Segoe UI', sans-serif; color: #ece8e1; }}
.rebrand img {{ width: 25px; height: 25px; }}
</style></head><body>
<div class="text"><div class="brand"><img src="{icon}">Chessic</div><h1>{html.escape(title)}</h1><p>{html.escape(sub)}</p></div>
<div class="panel"><img src="{(store / 'raw' / img).as_uri()}">{'' if img.startswith('5-') else f'<div class="rebrand"><img src="{icon}">Chessic</div>'}</div>
</body></html>"""
    render(page, store / f'screenshot-{i}.png', 1280, 800)

promo = f"""<html><head><style>{STYLE}
body {{ display: flex; align-items: center; gap: 22px; padding: 0 34px; }}
img {{ width: 110px; height: 110px; filter: drop-shadow(0 10px 18px rgb(0 0 0 / .35)); }}
h1 {{ font-size: 38px; line-height: 1.05; font-weight: 800; letter-spacing: -0.02em; }}
p {{ margin-top: 10px; font-size: 18px; line-height: 1.35; color: #d9eadf; }}
</style></head><body><img src="{icon}"><div><h1>Chessic</h1><p>Chess opening trainer.<br>Free, private, no account.</p></div></body></html>"""
render(promo, store / 'promo-small.png', 440, 280)

marquee = f"""<html><head><style>{STYLE}
.text {{ position: absolute; left: 90px; top: 0; bottom: 0; width: 640px; display: flex; flex-direction: column; justify-content: center; gap: 22px; }}
.brand {{ display: flex; align-items: center; gap: 20px; }}
.brand img {{ width: 92px; height: 92px; filter: drop-shadow(0 10px 18px rgb(0 0 0 / .35)); }}
.brand b {{ font-size: 64px; font-weight: 800; letter-spacing: -0.02em; }}
h1 {{ font-size: 40px; line-height: 1.12; font-weight: 700; letter-spacing: -0.01em; }}
p {{ font-size: 22px; line-height: 1.4; color: #d9eadf; }}
.panel {{ position: absolute; top: 46px; width: 300px; height: 560px; border-radius: 16px; overflow: hidden;
  box-shadow: 0 26px 60px rgb(0 0 0 / .45), 0 0 0 1px rgb(255 255 255 / .08); background: #161512; }}
.panel > img {{ width: 100%; display: block; }}
.a {{ right: 360px; }} .b {{ right: 40px; top: 86px; }}
.rebrand {{ position: absolute; left: 0; top: 0; width: 160px; height: 34px; background: #22201c; display: flex; align-items: center;
  gap: 6px; padding-left: 9px; font: 700 11.2px/1 -apple-system, 'Segoe UI', sans-serif; color: #ece8e1; }}
.rebrand img {{ width: 19px; height: 19px; }}
</style></head><body>
<div class="text"><div class="brand"><img src="{icon}"><b>Chessic</b></div>
<h1>The free chess opening trainer<br>for Chrome</h1><p>Drills, lessons, puzzles, a human-like bot<br>and Stockfish review. No account, no ads.</p></div>
<div class="panel a"><img src="{(store / 'raw' / '1-drill.png').as_uri()}"><div class="rebrand"><img src="{icon}">Chessic</div></div>
<div class="panel b"><img src="{(store / 'raw' / '3-review.png').as_uri()}"></div>
</body></html>"""
render(marquee, store / 'promo-marquee.png', 1400, 560)

# GitHub social preview (Settings > General > Social preview): 1280x640, shown when the repository link is shared.
social = f"""<html><head><style>{STYLE}
.text {{ position: absolute; left: 80px; top: 0; bottom: 0; width: 640px; display: flex; flex-direction: column; justify-content: center; gap: 22px; }}
.brand {{ display: flex; align-items: center; gap: 20px; }}
.brand img {{ width: 96px; height: 96px; filter: drop-shadow(0 10px 18px rgb(0 0 0 / .35)); }}
.brand b {{ font-size: 68px; font-weight: 800; letter-spacing: -0.02em; }}
h1 {{ font-size: 40px; line-height: 1.12; font-weight: 700; }}
p {{ font-size: 23px; line-height: 1.4; color: #d9eadf; }}
.panel {{ position: absolute; right: 80px; top: 50px; width: 340px; height: 640px; border-radius: 16px; overflow: hidden;
  box-shadow: 0 26px 60px rgb(0 0 0 / .45), 0 0 0 1px rgb(255 255 255 / .08); background: #161512; }}
.panel > img {{ width: 100%; display: block; }}
</style></head><body>
<div class="text"><div class="brand"><img src="{icon}"><b>Chessic</b></div>
<h1>Free, open-source chess<br>opening trainer for Chrome</h1><p>Drills, lessons, puzzles, a human-like bot<br>and Stockfish review, all on your device.</p></div>
<div class="panel"><img src="{(store / 'raw' / '3-review.png').as_uri()}"></div>
</body></html>"""
render(social, store / 'social-preview.png', 1280, 640)
