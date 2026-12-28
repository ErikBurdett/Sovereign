# Sovereign · credits and licenses

Developed by Dharma Web Solutions. Erik Burdett is the lead developer. The original game code is available under the [MIT license](LICENSE). The data, artwork, fonts and other third-party materials retain their own terms.

See [the full package notices](THIRD_PARTY_NOTICES.txt) for exact versions, copyright holders and license texts, including the flags and tactical symbols stored in this repository. The [licenses page](https://erikburdett.github.io/Sovereign/licenses.html) is also available as `licenses.html` in the offline ZIP.

## Scenario data

- [CIA World Factbook](https://github.com/factbook/factbook.json/tree/144d6977b2b01ac1cbd220de754c0a005616760b), public-domain country profiles via the [CC0 JSON archive](https://github.com/factbook/factbook.json/blob/144d6977b2b01ac1cbd220de754c0a005616760b/LICENSE.md). The offline game derives approximate national service totals, branch indicators, industry and crop weights, electricity shares and fixed broadband rates. Dates vary by field. Country estimates can include security services, authorized strength or official claims. No endorsement is implied.
- The [scenario importer](https://github.com/ErikBurdett/Sovereign/blob/main/tools/personnel.py) records source paths and uses midpoints of ranges. The game invents formation counts, role mixes, provincial posts, resource locations, technology discounts and combat effects. These describe gameplay and do not identify actual military locations or capabilities.

- The European Space Agency describes [Sentinel-2 multispectral imaging](https://www.esa.int/articles/about-us/directorates/earth-observation-programmes/copernicus/sentinel-2/instrument) and [Sentinel-1 radar](https://esoc.esa.int/content/sentinel-1a). These descriptions inspired research names. Coverage, concealment, costs and battle effects are fictional. No spacecraft imagery or real deployment information is included in this feature.

## Map and interface

- [NASA Earth Observatory](https://science.nasa.gov/earth/earth-observatory/blue-marble-next-generation/base-topography-bathymetry/) · Blue Marble Next Generation with topography and bathymetry, July 2004. Reto Stöckli, NASA Earth Observatory.
- [NASA Earth Observatory](https://science.nasa.gov/earth/earth-observatory/earth-at-night/maps/) · Black Marble 2016, 3 km color composite. NASA Earth Observatory images by Joshua Stevens, using Suomi NPP VIIRS data from Miguel Román, NASA GSFC. Both imagery products were reduced to 8192 × 4096 for the globe. The depicted date belongs to the simulation.
- Made with [Natural Earth](https://www.naturalearthdata.com/about/terms-of-use/). The public-domain [1:50m country and populated place vectors](https://github.com/nvkelso/natural-earth-vector/tree/master/geojson) provide geographic outlines and place names. Boundaries, disputed areas, routes, seats of government and omissions are abstractions for a fictional game. No endorsement is implied.
- [Natural Earth Admin 1](https://www.naturalearthdata.com/downloads/10m-cultural-vectors/10m-admin-1-states-provinces/) supplies the public-domain state, province and prefecture polygons. This build uses the 1:10m, version 5.1.1 edition. Some borders and names are historical or disputed. We simplified the outlines and modeled Saguia el-Hamra and Río de Oro as two historical regions in place of the single Western Sahara polygon. These game boundaries imply no position on sovereignty.
- See [NASA’s media usage guidelines](https://www.nasa.gov/nasa-brand-center/images-and-media/) for reuse of the imagery. NASA does not endorse this game.
- The interface takes design cues from [Cuba Sitrep](https://cubasitrep.com/). The orbital horizon, navigation and report placement inspired the composition. No site code, map tiles, reports or game assets from commercial strategy titles are bundled.
- EU01 is a Blender study made here from NASA imagery. The built-in image model produced the separate lighting target from this view. The journal distinguishes it from the Chromium captures. The playable globe uses geographic textures, programmatic light and vector overlays.
