"""Shared presentation for GOES comparison maps."""
import matplotlib.pyplot as plt
import numpy as np

BACKGROUND = '#eaf1f1'
MISSING = '#aab8b9'

def draw_map(values, xcrop, ycrop, extent, cmap, vmin, vmax, label, coast, proj, height, point):
    fig = plt.figure(figsize=(7, 5.2), facecolor=BACKGROUND)
    ax = fig.add_axes([.025, .20, .95, .77], facecolor=MISSING)
    colormap = plt.get_cmap(cmap).copy()
    colormap.set_bad(MISSING)
    im = ax.imshow(values, origin='upper', extent=(xcrop[0], xcrop[-1], ycrop[-1], ycrop[0]), cmap=colormap, vmin=vmin, vmax=vmax, interpolation='nearest')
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
                ax.plot(x, y, color='#95e0e4', linewidth=.55, alpha=.9)
    if point:
        tx, ty = proj(*point)
        ax.scatter([tx/height], [ty/height], marker='+', s=85, color='#ffa928', linewidths=2, zorder=5)
    ax.set_xlim(extent[:2]); ax.set_ylim(extent[2:])
    ax.set_xticks([]); ax.set_yticks([])
    for spine in ax.spines.values():
        spine.set_color('#b6c9c9'); spine.set_linewidth(.65)
    cax = fig.add_axes([.18, .105, .64, .025])
    bar = fig.colorbar(im, cax=cax, orientation='horizontal', extend='both')
    bar.outline.set_visible(False)
    bar.ax.tick_params(labelsize=8, colors='#405b65', length=2, pad=3)
    bar.set_label(label, fontsize=9, color='#304b56', labelpad=4)
    return fig
