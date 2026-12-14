"""Bundle the pinned WebAssembly interpreter and verified scientific wheels."""
import concurrent.futures
import hashlib
import json
import shutil
import time
import urllib.request
from pathlib import Path

desktop = Path(__file__).resolve().parents[1] / 'apps/desktop'
source = next(root / 'node_modules/pyodide' for root in (desktop, desktop.parents[1])
              if (root / 'node_modules/pyodide/pyodide-lock.json').exists())
lock = json.loads((source / 'pyodide-lock.json').read_text())
version = lock['info']['version']
dest = desktop / 'public/python' / version
dest.mkdir(parents=True, exist_ok=True)
for name in ['pyodide.js', 'pyodide.asm.js', 'pyodide.asm.wasm', 'python_stdlib.zip', 'pyodide-lock.json']:
    shutil.copyfile(source / name, dest / name)
packages = {}
def include(name):
    if name not in packages:
        packages[name] = lock['packages'][name]
        for dep in packages[name]['depends']:
            include(dep)
include('matplotlib')
include('pandas')
include('sympy')
include('sqlite3')
def download(pkg):
    path = dest / pkg['file_name']
    if path.exists() and hashlib.sha256(path.read_bytes()).hexdigest() == pkg['sha256']:
        return
    for attempt in range(3):
        try:
            url = f'https://cdn.jsdelivr.net/pyodide/v{version}/full/{path.name}'
            with urllib.request.urlopen(url,timeout=60) as response:
                data = response.read()
            if hashlib.sha256(data).hexdigest() != pkg['sha256']:
                raise ValueError(f'Intégrité incorrecte pour {path.name}')
            path.write_bytes(data)
            return
        except OSError:
            if attempt == 2:
                raise
            time.sleep(2)
with concurrent.futures.ThreadPoolExecutor(5) as pool:
    list(pool.map(download, packages.values()))
print(f'Python {lock["info"]["python"]} · {len(packages)} paquets prêts pour le mode hors connexion')
shutil.copyfile(desktop.parents[1] / 'engine/python/src/kinetik_engine/kernel.py', dest / 'kernel.py')
