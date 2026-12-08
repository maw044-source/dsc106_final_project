# DSC 106 final project

website link: https://maw044-source.github.io/dsc106_final_project/

## Satellite comparison data

For a step-by-step, runnable explanation of how the comparison images were
created, see `notebooks/hurricane_ian_satellite_comparison.ipynb`. It defaults
to a two-channel example and writes to a temporary directory.

The comparison contains one GOES-16 ABI observation per day around 18:00 UTC,
from September 23 through October 1, 2022. C02 shows reflectance; C08 and C13
show brightness temperature in kelvin. The full-disk MCMIP product is used
throughout to include the Caribbean. The same scan-angle bounds and
per-channel color scales are used for every image. Gray areas indicate
missing or quality-filtered data.
The orange cross is the NHC best-track location at 18:00 UTC, not an exact
satellite-time estimate; October 1 has no corresponding 18:00 track point.

The original NOAA file URLs and scan start timestamps are recorded in
`frames/ian_compare/manifest.json`. The images are derived from NOAA GOES-16
data; cyan borders come from Natural Earth's 1:110m country polygons. To
regenerate them, install Python packages `netCDF4`, `cftime`, `certifi`,
`numpy`, `matplotlib`, and `pyproj`, run `python scripts/fetch_ian_data.py`,
download [Natural Earth country polygons](https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_110m_admin_0_countries.geojson)
to `/tmp/ian_coast.geojson`, and run `python scripts/render_ian_frames.py`.
Raw files are stored under `/tmp/ian_goes_raw`, not in the repository.

The comparison also offers cloud-top temperature (ACHTF), sea-surface
temperature (SSTF), and total precipitable water (TPWF). These are full-disk
18 UTC products, rendered with the same geographic bounds and map overlays as
the channels. Each product uses a fixed color scale across dates and only
pixels with a quality flag of zero. Gray denotes unavailable or filtered
pixels. The SST scan lasts approximately one hour, unlike the roughly
ten-minute full-disk scans of the other two products. The per-image source
and scan start are recorded in the same manifest.

To regenerate the derived-product frames, run
`python scripts/fetch_ian_products.py` and then
`python scripts/render_ian_products.py` with the dependencies and Natural
Earth file described above. Raw products are kept in `/tmp/ian_goes_products`.
