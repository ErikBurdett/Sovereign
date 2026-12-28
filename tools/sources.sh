#!/usr/bin/env bash
# Optional. Normal builds use the imported assets already in the repository.
set -eu
cd "$(dirname "$0")/.."
mkdir -p .local-data
fetch() {
  if [[ ! -f ".local-data/$1" ]]; then
    curl -fsSL --retry 2 "$2" -o ".local-data/$1"
  fi
}
ne=https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson
nasa=https://assets.science.nasa.gov/content/dam/science/esd/eo/images
fetch admin1.zip "https://naturalearth.s3.amazonaws.com/10m_cultural/ne_10m_admin_1_states_provinces.zip"
fetch admin_0_countries.json "$ne/ne_50m_admin_0_countries.geojson"
fetch populated_places_simple.json "$ne/ne_50m_populated_places_simple.geojson"
fetch day.jpg "$nasa/bmng/bmng-topography-bathymetry/july/world.topo.bathy.200407.3x21600x10800.jpg"
fetch night.jpg "$nasa/imagerecords/144000/144898/BlackMarble_2016_3km.jpg"
grep '  .local-data/' art/manifest.sha256 | sha256sum -c -
node tools/maps.mjs
uv run --no-project --with shapely==2.2.0 --with pyshp==3.2.0 python tools/provinces.py
node tools/texture.mjs
