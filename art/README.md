# Atlas review · December 27, 2026

The playable space is an Earth globe. One scene unit equals a 6,371 km radius. The player is the orbiting map camera. There is no character or ground-level scene in this campaign.

## Source and reuse

The local Blender Art Factory modern-warfare pack contains thirteen equipment and character assets. None covers a georeferenced Earth. The existing project libraries had no matching global satellite textures. This project uses a UV sphere for layout, imported public geography and existing icon and flag libraries. It creates no custom character, equipment or building models. The HUD and combat counters are browser graphics.

| ID | Editable source and scale | Use and review |
| --- | --- | --- |
| atlas | [Blender layout generator](../tools/blockout.py), origin at the center of Earth, north on +Z | [EU01](eu01.png) establishes the player's view. The browser projects the same sphere mathematically. |
| earth-day and earth-night | [Source importer](../tools/sources.sh) and [texture recipe](../tools/texture.mjs), equirectangular, 8192 × 4096 | NASA imagery. Browser-tested in daylight and twilight. The small-scale lighting softens at high zoom. |
| borders | [Geographic conversion](../tools/maps.mjs) and [scenario](../src/modern.js), degrees of longitude and latitude | Natural Earth administrative outlines. Check the [territory panel](../evidence/switzerland.jpg). The route graph intentionally removes movement across distant enclaves. |
| eu01-concept | [Built-in image model study](eu01-concept.png) from [EU01](eu01.png) with the [saved edit prompt](eu01-prompt.txt) | Lighting target only. Spain and Britain have richer light networks in the study. Runtime city lights follow NASA data. Stylized political colors take precedence in the campaign. |

Credits and licensing are in [CREDITS.md](../CREDITS.md). The [SHA-256 manifest](manifest.sha256) records source and derivative identities. No duplicates were found. The original NASA and Natural Earth observations are retained under the ignored local data directory. Geographic materials are bundled in the game. The camera study and paintings are journal media.

## Camera pairs

The [transform list](cameras.json) records center, elevation, pitch, matrix, lens and aspect at 1440 × 900. The same camera IDs can be opened with a URL query such as `index.html?view=eu02`. This changes the view only.

| ID | Layout | Chromium | Observation |
| --- | --- | --- | --- |
| EU01 | [Opening](eu01.png) | [Opening](../evidence/opening.jpg) | The English Channel, Alpine arc and French coast agree. Counter labels and the blue rim stay distinct at the starting scale. |
| EU02 | [Wide](eu02.png) | [Wide](../evidence/eu02.jpg) | Scandinavia and the central European corridor remain in frame. Small territories need zoom or search. |
| EU03 | [Paris](eu03.png) | [Paris](../evidence/eu03.jpg) | Paris sits at screen center. Extra garrisons become visible. Northern counters crowd the limb. |

Run `blender --background --factory-startup --python-exit-code 1 --python tools/blockout.py` from the root to recreate the layout. Run `node tools/route.mjs` to repeat the camera sweep and 36-step pan east and back. These regeneration commands update their respective captures. Review first if preserving the baseline.

The [initial](../evidence/route-initial.json) and [revised](../evidence/route.json) pans used software WebGL in Chromium. After five warm-up samples, median frame interval changed from 50.0 to 16.7 ms and p95 from 50.1 to 33.4 ms. During camera motion the terrain draws at 0.65 pixels per CSS pixel. After 140 ms of rest it returns to normal. Borders and labels keep their full resolution. The 31 samples give a comparison for this route only. Hardware GPU timing, device memory and sustained touch behavior still need measurement.

## SIGINT overlay review · v0.7

The atlas scene, political outlines and EU01–EU03 transforms remain unchanged. These additions are browser HUD graphics connected to the existing projected map. The contact rings use the territory anchors and the existing coastal endpoints for long crossings. The tactical camera fits both endpoints to the usable area between the controls. Track positions represent the game’s territory-level forces.

