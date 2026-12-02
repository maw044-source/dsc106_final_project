"""Fetch daily GOES-16 ABI observations of Ian from NOAA's public S3 bucket."""
import concurrent.futures
import datetime
import pathlib
import subprocess
import xml.etree.ElementTree as ET

ROOT = pathlib.Path('/tmp/ian_goes_raw')
ROOT.mkdir(exist_ok=True)
BASE = 'https://noaa-goes16.s3.amazonaws.com/'

def fetch(item):
    date, band = item
    day = date.timetuple().tm_yday
    prefix = (f'ABI-L2-MCMIPF/2022/{day:03d}/18/OR_ABI-L2-MCMIPF-M6'
              if band == 'multi' else f'ABI-L2-CMIPC/2022/{day:03d}/18/OR_ABI-L2-CMIPC-M6C{band}')
    listing = subprocess.check_output(['curl', '-fsSL', '--retry', '2', BASE + '?list-type=2&max-keys=1&prefix=' + prefix])
    key = ET.fromstring(listing).find('.//{*}Contents/{*}Key')
    if key is None:
        return f'MISSING {date} band {band}'
    target = ROOT / pathlib.Path(key.text).name
    if not target.exists():
        partial = target.with_suffix('.nc.part')
        subprocess.run(['curl', '-fsSL', '--retry', '2', BASE + key.text, '-o', str(partial)], check=True)
        partial.replace(target)
    return f'OK {target.name}'

if __name__ == '__main__':
    dates = [datetime.date(2022, 9, 23) + datetime.timedelta(days=i) for i in range(9)]
    items = [(date, 'multi') if date.day <= 25 and date.month == 9 else (date, band)
             for date in dates for band in (('multi',) if date.month == 9 and date.day <= 25 else ('02', '08', '13'))]
    with concurrent.futures.ThreadPoolExecutor(max_workers=8) as pool:
        for result in pool.map(fetch, items):
            print(result, flush=True)
