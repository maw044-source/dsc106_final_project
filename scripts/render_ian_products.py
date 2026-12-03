"""Render GOES derived products using the comparison's extent and overlays.

Run fetch_ian_products.py and download Natural Earth's country GeoJSON to
/tmp/ian_coast.geojson first. Requires netCDF4, numpy, matplotlib and pyproj.
"""
import csv
import datetime as dt
import json
from pathlib import Path
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
import netCDF4
import numpy as np
from pyproj import Proj
from ian_map_style import draw_map

ROOT = Path(__file__).resolve().parent.parent
RAW = Path('/tmp/ian_goes_products')
OUT = ROOT / 'frames' / 'ian_compare'
manifest_path = OUT / 'manifest.json'
manifest = json.loads(manifest_path.read_text())
coast = json.loads(Path('/tmp/ian_coast.geojson').read_text())
height = 35786023.0
proj = Proj(proj='geos', h=height, lon_0=-75, sweep='x', a=6378137, b=6356752.31414)
extent = (-.085, .045, .025, .115)
tracks = {}
with open(ROOT / 'ian-track.csv', newline='') as f:
    for row in csv.DictReader(f):
        if row['time'] == '1800' and not row['event']:
            tracks[row['date']] = (-float(row['lon'][:-1]), float(row['lat'][:-1]))

# Fixed scales let readers compare values consistently across dates.
specs = {
    'achtf': ('ABI-L2-ACHTF', 'TEMP', 'DQF', 'magma_r', 190, 310, 'Cloud-top temperature (K)'),
    'sstf': ('ABI-L2-SSTF', 'SST', 'DQF', 'inferno', 280, 310, 'Sea-surface temperature (K)'),
    'tpw': ('ABI-L2-TPWF', 'TPW', 'DQF_Overall', 'viridis', 0, 70, 'Total precipitable water (mm)'),
}

for entry in manifest:
    date = dt.date.fromisoformat(entry['date'])
    day = date.timetuple().tm_yday
    entry['products'] = {}
    for key, (product, variable, quality, cmap, vmin, vmax, unit) in specs.items():
        paths = sorted(RAW.glob(f'*{product}*2022{day:03d}18*.nc'))
        if len(paths) != 1:
            raise RuntimeError(f'Expected one {product} file on {date}: {paths}')
        path = paths[0]
        with netCDF4.Dataset(path) as ds:
            x, y = ds.variables['x'][:], ds.variables['y'][:]
            xi = np.flatnonzero((x >= extent[0]) & (x <= extent[1]))
            yi = np.flatnonzero((y >= extent[2]) & (y <= extent[3]))
            xs = slice(int(xi[0]), int(xi[-1]) + 1)
            ys = slice(int(yi[0]), int(yi[-1]) + 1)
            xcrop, ycrop = x[xs], y[ys]
            values = np.ma.asarray(ds.variables[variable][ys, xs])
            values = np.ma.masked_where(ds.variables[quality][ys, xs] != 0, values)
            point = tracks.get(date.strftime('%Y%m%d'))
            fig = draw_map(values, xcrop, ycrop, extent, cmap, vmin, vmax, unit, coast, proj, height, point)
            out = f'{date.isoformat()}_{key}.png'
            fig.savefig(OUT / out, dpi=110)
            plt.close(fig)
            scan = dt.datetime.strptime(path.name.split('_s')[1][:13], '%Y%j%H%M%S').replace(tzinfo=dt.timezone.utc)
            entry['products'][key] = {'image': f'frames/ian_compare/{out}', 'scanStart': scan.isoformat(), 'source': f'https://noaa-goes16.s3.amazonaws.com/{product}/2022/{day:03d}/18/{path.name}', 'sector': 'Full disk'}
        print(date, key, flush=True)
manifest_path.write_text(json.dumps(manifest, indent=2) + '\n')
