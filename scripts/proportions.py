"""Measure the two relaxed GLBs in identical part-local coordinates."""
import json
import struct
import sys
from pathlib import Path
import numpy as np


def measure(path):
    blob = Path(path).read_bytes()
    n = struct.unpack_from('<I', blob, 12)[0]
    doc = json.loads(blob[20:20 + n])
    nodes = doc['nodes']
    spans = {}
    for name, index, bottom, top in [('大腿中段', 6, 2.15, 2.47), ('小腿中段', 6, .70, 1.01),
                                    ('左前臂', 7, 2.35, 3), ('左手爪', 7, 1.22, 1.946)]:
        node = next(o for o in nodes if o.get('name', '').startswith(f'{index:02d} ·'))
        xs = []
        for child in node['children']:
            for primitive in doc['meshes'][nodes[child]['mesh']]['primitives']:
                acc = doc['accessors'][primitive['attributes']['POSITION']]
                view = doc['bufferViews'][acc['bufferView']]
                assert acc['componentType'] == 5126 and view.get('byteStride', 12) == 12
                offset = n + 28 + acc.get('byteOffset', 0) + view.get('byteOffset', 0)
                pos = np.frombuffer(blob, '<f4', acc['count'] * 3, offset).reshape(-1, 3)
                xs.append(pos[(pos[:, 1] >= bottom) & (pos[:, 1] <= top), 0])
        spans[name] = np.ptp(np.concatenate(xs))
    return spans


if __name__ == '__main__':
    old, current = map(measure, sys.argv[1:])
    for name, width in current.items():
        print(f'{name}: {old[name]:.3f} → {width:.3f}，收窄 {(1-width/old[name])*100:.1f}%')
