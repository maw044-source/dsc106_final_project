"""Download daily 18 UTC GOES-16 derived products used by the comparison."""
import concurrent.futures
import datetime as dt
from pathlib import Path
import subprocess
import xml.etree.ElementTree as ET

BASE = 'https://noaa-goes16.s3.amazonaws.com/'
RAW = Path('/tmp/ian_goes_products')
RAW.mkdir(parents=True, exist_ok=True)

def fetch(item):
    date, product = item
    day = date.timetuple().tm_yday
    prefix = f'{product}/2022/{day:03d}/18/'
    listing = subprocess.check_output(['curl', '-fsSL', '--retry', '2', BASE + '?list-type=2&max-keys=1&prefix=' + prefix])
    key = ET.fromstring(listing).find('.//{*}Contents/{*}Key')
    if key is None:
        raise RuntimeError(f'No data for {date}: {product}')
    target = RAW / Path(key.text).name
    if not target.exists():
        partial = target.with_suffix('.nc.part')
        subprocess.run(['curl', '-fsSL', '--retry', '2', BASE + key.text, '-o', str(partial)], check=True)
        partial.replace(target)
    return str(target)

if __name__ == '__main__':
    dates = [dt.date(2022, 9, 23) + dt.timedelta(days=i) for i in range(9)]
    items = [(date, product) for date in dates for product in ('ABI-L2-ACHTF', 'ABI-L2-SSTF', 'ABI-L2-TPWF')]
    with concurrent.futures.ThreadPoolExecutor(max_workers=6) as pool:
        for result in pool.map(fetch, items):
            print(result, flush=True)
