from __future__ import annotations

"""
Générateur QR Code ISO/IEC 18004 (Byte mode, ECC L, Versions 1 à 4) zéro-dépendance.
Permet de scanner directement l'URL `/drop` ou `/live` depuis l'appareil photo d'un
iPhone, iPad ou Android sans installer aucune bibliothèque externe.
"""

# Capacité (data_codewords, ec_codewords, size, alignment_centers) pour ECC L
_VERSIONS: dict[int, tuple[int, int, int, tuple[int, ...]]] = {
    1: (19, 7, 21, ()),
    2: (34, 10, 25, (6, 18)),
    3: (55, 15, 29, (6, 22)),
    4: (80, 20, 33, (6, 26)),
}

# Tables GF(256) polynôme 0x11D
_GF_EXP = [0] * 512
_GF_LOG = [0] * 256
_x = 1
for _i in range(255):
    _GF_EXP[_i] = _x
    _GF_LOG[_x] = _i
    _x <<= 1
    if _x & 0x100:
        _x ^= 0x11D
for _i in range(255, 512):
    _GF_EXP[_i] = _GF_EXP[_i - 255]


def _gf_mul(a: int, b: int) -> int:
    if a == 0 or b == 0:
        return 0
    return _GF_EXP[_GF_LOG[a] + _GF_LOG[b]]


def _rs_generator(degree: int) -> list[int]:
    poly = [1]
    for i in range(degree):
        next_poly = [0] * (len(poly) + 1)
        root = _GF_EXP[i]
        for j, coef in enumerate(poly):
            next_poly[j] ^= coef
            next_poly[j + 1] ^= _gf_mul(coef, root)
        poly = next_poly
    return poly


def _rs_encode(data: list[int], ec_len: int) -> list[int]:
    gen = _rs_generator(ec_len)
    buf = data + [0] * ec_len
    for i in range(len(data)):
        factor = buf[i]
        if factor != 0:
            for j in range(1, len(gen)):
                buf[i + j] ^= _gf_mul(gen[j], factor)
    return buf[len(data) :]


def _encode_data_codewords(payload: bytes) -> tuple[int, list[int]]:
    length = len(payload)
    chosen_version = 0
    for ver, (data_cap, _, _, _) in _VERSIONS.items():
        # Byte mode indicator (4 bits) + count (8 bits) + payload + terminator
        if length + 2 <= data_cap:
            chosen_version = ver
            break
    if chosen_version == 0:
        raise ValueError("Texte trop long pour le QR Code compact (max 78 octets).")

    data_cap, ec_len, _, _ = _VERSIONS[chosen_version]
    bits = "0100" + f"{length:08b}" + "".join(f"{b:08b}" for b in payload)
    bits += "0" * min(4, data_cap * 8 - len(bits))
    if len(bits) % 8:
        bits += "0" * (8 - len(bits) % 8)

    codewords = [int(bits[i : i + 8], 2) for i in range(0, len(bits), 8)]
    pad_bytes = (0xEC, 0x11)
    p = 0
    while len(codewords) < data_cap:
        codewords.append(pad_bytes[p % 2])
        p += 1

    ec = _rs_encode(codewords, ec_len)
    return chosen_version, codewords + ec


def _place_finder(grid: list[list[int | None]], row: int, col: int) -> None:
    size = len(grid)
    for dr in range(-1, 8):
        for dc in range(-1, 8):
            r, c = row + dr, col + dc
            if not (0 <= r < size and 0 <= c < size):
                continue
            if 0 <= dr <= 6 and 0 <= dc <= 6:
                val = 1 if (dr in (0, 6) or dc in (0, 6) or (2 <= dr <= 4 and 2 <= dc <= 4)) else 0
            else:
                val = 0
            grid[r][c] = val


def _place_alignment(grid: list[list[int | None]], row: int, col: int) -> None:
    if grid[row][col] is not None:
        return
    for dr in range(-2, 3):
        for dc in range(-2, 3):
            dist = max(abs(dr), abs(dc))
            grid[row + dr][col + dc] = 1 if dist in (0, 2) else 0


