# Offline only. Requires Shapely >= 2.1. Use the original die as the material
# domain, including holes, so approximate preview envelopes cannot lose tabs
# or cause duplicate fragments on opposed faces.
import json
import sys

from shapely import Polygon, box, constrained_delaunay_triangles, set_precision, union_all


def shape(path):
    if len(path) < 3:
        return Polygon()
    return set_precision(Polygon(path).buffer(0), .0001)


def polygons(obj):
    if obj.is_empty or obj.area < 1e-7:
        return
    if obj.geom_type == 'Polygon':
        yield obj
    else:
        for g in obj.geoms:
            yield from polygons(g)


def cells(obj):
    for face in polygons(obj):
        if face.equals(face.convex_hull):
            yield list(face.exterior.coords)[:-1]
        else:
            for tri in constrained_delaunay_triangles(face).geoms:
                yield list(tri.exterior.coords)[:-1]


def partition(job):
    count, rings, parts, flexible = job
    domain = union_all([shape(p) for p in rings[:count]])
    for hole in rings[count:]:
        domain = domain.difference(shape(hole))
    panels = [shape(p) for p in parts]
    # Smaller tabs take priority over broad rectangular panel envelopes.
    remaining = domain
    for i in sorted(range(len(parts)), key=lambda i: panels[i].area):
        face = panels[i].intersection(remaining)
        remaining = remaining.difference(face)
        panels[i] = face
    # Attach small edge discrepancies from rounded coordinates or different
    # calipers to the panel sharing the longest edge. No printed line changes.
    for gap in polygons(remaining):
        i = max(range(len(parts)), key=lambda i: gap.boundary.intersection(panels[i]).length)
        if gap.area > domain.area * .01 or gap.distance(panels[i]) > .001:
            raise ValueError('unregistered material')
        panels[i] = panels[i].union(gap)
    pieces = []
    for panel, bend in zip(panels, flexible):
        if not bend:
            pieces.append(list(cells(panel)))
            continue
        # Extra UV samples for elastic movement. These divisions are never
        # exported as cuts or scores.
        y, center, width = bend
        left, top, right, bottom = panel.bounds
        xs = [left, center-width/2+3, center+width/2-3, right]
        ys = [top, y+.1, y+.25] + [y+i*.5 for i in range(1, 50)] + [bottom]
        pieces.append([cell for x1, x2 in zip(xs, xs[1:]) for y1, y2 in zip(ys, ys[1:])
                       for cell in cells(panel.intersection(box(x1, y1, x2, y2)))])
    area = sum(Polygon(p).area for group in pieces for p in group)
    if abs(area-domain.area) > max(.01, domain.area*1e-6):
        raise ValueError('incomplete panel partition')
    return pieces


result = {}
for key, job in json.load(sys.stdin).items():
    try:
        result[key] = partition(job)
    except ValueError as error:
        print(key, error, file=sys.stderr)
json.dump(result, sys.stdout, separators=(',', ':'))
