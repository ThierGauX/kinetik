from __future__ import annotations

import html
from typing import Any


def render_drop_html(
    host_name: str,
    local_ip: str,
    port: int,
    files: list[dict[str, Any]],
) -> str:
    """
    Passerelle AirDrop Universelle (`/drop`) — mobile-first, 100 % compatible
    iPhone / iPad / Mac (Safari), Android, Windows & Linux sans rien installer.
    """
    safe_host = html.escape(host_name)
    file_items: list[str] = []
    for f in files:
        fid = html.escape(str(f.get("id", "")))
        fname = html.escape(str(f.get("filename", "fichier")))
        sender = html.escape(str(f.get("sender", "")))
        size_kb = float(f.get("sizeBytes", 0)) / 1024.0
        verified = '<span class="badge-ok">SHA-256 ✓</span>' if f.get("verified") else ""
        file_items.append(
            f'<li class="file-item">'
            f'  <div class="meta"><strong>{fname}</strong>'
            f'  <small>{sender} · {size_kb:.1f} Ko {verified}</small></div>'
            f'  <a class="dl-btn" href="/api/v1/lan/files/{fid}" download="{fname}">Télécharger</a>'
            f"</li>"
        )
    list_html = (
        "".join(file_items)
        if file_items
        else '<li class="empty">Aucun fichier partagé pour l’instant. Envoie une photo ou un document ci-dessus !</li>'
    )

    return f"""<!doctype html>
<html lang="fr">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
  <meta name="apple-mobile-web-app-capable" content="yes" />
  <title>Kinetik AirDrop — {safe_host}</title>
  <style>
    :root {{
      --bg: #f2f2ee; --card: #ffffff; --sub: #f7f7f4; --ink: #0d0d0d;
      --muted: #6b6b66; --rule: #dfdfd9; --volt: #e4ff1a;
    }}
    * {{ box-sizing: border-box; }}
    body {{
      margin: 0; padding: 1.5rem 1rem 3rem; background: var(--bg); color: var(--ink);
      font-family: -apple-system, BlinkMacSystemFont, "Inter", system-ui, sans-serif;
    }}
    main {{ max-width: 520px; margin: 0 auto; display: flex; flex-direction: column; gap: 1rem; }}
    header {{ display: flex; align-items: center; justify-content: space-between; }}
    .brand {{ font-weight: 800; letter-spacing: -0.04em; font-size: 1.15rem; }}
    .pill {{
      font-family: ui-monospace, monospace; font-size: 0.68rem; font-weight: 700;
      padding: 0.25rem 0.6rem; border-radius: 999px; border: 1.5px solid var(--ink);
      background: var(--volt);
    }}
    .card {{
      background: var(--card); border: 1.5px solid var(--ink); border-radius: 20px;
      padding: 1.2rem; box-shadow: 4px 4px 0 0 var(--ink);
    }}
    h1 {{ margin: 0 0 0.25rem; font-size: 1.35rem; letter-spacing: -0.03em; }}
    p.sub {{ margin: 0 0 1rem; color: var(--muted); font-size: 0.85rem; }}
    .drop {{
      display: flex; flex-direction: column; align-items: center; gap: 0.45rem;
      border: 1.5px dashed var(--ink); border-radius: 16px; background: var(--sub);
      padding: 1.6rem 1rem; text-align: center; cursor: pointer;
    }}
    .drop.drag {{ background: var(--volt); border-style: solid; }}
    .drop strong {{ font-size: 0.95rem; }}
    .drop small {{ color: var(--muted); font-size: 0.76rem; }}
    input[type=file] {{ display: none; }}
    .name-row {{ display: flex; gap: 0.5rem; margin-bottom: 0.8rem; }}
    .name-row input {{
      flex: 1; border: 1px solid var(--rule); border-radius: 12px;
      padding: 0.6rem 0.8rem; font-size: 0.88rem; background: var(--sub);
    }}
    .bar-wrap {{ display: none; margin-top: 0.8rem; }}
    .bar-track {{ height: 10px; border-radius: 999px; border: 1px solid var(--ink); background: var(--sub); overflow: hidden; }}
    .bar-fill {{ height: 100%; width: 0%; background: var(--volt); transition: width 0.2s ease; }}
    .status {{ font-family: ui-monospace, monospace; font-size: 0.72rem; margin-top: 0.4rem; color: var(--ink); }}
    ul {{ list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 0.55rem; }}
    .file-item {{
      display: flex; align-items: center; justify-content: space-between; gap: 0.6rem;
      background: var(--sub); border: 1px solid var(--rule); border-radius: 14px; padding: 0.7rem 0.8rem;
    }}
    .meta {{ min-width: 0; display: flex; flex-direction: column; }}
    .meta strong {{ font-size: 0.85rem; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }}
    .meta small {{ color: var(--muted); font-family: ui-monospace, monospace; font-size: 0.68rem; margin-top: 2px; }}
    .badge-ok {{ color: #047857; font-weight: 700; }}
    .dl-btn {{
      flex-shrink: 0; text-decoration: none; color: var(--ink); background: var(--volt);
      border: 1.5px solid var(--ink); border-radius: 999px; padding: 0.4rem 0.8rem;
      font-size: 0.76rem; font-weight: 700;
    }}
    .empty {{ text-align: center; color: var(--muted); font-size: 0.8rem; padding: 1rem 0; }}
  </style>
</head>
<body>
  <main>
    <header>
      <span class="brand">kinetik® AirDrop</span>
      <span class="pill">{local_ip}:{port}</span>
    </header>

    <section class="card">
      <h1>Envoyer vers {safe_host}</h1>
      <p class="sub">Compatible iPhone, iPad, Mac, Android &amp; PC — direct en Wi-Fi local.</p>
      <div class="name-row">
        <input id="sender" type="text" placeholder="Ton prénom (ex. Aubin / iPhone)" value="iPhone / Apple" />
      </div>
      <label class="drop" id="dropzone">
        <strong>Choisir une photo ou un fichier</strong>
        <small>ou glisser-déposer ici (jusqu’à 50 Mo)</small>
        <input id="picker" type="file" multiple />
      </label>
      <div class="bar-wrap" id="barWrap">
        <div class="bar-track"><div class="bar-fill" id="barFill"></div></div>
        <div class="status" id="statusTxt">Préparation…</div>
      </div>
    </section>

    <section class="card">
      <h1 style="font-size:1.05rem; margin-bottom:0.75rem;">Fichiers reçus ({len(files)})</h1>
      <ul id="fileList">{list_html}</ul>
    </section>
  </main>

  <script>
    const picker = document.getElementById('picker');
    const dropzone = document.getElementById('dropzone');
    const barWrap = document.getElementById('barWrap');
    const barFill = document.getElementById('barFill');
    const statusTxt = document.getElementById('statusTxt');
    const senderInput = document.getElementById('sender');

    function bufToB64(buf) {{
      const bytes = new Uint8Array(buf);
      let bin = '';
      for (let i = 0; i < bytes.length; i += 0x8000) {{
        bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
      }}
      return btoa(bin);
    }}

    async function sendFile(file) {{
      barWrap.style.display = 'block';
      barFill.style.width = '15%';
      statusTxt.textContent = 'Envoi de ' + file.name + '…';
      const raw = await file.arrayBuffer();
      const b64 = bufToB64(raw);
      barFill.style.width = '65%';
      const res = await fetch('/api/v1/lan/files', {{
        method: 'POST',
        headers: {{ 'Content-Type': 'application/json' }},
        body: JSON.stringify({{
          filename: file.name,
          contentBase64: b64,
          sender: senderInput.value.trim() || 'Appareil Apple'
        }})
      }});
      if (!res.ok) {{
        statusTxt.textContent = 'Erreur HTTP ' + res.status;
        return;
      }}
      barFill.style.width = '100%';
      statusTxt.textContent = '✓ Envoyé à {safe_host} ! Actualisation…';
      setTimeout(() => location.reload(), 550);
    }}

    picker.addEventListener('change', async (e) => {{
      for (const f of e.target.files) await sendFile(f);
    }});
    dropzone.addEventListener('dragover', (e) => {{ e.preventDefault(); dropzone.classList.add('drag'); }});
    dropzone.addEventListener('dragleave', () => dropzone.classList.remove('drag'));
    dropzone.addEventListener('drop', async (e) => {{
      e.preventDefault(); dropzone.classList.remove('drag');
      for (const f of e.dataTransfer.files) await sendFile(f);
    }});
  </script>
</body>
</html>"""
