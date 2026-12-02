"""Render comparable GOES-16 scenes; requires netCDF4, numpy, matplotlib and pyproj.

Run fetch_ian_data.py first and place Natural Earth's 1:110m country GeoJSON at
/tmp/ian_coast.geojson. Output is static, so GitHub Pages needs no Python runtime.
"""
import csv
import datetime as dt
import glob
import json
import os
from pathlib import Path

import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
import netCDF4
import numpy as np
from pyproj import Proj

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'frames' / 'ian_compare'
OUT.mkdir(parents=True, exist_ok=True)
RAW = Path('/tmp/ian_goes_raw')
coast = json.load(open('/tmp/ian_coast.geojson'))
proj = Proj(proj='geos', h=35786023, lon_0=-75, sweep='x', a=6378137, b=6356752.31414)
height = 35786023.0
extent = (-.085, .045, .025, .115)
tracks = {}
with open(ROOT / 'ian-track.csv', newline='') as f:
    for row in csv.DictReader(f):
        if row['time'] == '1800' and not row['event']:
            tracks[row['date']] = (-float(row['lon'][:-1]), float(row['lat'][:-1]))

def coastline(ax):
    for feature in coast['features']:
        geom = feature['geometry']
        if not geom:
            continue
        polygons = [geom['coordinates']] if geom['type'] == 'Polygon' else geom['coordinates'] if geom['type'] == 'MultiPolygon' else []
        for polygon in polygons:
            for ring in polygon:
                xy = np.asarray(ring)
                x, y = proj(xy[:, 0], xy[:, 1])
                x, y = np.asarray(x)/height, np.asarray(y)/height
                x[~np.isfinite(x)] = np.nan
                y[~np.isfinite(y)] = np.nan
                ax.plot(x, y, color='#72dbed', linewidth=.45, alpha=.9)

specs = {
    '02': ('Visible reflectance', 'gray', 0, 1, 'Reflectance (unitless)'),
    '08': ('Upper-level water vapor', 'gray_r', 190, 270, 'Brightness temperature (K)'),
    '13': ('Infrared window', 'gray_r', 190, 310, 'Brightness temperature (K)'),
}
manifest = []
start = int(os.environ.get('IAN_RENDER_START', '0'))
end = int(os.environ.get('IAN_RENDER_END', '9'))
for i in range(start, end):
    date = dt.date(2022, 9, 23) + dt.timedelta(days=i)
    day = date.timetuple().tm_yday
    full = date.month == 9 and date.day <= 25
    entry = {'date': date.isoformat(), 'sector': 'Full disk' if full else 'CONUS', 'bands': {}}
    for band, (title, cmap, vmin, vmax, unit) in specs.items():
        pattern = f'*MCMIPF*2022{day:03d}18*.nc' if full else f'*CMIPC-M6C{band}*2022{day:03d}18*.nc'
        paths = sorted(RAW.glob(pattern))
        if len(paths) != 1:
            raise RuntimeError(f'Expected exactly one file for {date} C{band}: {paths}')
        path = paths[0]
        with netCDF4.Dataset(path) as ds:
            var = ds.variables[f'CMI_C{band}' if full else 'CMI']
            x, y = ds.variables['x'][:], ds.variables['y'][:]
            xi = np.flatnonzero((x >= extent[0]) & (x <= extent[1]))
            yi = np.flatnonzero((y >= extent[2]) & (y <= extent[3]))
            # C02 CONUS is 0.5 km; retain roughly 2 km sampling for web images.
            stride = 4 if band == '02' and not full else 1
            xs = slice(int(xi[0]), int(xi[-1])+1, stride)
            ys = slice(int(yi[0]), int(yi[-1])+1, stride)
            xcrop, ycrop = x[xs], y[ys]
            values = np.ma.asarray(var[ys, xs])
            quality_name = f'DQF_C{band}' if full else 'DQF'
            if quality_name in ds.variables:
                values = np.ma.masked_where(ds.variables[quality_name][ys, xs] != 0, values)
            fig, ax = plt.subplots(figsize=(7.0, 5.2), constrained_layout=True)
            ax.set_facecolor('#87949a')
            im = ax.imshow(values, origin='upper', extent=(xcrop[0], xcrop[-1], ycrop[-1], ycrop[0]), cmap=cmap, vmin=vmin, vmax=vmax, interpolation='nearest')
            coastline(ax)
            point = tracks.get(date.strftime('%Y%m%d'))
            if point:
                tx, ty = proj(*point)
                ax.scatter([tx/height], [ty/height], marker='+', s=65, color='#ffb526', linewidths=1.6, zorder=5)
            ax.set_xlim(extent[:2]); ax.set_ylim(extent[2:])
            ax.set_xticks([]); ax.set_yticks([])
            fig.colorbar(im, ax=ax, fraction=.04, pad=.02, label=unit)
            out = f'{date.isoformat()}_C{band}.png'
            fig.savefig(OUT / out, dpi=110)
            plt.close(fig)
            stamp = path.name.split('_s')[1][:13]
            scan = dt.datetime.strptime(stamp, '%Y%j%H%M%S').replace(tzinfo=dt.timezone.utc)
            entry['bands'][band] = {'image': f'frames/ian_compare/{out}', 'scanStart': scan.isoformat(), 'source': f'https://noaa-goes16.s3.amazonaws.com/{"ABI-L2-MCMIPF" if full else "ABI-L2-CMIPC"}/2022/{day:03d}/18/{path.name}'}
        print(date, band, flush=True)
    manifest.append(entry)
if start == 0 and end == 9:
    (OUT / 'manifest.json').write_text(json.dumps(manifest, indent=2) + '\n')