The installed Lucide radar, plane and ship icons and local flags are reused. The missing ground symbology comes from [milsymbol](https://github.com/spatialillusions/milsymbol) 3.0.7 under MIT. [The generator](../tools/symbols.mjs) validates one symbol for each affiliation and embeds five vector images in [the local atlas](../assets/symbols.json). The game reuses those images on Canvas and in the interactive roster. The symbol library runs only during the build. No new meshes or imagery were required.

Compare the original camera pairs above with the new browser captures for [EU01](../evidence/signals/eu01.jpg), [EU02](../evidence/signals/eu02.jpg) and [EU03](../evidence/signals/eu03.jpg). The [contact](../evidence/signals/contact.jpg) and [final positions](../evidence/signals/positions.jpg) show the same front before and after a deployment. The [phone layout](../evidence/signals/phone.jpg) places both groups above the order sheet. A compact layout and the roster handle crowding. Placement can hide less important labels in dense regions.

A 36-step pan east and back from EU03 ended at 48.86°N, 2.35°E in both builds. [v0.6](../evidence/signals/route-v06.json) measured 33.3 ms median and 66.7 ms p95. [v0.7](../evidence/signals/route.json) measured 33.4 ms median and 50.0 ms p95. Both used 31 post-warmup samples in Chromium with software WebGL. These short runs measure map motion locally. They do not establish hardware frame rates or a general speedup. Use `node tools/route.mjs evidence/<new-directory>` to retain the original captures.

## Activity filters and joint invasions · v0.8

The orbital cameras and terrain remain unchanged. Compare the recorded campaign views at [EU01](../evidence/flows/eu01.jpg), [EU02](../evidence/flows/eu02.jpg) and [EU03](../evidence/flows/eu03.jpg) with the corresponding v0.7 frames. The default dotted links show the neighbors France can contact. The filters and their counts sit above the map controls. The [war view](../evidence/flows/routes.jpg) and [joint attack](../evidence/flows/invasion.jpg) use the same map with different campaign states.

These are HUD graphics. The existing TopoJSON mesh supplies shared land borders. Three.js supplies the spherical interpolation, and the existing projection places the curves on Canvas. Lucide supplies the category glyphs. The roster and replay reuse the local flags and unit symbol atlas for every column. This change required no new scene geometry, textures or third-party assets.

The [36-step pan](../evidence/flows/route.json) returned to 48.86°N, 2.35°E. The median was 33.3 ms and p95 was 50.0 ms across 31 software WebGL frames, similar to v0.7. This route measures the opening position. It does not cover a crowded late-game archive or physical phone performance.

## Division lights and technology tree · v0.9

The [EU01](../evidence/beacons/eu01.jpg), [EU02](../evidence/beacons/eu02.jpg) and [EU03](../evidence/beacons/eu03.jpg) browser captures reuse the Blender layout, saved cameras, lighting study, flags and NASA imagery listed above. The shader adds a faint five-degree graticule over water and increases contrast between the ocean, city lights and coastlines. Compare with [the earlier EU01](../evidence/flows/eu01.jpg). The new blue rings around the larger lights identify the player’s infantry. The horizon and perspective still match. In EU03 some southern lights fall outside the usable frame. Country counts and the paged SIGINT roster remain available.

All additions are projected map and interface graphics. The build uses the installed Three.js triangulator and the existing TopoJSON polygons to place candidate points inside each territory. The algorithm favors points away from borders and spreads them out. It uses a private seed. The browser skips points under counters and labels and gives priority to friendly forces. The political borders and readable interface take priority over showing every dot in Luxembourg or other small territories.

The existing milsymbol generator validates a six-role set for each known affiliation. The single unknown symbol stays generic. The [live column](../evidence/beacons/column.jpg) and [flat map](../evidence/beacons/flat.jpg) use the same colors. Selected tracks and moving lights reference the recorded IDs. The library and imagery required no new downloads, meshes, licenses or outside processing.

The [36-step pan](../evidence/beacons/route.json) returned to 48.86°N, 2.35°E. On software WebGL the median was 33.3 ms and p95 was 33.4 ms over 31 frames after warmup. The v0.8 route measured 33.3 and 50.0 ms respectively. A single short run cannot establish a speedup or predict performance in a late campaign on a phone.

## Campaign review and game showcase · v0.10

The [world review](../evidence/review/leaders.jpg) uses the same night texture, country outlines and colors in a flat projection. Compare the [first battle](../evidence/review/battle.jpg) with its [phone layout](../evidence/review/phone.jpg). Markers represent territory engagements. Their positions are illustrative.

The [desktop](../evidence/showcase/home-1440.jpg) and [phone](../evidence/showcase/home-390.jpg) home pages use captures from the playable opening globe. [Capture settings](../evidence/showcase/views.json) record the same opening elevation of 0.29 Earth radii used in the game. Run `node tools/showcase.mjs` after building to regenerate the three backgrounds. It selects each starting power in a disposable profile and hides the control panels. The planet and unit overlays are rendered in the browser. No additional meshes or third-party artwork were needed.

The instrument overlap check covers the update banner at [EU01](../evidence/review/eu01.jpg), [EU02](../evidence/review/eu02.jpg) and [EU03](../evidence/review/eu03.jpg). The [36-step camera sweep](../evidence/review/route.json) returned to the original location. A run alongside other browser tests saw substantial frame time spikes. Measure on the target device before drawing conclusions about performance.

## Independent nations · v0.11

The [EU01](../evidence/nations/eu01.jpg), [EU02](../evidence/nations/eu02.jpg) and [EU03](../evidence/nations/eu03.jpg) views keep the same projection, terrain and night lights. Independent nations use distinct fills and subdued borders. The existing 20 national colors stay fixed. The palette favors contrast across borders. Compare [Belgium](../evidence/nations/belgium.jpg) and [Fiji](../evidence/nations/fiji.jpg). On small islands, names and counters still occupy much of the territory.

The [country picker](../evidence/nations/picker.jpg) reuses the review map's Natural Earth geometry for a small locator. The refreshed home page uses [these opening positions](../evidence/nations/views.json). The capture script defaults to this release's directory and accepts another folder for future revisions. The [camera sweep](../evidence/nations/route.json) returned to the original location without instrument overlap. The software renderer recorded a 33.3 ms median with some slower frames.

## First launch · v0.12

The [new campaign screen](../evidence/first/welcome.jpg) uses the existing [France globe capture](../evidence/nations/FRA.jpg) as its backdrop while the player chooses a country. The desktop locator reuses the Natural Earth paths. The [phone view](../evidence/first/suva.jpg) keeps the route counts and play button visible. The campaign map starts at the selected capital. [Returning to Belgium](../evidence/first/resume.jpg) shows the saved campaign.

Checked the original camera positions at [EU01](../evidence/first/eu01.jpg), [EU02](../evidence/first/eu02.jpg) and [EU03](../evidence/first/eu03.jpg) after confirming the France opening. The [camera sweep](../evidence/first/route.json) returned to Paris and recorded a 33.3 ms median frame time in software WebGL.

## Border formations · v0.13

Compared [EU01](../evidence/fronts/eu01.jpg), [EU02](../evidence/fronts/eu02.jpg) and [EU03](../evidence/fronts/eu03.jpg) with the v0.12 views above. The original camera transforms, Earth textures and borders are unchanged. The French lights now form short ranks near Paris. After [the first strike](../evidence/fronts/front.jpg), the same twelve tracks face eleven across the Franco-German border. Each side uses the shared Natural Earth line and checks marker positions against its own visible territory. Coastlines and labels can leave gaps. The roster remains available in SIGINT.

The [pan test](../evidence/fronts/route.json) returned to Paris with no lights over the instruments in any fixed view. Software WebGL recorded a 33.4 ms median frame and 66.7 ms at the 95th percentile. The [phone forecast](../evidence/fronts/phone.jpg) uses the same controls and artwork as [desktop](../evidence/fronts/forecast.jpg). Closing the mission panel on a phone now frames the [border above the player controls](../evidence/fronts/phone-front.jpg). These views use the existing map, flags, icons and division lights.

## Privacy controls · v0.13.1

The [phone menu](../evidence/privacy/menu.jpg) and [saved data dialog](../evidence/privacy/controls.jpg) use the existing campaign interface. The [privacy view](../evidence/privacy/privacy.jpg) and [terms view](../evidence/privacy/terms.jpg) use the same dark background and high-contrast links. The policy pages are static and use system fonts offline. There are no changes to the globe, light placement or camera transforms.

## Long campaigns · v0.14.0

The new [setup](../evidence/duration/setup.jpg) and [phone](../evidence/duration/phone.jpg) views show the campaign length control. Compare the [live map in July 2059](../evidence/duration/late.jpg) with the [final review in April 2060](../evidence/duration/review.jpg). The captures use the existing globe, camera and division art. This revision changes the interface and simulation without changing terrain, materials or map assets.

## Provincial command · v0.15.0

The new [provincial map](../evidence/provinces/france.jpg) uses simplified geographic polygons. [Moving troops](../evidence/provinces/march.jpg) and [targeting Hainaut](../evidence/provinces/front.jpg) use the same underlying boundary data as the selected country's interior lines on the globe. The [states view](../evidence/provinces/states.jpg) shows a narrow viewport. No terrain or models changed.

Compared the existing camera set at [EU01](../evidence/provinces/eu01.jpg), [EU02](../evidence/provinces/eu02.jpg) and [EU03](../evidence/provinces/eu03.jpg). The [pan test](../evidence/provinces/route.json) returned to Paris with no division lights covering the instruments. Median frame time was 33.3 ms in software WebGL. Provincial lines clip to the strategic coastline. The detailed atlas uses a finer outline and can show small islands omitted at globe scale.

## Provincial resources and orders · v0.16.0

The [global view](../evidence/resources/globe.jpg) reuses the existing terrain, materials, camera and division symbols. Provincial outlines and garrison lights follow the same atlas as the [resource layer](../evidence/resources/materials.jpg). Compare the full [orders forecast](../evidence/resources/orders.jpg) and the compact [phone controls](../evidence/resources/production-phone.jpg). Site locations and army posts are simulated.

The three existing views at [EU01](../evidence/resources/eu01.jpg), [EU02](../evidence/resources/eu02.jpg) and [EU03](../evidence/resources/eu03.jpg) kept division lights clear of the instruments. The [pan test](../evidence/resources/route.json) returned to Paris with a 33.4 ms median frame time and 50.1 ms at the 95th percentile in software WebGL. Cached polygon vertices reduce repeat work. The globe hides crowded lights, so use the provincial list to inspect every post.

## Provincial intelligence and campaign updates · v0.17.0

Compare the [public map](../evidence/intel/no-imagery.jpg), [screened provinces](../evidence/intel/screen.jpg), [phone controls](../evidence/intel/phone.jpg) and [priority selection](../evidence/intel/priorities.jpg). The Intel layer reuses the provincial paths, garrison symbols and cameras. The [new banner](../evidence/intel/update.jpg) shifts the instruments down while leaving the globe in place.

The existing [EU01](../evidence/intel/eu01.jpg), [EU02](../evidence/intel/eu02.jpg) and [EU03](../evidence/intel/eu03.jpg) cameras kept friendly lights clear of the instruments. The [software WebGL pan](../evidence/intel/route.json) returned to Paris with a 33.4 ms median and 83.3 ms at the 95th percentile. Distant provincial lines can merge at world scale. Use the atlas to select small areas precisely.

## Provincial battle plans · v0.18.0

The [two-front attack](../evidence/plans/pincer.jpg) uses the existing atlas outlines, unit labels, national anchors and interface icons. Dashed lines connect each origin to its chosen entry. Stripes mark potential gains. Compare the [390 × 844 controls](../evidence/plans/phone.jpg), [resolved positions](../evidence/plans/result.jpg) and [history](../evidence/plans/history.jpg) from the same prepared campaign. The grant example uses the existing geography of [Guadeloupe](../evidence/plans/grant.jpg).

The [EU01](../evidence/plans/eu01.jpg), [EU02](../evidence/plans/eu02.jpg) and [EU03](../evidence/plans/eu03.jpg) cameras retained the opening framing and clearances. The [31-sample software WebGL pan](../evidence/plans/route.json) measured 49.9 ms median frame time and 66.7 ms at the 95th percentile. Physical phone performance is unmeasured.

## Readiness and island supply · v0.19.0

The [home defense alert](../evidence/readiness/alert.jpg) opens the [occupied provinces](../evidence/readiness/defense.jpg) on the existing atlas. The two [desktop](../evidence/readiness/rotate.jpg) and [phone](../evidence/readiness/phone.jpg) views show the same front after one attack. Compare the [Fiji treaty](../evidence/readiness/treaty.jpg) with its [supply route](../evidence/readiness/ferry.jpg). These views reuse the current icons, map and supply renderer.

The fixed [EU01](../evidence/readiness/eu01.jpg), [EU02](../evidence/readiness/eu02.jpg) and [EU03](../evidence/readiness/eu03.jpg) views preserved camera framing and clearance. The [software WebGL pan](../evidence/readiness/route.json) recorded 31 samples at 49.9 ms median and 50.1 ms 95th percentile frame time. Phone views use browser emulation.
