# DSC 106 final project

## Satellite comparison data

For a step-by-step, runnable explanation of how the comparison images were
created, see `notebooks/hurricane_ian_satellite_comparison.ipynb`. It defaults
to a two-channel example and writes to a temporary directory.

The comparison contains one GOES-16 ABI observation per day around 18:00 UTC,
from September 23 through October 1, 2022. C02 shows reflectance; C08 and C13
show brightness temperature in kelvin. The first three days use the full-disk
MCMIP product to include the Caribbean; later days use the CONUS CMIP product.
The same scan-angle bounds and per-channel color scales are used for every
image. Gray areas can indicate missing data or areas outside the CONUS sector.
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
