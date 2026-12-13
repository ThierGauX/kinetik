"""Repack the French Vosk model for the offline browser recognizer."""
import hashlib
import io
import tarfile
import tempfile
import urllib.request
import zipfile
from pathlib import Path

MODEL = 'vosk-model-small-fr-0.22'
DIGEST = 'cabf6180e177eb9b3a9a9d43a437bd5e549f3a7d09525e5d69a3fed787be12ad'
dest = Path(__file__).resolve().parents[1] / 'apps/desktop/public/speech'
dest.mkdir(exist_ok=True)
target = dest / f'{MODEL}.tar.gz'


def prepare():
    if target.is_file():
        return
    archive = dest / f'{MODEL}.zip'
    if not archive.exists():
        with urllib.request.urlopen(f'https://alphacephei.com/vosk/models/{MODEL}.zip', timeout=150) as response:
            data = response.read()
    else:
        data = archive.read_bytes()
    if hashlib.sha256(data).hexdigest() != DIGEST:
        raise ValueError('Modèle vocal incomplet ou modifié')
    with tempfile.TemporaryDirectory(dir=dest) as tmp:
        path = Path(tmp) / 'model.tar.gz'
        with zipfile.ZipFile(io.BytesIO(data)) as source, tarfile.open(path,'w:gz',compresslevel=5) as out:
            for entry in source.infolist():
                item = tarfile.TarInfo('model/' + entry.filename.split('/',1)[1])
                item.size = entry.file_size
                if entry.is_dir():
                    item.type = tarfile.DIRTYPE
                    item.mode = 0o755
                with source.open(entry) as stream:
                    out.addfile(item,stream)
        path.replace(target)

if __name__ == '__main__':
    prepare()
