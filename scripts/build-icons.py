# Renders public/icon.svg to the PNG sizes Chrome uses (needs Google Chrome and macOS sips).
import subprocess, sys, tempfile, pathlib

CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
root = pathlib.Path(__file__).resolve().parent.parent
svg = (root / 'public' / 'icon.svg').read_text()
sizes = [16, 32, 48, 128]

with tempfile.TemporaryDirectory() as tmp:
    for size in sizes:
        s = svg
        html = pathlib.Path(tmp, f'{size}.html')
        sized = s.replace('<svg ', '<svg width="512" height="512" ', 1)
        html.write_text('<html><body style="margin:0;background:transparent">' + sized + '</body></html>')
        big = pathlib.Path(tmp, f'{size}-512.png')
        subprocess.run([CHROME, '--headless=new', '--disable-gpu', '--hide-scrollbars', '--default-background-color=00000000',
                        '--window-size=512,512', f'--screenshot={big}', html.as_uri()], check=True, capture_output=True)
        out = root / 'public' / f'icon{size}.png'
        subprocess.run(['sips', '-z', str(size), str(size), str(big), '--out', str(out)], check=True, capture_output=True)
        print('wrote', out.relative_to(root))