def _format_bits(ec_bits: int, mask_id: int) -> int:
    data = (ec_bits << 3) | mask_id
    rem = data << 10
    for i in range(14, 9, -1):
        if (rem >> i) & 1:
            rem ^= 0x537 << (i - 10)
    return ((data << 10) | rem) ^ 0x5412


def _write_format_info(grid: list[list[int | None]], mask_id: int) -> None:
    # ECC L = 01
    fmt = _format_bits(0b01, mask_id)
    size = len(grid)
    for i in range(15):
        bit = (fmt >> i) & 1
        # Vertical left / bottom-left
        if i < 6:
            grid[i][8] = bit
        elif i < 8:
            grid[i + 1][8] = bit
        else:
            grid[size - 15 + i][8] = bit
        # Horizontal top / top-right
        if i < 8:
            grid[8][size - 1 - i] = bit
        elif i < 9:
            grid[8][15 - i] = bit
        else:
            grid[8][14 - i] = bit


def _build_matrix(text: str) -> list[list[int]]:
    ver, all_codewords = _encode_data_codewords(text.encode("utf-8"))
    _, _, size, align_centers = _VERSIONS[ver]
    grid: list[list[int | None]] = [[None] * size for _ in range(size)]

    # Finder patterns + separators
    _place_finder(grid, 0, 0)
    _place_finder(grid, 0, size - 7)
    _place_finder(grid, size - 7, 0)

    # Timing patterns
    for i in range(8, size - 8):
        bit = 1 if i % 2 == 0 else 0
        grid[6][i] = bit
        grid[i][6] = bit

    # Alignment patterns
    for r in align_centers:
        for c in align_centers:
            if (r == 6 and c == 6) or (r == 6 and c == size - 7) or (r == size - 7 and c == 6):
                continue
            _place_alignment(grid, r, c)

    # Dark module
    grid[4 * ver + 9][8] = 1

    # Reserve format info areas
    for i in range(9):
        if grid[8][i] is None:
            grid[8][i] = 0
        if grid[i][8] is None:
            grid[i][8] = 0
    for i in range(8):
        if grid[8][size - 1 - i] is None:
            grid[8][size - 1 - i] = 0
        if grid[size - 1 - i][8] is None:
            grid[size - 1 - i][8] = 0

    # Place data bits (zigzag) + mask 0 ((r + c) % 2 == 0)
    bit_stream = "".join(f"{cw:08b}" for cw in all_codewords)
    bit_idx = 0
    mask_id = 0
    upward = True
    col = size - 1
    while col > 0:
        if col == 6:
            col -= 1
        rows = range(size - 1, -1, -1) if upward else range(size)
        for row in rows:
            for dc in (0, -1):
                c = col + dc
                if grid[row][c] is None:
                    bit = int(bit_stream[bit_idx]) if bit_idx < len(bit_stream) else 0
                    bit_idx += 1
                    if (row + c) % 2 == 0:
                        bit ^= 1
                    grid[row][c] = bit
        upward = not upward
        col -= 2

    _write_format_info(grid, mask_id)
    return [[1 if cell == 1 else 0 for cell in row] for row in grid]


def render_qr_svg(
    text: str,
    fg: str = "#0d0d0d",
    bg: str = "#ffffff",
    quiet_zone: int = 2,
) -> str:
    matrix = _build_matrix(text)
    size = len(matrix)
    total = size + quiet_zone * 2
    rects: list[str] = []
    for r, row in enumerate(matrix):
        for c, val in enumerate(row):
            if val:
                rects.append(f'<rect x="{c + quiet_zone}" y="{r + quiet_zone}" width="1" height="1"/>')
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {total} {total}" '
        f'shape-rendering="crispEdges" role="img" aria-label="QR Code {text}">'
        f'<rect width="{total}" height="{total}" fill="{bg}"/>'
        f'<g fill="{fg}">{"".join(rects)}</g>'
        f"</svg>"
    )
