"""Bake the upstream OpenGL idle pose as a textured GLB (requires C++ and Pillow)."""
import argparse
from collections import defaultdict
from io import BytesIO
import json
import math
from pathlib import Path
import re
import struct
import subprocess
from tempfile import TemporaryDirectory
from PIL import Image


def capture(root):
    folder = root / 'OpenGLGipsyDanger' / 'OpenGLGipsyDanger'
    source = (folder / 'GipsyDanger.cpp').read_text(encoding='utf-8-sig')
    textures = re.findall(r'(\w+)\s*=\s*LoadBMP(?:ForReactor)?\("textures/([^"/]+)"\);', source)
    declarations = source[source.index('// action key'):source.index('BITMAP BMP;')]
    drawing = source[source.index('void restoreAngles() {'):source.index('void drawCylinderandCone(')]
    init = '\n'.join(f'{name}={i};' for i, (name, _) in enumerate(textures, 1))
    # The original default textures and camera up-axis; no Windows or GPU code.
    main = f'''int main() {{
        {init}
        textureArray[0]=armorTexture; textureArray2[0]=metalTexture;
        GLUquadricObj quadric=0;
        glRotatef(-90,1,0,0);drawGipsyDanger(&quadric);
    }}'''
    with TemporaryDirectory() as scratch:
        code = Path(scratch) / 'capture.cpp'
        code.write_text(Path(__file__).with_name('capture-gipsy.cpp').read_text() + '\n' + declarations + drawing + main)
        exe = code.with_suffix('')
        subprocess.run(['c++', '-std=c++17', '-O2', '-Wno-write-strings', str(code), '-o', str(exe)], check=True)
        output = subprocess.check_output([str(exe)], text=True)
    return output, [None] + [folder / 'textures' / filename for _, filename in textures]


def bake(capture_text, textures, destination):
    groups = defaultdict(list)
    for line in capture_text.splitlines():
        key, *values = line.split()
        p = list(map(float, values))
        u = [p[i + 5] - p[i] for i in range(3)]
        v = [p[i + 10] - p[i] for i in range(3)]
        normal = [u[(i + 1) % 3] * v[(i + 2) % 3] - u[(i + 2) % 3] * v[(i + 1) % 3] for i in range(3)]
        length = math.hypot(*normal)
        if length > 1e-9:
            groups[int(key)].append((p, [n / length for n in normal]))
    points = [p[i:i+3] for triangles in groups.values() for p, _ in triangles for i in (0, 5, 10)]
    minimum = [min(p[i] for p in points) for i in range(3)]
    maximum = [max(p[i] for p in points) for i in range(3)]
    size = 6.65 / (maximum[1] - minimum[1])
    center = [(minimum[0] + maximum[0]) / 2, minimum[1], (minimum[2] + maximum[2]) / 2]
    blob = bytearray()
    doc = {'asset': {'version':'2.0','generator':'openGLGipsyDanger drawing capture', 'extras': {'source':'https://github.com/wushuartgaro/openGLGipsyDanger'}},
           'scene':0, 'scenes':[{'nodes':[0]}], 'nodes':[{'name':'Gipsy Danger','mesh':0}],
           'meshes':[{'primitives':[]}], 'materials':[], 'bufferViews':[], 'accessors':[],
           'images':[], 'textures':[], 'buffers':[]}

    def view(data, target=None):
        blob.extend(b'\0' * (-len(blob) % 4))
        start = len(blob)
        blob.extend(data)
        item = {'buffer':0, 'byteOffset':start, 'byteLength':len(data)}
        if target:
            item['target'] = target
        doc['bufferViews'].append(item)
        return len(doc['bufferViews'])-1

    def attribute(values, kind, bounds=False):
        width = len(values[0])
        offset = view(struct.pack('<' + 'f' * (len(values)*width), *(x for value in values for x in value)), 34962)
        a = {'bufferView':offset, 'componentType':5126, 'count':len(values),'type':kind}
        if bounds:
            a.update(min=[min(row[i] for row in values) for i in range(width)],max=[max(row[i] for row in values) for i in range(width)])
        doc['accessors'].append(a)
        return len(doc['accessors'])-1

    for key, triangles in groups.items():
        pbr = {'baseColorFactor':[.42,.47,.54,1], 'metallicFactor':.52, 'roughnessFactor':.55}
        material = {'name':'Bare alloy', 'doubleSided':True, 'pbrMetallicRoughness':pbr}
        if key:
            image = textures[key]
            png = BytesIO()
            Image.open(image).convert('RGB').save(png, format='PNG', optimize=True)
            doc['images'].append({'bufferView':view(png.getvalue()), 'mimeType':'image/png'})
            doc['textures'].append({'source':len(doc['images'])-1})
            pbr['baseColorTexture'] = {'index':len(doc['textures'])-1}
            pbr['baseColorFactor'] = [1,1,1,1]
            material['name'] = image.stem
            if image.stem in {'reactor_turn1_texture','eyes_texture'}:
                material.update(emissiveTexture=pbr['baseColorTexture'], emissiveFactor=[.65,.57,.45])
        positions, normals, uv = [], [], []
        for p,n in triangles:
            for i in (0,5,10):
                positions.append([(p[i+j]-center[j])*size for j in range(3)])
                normals.append(n)
                uv.append(p[i+3:i+5])
        doc['meshes'][0]['primitives'].append({'material':len(doc['materials']), 'attributes':{
            'POSITION':attribute(positions,'VEC3',True), 'NORMAL':attribute(normals,'VEC3'), 'TEXCOORD_0':attribute(uv,'VEC2')}})
        doc['materials'].append(material)
    blob.extend(b'\0' * (-len(blob) % 4));doc['buffers'].append({'byteLength':len(blob)})
    metadata = json.dumps(doc,separators=(',',':')).encode();metadata += b' ' * (-len(metadata)%4)
    destination.parent.mkdir(parents=True, exist_ok=True)
    destination.write_bytes(struct.pack('<4sIIII',b'glTF',2,28+len(blob)+len(metadata),len(metadata),0x4e4f534a)+metadata+struct.pack('<II',len(blob),0x004e4942)+blob)
    print(f'{destination}: {sum(map(len, groups.values())):,} triangles, {len(doc["images"])} original textures, {destination.stat().st_size:,} bytes')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('upstream', type=Path, help='checkout of openGLGipsyDanger')
    parser.add_argument('output', type=Path)
    args = parser.parse_args()
    bake(*capture(args.upstream), args.output)
