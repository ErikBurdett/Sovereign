"""Bake a simplified first-order atlas from Natural Earth's public-domain polygons.

Run with uv run --no-project --with shapely==2.2.0 --with pyshp==3.2.0 python tools/provinces.py
"""
from collections import defaultdict, Counter
from hashlib import sha256
import json
from pathlib import Path
import shapefile
import shapely as geo
from shapely.geometry import shape, box, Point

SOURCE = Path('.local-data/admin1.zip')
manifest = Path('art/manifest.sha256').read_text().splitlines()
expected = next(line.split()[0] for line in manifest if line.endswith('  ' + str(SOURCE)))
if sha256(SOURCE.read_bytes()).hexdigest() != expected:
    raise ValueError('Natural Earth archive does not match the pinned source')
regions = json.loads(Path('assets/regions.json').read_text())
names = Counter((p.adm0_a3,p.name_en) for p in shapefile.Reader(str(SOURCE)).iterRecords())
rows = []
for item in shapefile.Reader(str(SOURCE)).iterShapeRecords():
    p = item.record
    if p.adm0_a3 not in regions:
        continue
    area = shape(item.shape.__geo_interface__)
    if not area.is_valid:
        area = geo.make_valid(area)
    if p.adm0_a3 == 'SAH':
        # NE supplies one polygon. Split into two historical geographic regions.
        for code, label, low, high in [('SAH-N','Saguia el-Hamra',26,90),('SAH-S','Río de Oro',0,26)]:
            rows.append((code, 'SAH', label, 'Historical region', area.intersection(box(-180,low,180,high))))
    else:
        title = p.name_en
        if not title or names[p.adm0_a3,title] > 1:
            title = p.name or title or 'Outlying islands'
        if p.adm0_a3 == 'USA' and p.type_en == 'Federal District':
            title = 'District of Columbia'
        rows.append((p.adm1_code, p.adm0_a3, title,
                     p.type_en or 'Region', area))

rows.sort()
by_country = defaultdict(list)
areas = [r[-1] for r in rows]
tree = geo.STRtree(areas)
atlas = []
for index, (code, country, label, kind, area) in enumerate(rows):
    by_country[country].append(index)
    # Derive land adjacency before simplification, excluding corner contacts.
    edges = sorted(int(i) for i in tree.query(area) if i != index and
                   area.boundary.intersection(areas[i].boundary).length > 0.0001)
    center = max(geo.get_parts(area), key=lambda piece: piece.area).representative_point()
    atlas.append(dict(country=country, name=label, kind=kind,
                      at=[round(center.x,3),round(center.y,3)], near=edges))

def rings(area):
    for part in geo.get_parts(area):
        if part.geom_type == "MultiPolygon":
            yield from rings(part)
        if part.geom_type != "Polygon":
            continue
        for ring in [part.exterior,*part.interiors]:
            points = [[round(x*1000),round(y*1000)] for x,y in list(ring.coords)[:-1]]
            if len(points) >= 3:
                yield points

for country, indices in by_country.items():
    anchor = Point(regions[country]['anchor'])
    seat = min(indices, key=lambda i: areas[i].distance(anchor))
    atlas[seat]['seat'] = True
    # Simplify shared arcs together. Bound vertex loss in small island groups.
    local = [areas[i] for i in indices]
    try:
        scaled = geo.coverage_simplify(local, 0.055)
    except (ValueError,geo.errors.GEOSException,TypeError):
        scaled = geo.simplify(local,0.02)
    for i, geom in zip(indices,scaled):
        if geom.is_empty or not geom.is_valid:
            geom = areas[i].simplify(.012)
        atlas[i]['rings'] = list(rings(geom))
        assert atlas[i]['rings'], rows[i][:4]

assert set(regions) == set(by_country)
assert min(map(len, by_country.values())) >= 2
print(len(atlas), 'subdivisions,', len(by_country),'countries,',sum(len(d['near']) for d in atlas)//2,'shared borders')
Path('assets/provinces.json').write_text(json.dumps(atlas,ensure_ascii=False,separators=(',',':'))+'\n')
