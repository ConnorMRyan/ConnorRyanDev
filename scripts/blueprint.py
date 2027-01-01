"""Writes the blueprint demo's data by running the BluePrints engine on its sample sheets.

From a BluePrints checkout: uv run python <this file> <path to this site>
"""
import json
import sys
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, '.')
import cv2
import pymupdf as fitz

import main
from exporters import export_vectors_to_dxf, export_vectors_to_geojson

site = Path(sys.argv[1])
out = site / 'public/blueprints'
A, B = 'examples/cabin_rev_a.pdf', 'examples/cabin_rev_b.pdf'


def save(name, rgb):
    small = cv2.resize(rgb, (1700, 1100), interpolation=cv2.INTER_AREA)
    cv2.imwrite(str(out / name), cv2.cvtColor(small, cv2.COLOR_RGB2BGR), [cv2.IMWRITE_WEBP_QUALITY, 82])


vectors = main.extract_vector_primitives(A)
scale = main.detect_scale(A)
export_vectors_to_dxf(vectors, str(out / 'cabin.dxf'))
export_vectors_to_geojson(vectors, str(out / 'cabin.geojson'))
(out / 'cabin.pdf').write_bytes(Path(A).read_bytes())

lined_up = main.diff_sheet_revisions(A, B)
with patch.object(main.cv2, 'findHomography', return_value=(None, None)):
    stacked = main.diff_sheet_revisions(A, B)
save('rev-a.webp', lined_up['sheet_a_rgb'])
save('rev-b.webp', main.render_page_rgb(B, dpi=200))
save('stacked.webp', stacked['overlay_rgb'])
save('lined-up.webp', lined_up['overlay_rgb'])

layers = {}
for p, q, width, _, layer in vectors['heavy_lines'] + vectors['fine_lines']:
    layers.setdefault(layer, []).append([round(v, 1) for v in (*p, *q, width)])
counts = lambda r: {'changed': r['added_px'] + r['removed_px'], 'same': r['unchanged_px']}
data = {
    'pointsPerFoot': scale.points_per_unit,
    'scaleText': scale.scale_text,
    'total': vectors['heavy_line_count'] + vectors['fine_line_count'],
    'layers': layers,
    'stacked': counts(stacked),
    'linedUp': counts(lined_up),
}
(site / 'src/data/blueprint.json').write_text(json.dumps(data, separators=(',', ':')) + '\n')
print({k: v for k, v in data.items() if k != 'layers'}, {k: len(v) for k, v in layers.items()})
