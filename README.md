# Sovereign

Sovereign is a single-player, turn-based strategy game for a browser. Campaigns start in January 2027. Public data informs the opening forces and research advantages. Campaign events, unit locations and economic effects are fictional.

[**Play now**](https://erikburdett.github.io/Sovereign/play.html) · [Game and journal](https://erikburdett.github.io/Sovereign/) · [Offline ZIP](https://github.com/ErikBurdett/Sovereign/releases/download/v0.19.0/Sovereign-v0.19.0.zip) · [Contribution guide](CONTRIBUTING.md)

[![The opening map of Western Europe in Sovereign](evidence/nations/home-1440.jpg)](https://erikburdett.github.io/Sovereign/)

Developed by **Dharma Web Solutions**. **Erik Burdett** is the lead developer. The original code is available under the [MIT license](LICENSE). Keep its copyright and license notice when redistributing it. See [map and imagery credits](CREDITS.md), [third-party notices](THIRD_PARTY_NOTICES.txt) and the [online license page](https://erikburdett.github.io/Sovereign/licenses.html).

Download the [latest release](https://github.com/ErikBurdett/Sovereign/releases/latest), extract the ZIP and open `index.html`. Keep all eight files together. Open `licenses.html` or choose **Campaign menu → MIT license and credits** to see the terms offline. No server, sign-in, API key or environment variables are required to play. To receive updates, sign in on GitHub and select **Watch → Custom → Releases → Apply** on this repository. Change your choices there at any time.

[Privacy policy](https://erikburdett.github.io/Sovereign/privacy.html) · [Terms of use](https://erikburdett.github.io/Sovereign/terms.html) · [Security and private reporting](SECURITY.md)

You can read both policies before your first game, in the campaign menu or at the foot of the development journal. Offline, open `privacy.html` and `terms.html` in the same directory as the game. Use **Campaign menu → Manage saved data** to remove the local autosave, checkpoint, update recovery copy, filters and campaign archive. Close other game tabs first. Removal requires typing **DELETE** and confirming. Keep private details out of commands. Exported logs may include your commands and cannot restore a campaign.

## Updating an existing campaign

On the [hosted play screen](https://erikburdett.github.io/Sovereign/play.html), refresh an older tab once to get the updater. Open the [top banner](evidence/intel/update.jpg) or **Campaign menu → Game updates**. Choose **Update my save** to keep your position and research, or **New game (recommended)** for the current opening balance. You can cancel the new game before confirming a nation. You do not need to download a ZIP or upload your save.

Keep the same browser profile and site address. Close other game tabs first. The game checks a small version file at launch, every 15 minutes while visible and on return if due. A newer build reloads in place. The game validates and migrates compatible data when opening a save. The updater records the current release and keeps a separate local recovery copy of that campaign. Choose **Recover** in Game updates to restore it. Each update replaces that recovery copy. Your manual checkpoint stays separate. Offline files use the bundled game version.

## First campaign

The official play screen asks about optional Google Analytics. Choose **Play without analytics** or **Allow analytics** to access the full game. A browser privacy signal automatically keeps analytics off. The offline ZIP skips this choice.

On your first game, [New campaign](evidence/resources/reality.jpg) opens automatically. Choose any of 177 nations, set **Difficulty** to Relaxed, Standard, Veteran or Close(r) to Reality, choose a **Turn limit**, then press **Play as**. France, Standard and world seed 2027 are preselected for the opening below. No campaign is saved until you press Play.

Use the same mode, difficulty, nation and **World seed** to repeat the starting garrisons. Enter a number from 0 to 4294967295 or select the circular arrows to roll a seed. The gear menu shows the original seed for games created in v0.12 and later.

Returning players resume their autosave automatically. Select **Your nation** or **Campaign menu → New campaign** to start over. If the autosave is missing or unreadable and you have a checkpoint, the opening screen offers to load it.

Drag or use arrow keys to move, pinch or scroll to zoom, and press `/` to find a country or capital. The crosshair returns to your seat of government. Select **2D** for a flat atlas. The layers button controls daylight, routes, labels and the strength, economy, supply and relations overlays. Press `?` for the guide.

Search the [nation picker](evidence/nations/picker.jpg) by country, capital or three-letter code. Choose a region or check **Minor nations only** for the 157 additional starts. You can also click a territory and choose **New campaign as…**. Review the capital, routes and difficulty, then select **Play as**. Starting a campaign replaces your autosave and keeps your manual checkpoint.

A major start faces 19 AI rivals. A minor start activates your nation alongside all 20 original AI powers. The other independent nations keep their garrisons. They each have a unique political color and a lighter border until they join a power. An occupied country adopts its owner's color. Use the ownership label and flag when colors look similar.

[Belgium](evidence/nations/belgium.jpg) has four land borders. Search for **Suva** to start in [Fiji](evidence/nations/fiji.jpg), with three sea routes. Lesotho has one neighbor, South Africa. When a nation has only one exit, the second regional objective lies beyond its immediate neighbor.

## Provincial command

New players start with **Provinces** selected. Choose **Classic** for the original country-level battles. Autosaves and checkpoints through v0.15 automatically gain provinces on load. Troops, research, installations, orders and the turn survive. Established provincial posts are kept. A Classic campaign created in v0.16 keeps its choice and can opt in via the Provinces button.

Open [Issue orders](evidence/resources/orders.jpg) to see the forecast and jump to the next relevant research card. Territorial changes and discoveries affect your next refresh. Unused orders expire. Loading a save keeps your remaining orders, even if you already spent them all.

- Provincial play starts at four orders per turn. Each of 25, 100, 300 and 800 controlled provinces adds one. A foothold counts for its occupier. Belgium opens with four orders, Japan with five and France with six.
- Joint logistics, Automation and Machine command each add one. Their individual bonuses rise to two at 50, 150 and 450 provinces respectively. Fully researched empires top out at 14. Each attacking origin still costs an order.
- Relaxed rivals use half the additional capacity above three, rounded down, on top of their usual one action. Standard rivals plan one fewer than the full allowance. Veteran rivals can spend it all. Classic keeps three base orders and one per discovery.

Open [Provinces](evidence/provinces/france.jpg) or press **P**. The map holds 4,271 states, prefectures, departments and other regions across all 177 playable countries. Pick a province directly or use the list to center a small island. Drag to pan, use the wheel or zoom buttons and select the crosshair to reset.

### Satellites and provincial intelligence

All borders, province names and territorial control stay public. Your own stationed divisions are visible immediately. Other armies remain hidden in provincial campaigns, including neighbors, until you learn **Orbital imaging**. Press **P → Intel** for a country's coverage or choose **Intel** under map layers. Gray means no imagery. Green shows observed areas. Purple indicates screened garrisons and local facilities. A masked country has no exact national count or battle forecast. Historical combat reports still describe the engagement. Local admin inspection remains available for testing.

- Field camouflage, Emission control and Adaptive camouflage screen 25%, 50% and 75% of each country's unoccupied provinces, rounded up. Choose **Prioritize** on a friendly province for free. Remaining slots favor headquarters, garrisons and facilities. A screened front gains 15% defense against an attacker unable to penetrate it.
- Multispectral imaging removes one tier and Radar imaging removes two. Once you have satellites, allied intelligence or a temporary Scout mission reveals the rest. Until then, scouting helps attacks and targeting without exposing the roster. Classic retains frontier and allied sight rules.
- [View the research branch](evidence/intel/research.jpg) for a coverage forecast across your territories.

### Managing your provinces

- **Develop** a single local site in each province. A market adds 3 credits per turn, a workshop adds 2 industry, an academy adds 2 science, a council adds 1 influence and a redoubt adds 3 defense when attacked there. These sites supplement the three national building slots.
- **Auto** lets governors fund one project per power every three turns. They fill only vacant sites and use no player orders or resources. Set a province or every province in one country to **Manual** to opt out. You can still choose a project on an automatic site. It switches to manual, costs 16 credits, 6 industry and one order, and takes two turns. A replacement operates the old facility until completion.
- **[Reserve the next grant](evidence/plans/grant.jpg)** from **Issue orders** or select any vacant province under automatic management. The suggestion favors a good that would complete a supply chain. A reservation directs your existing grant to a building that produces the local resource. For example, reserve a grain market before ending turn 3 and it will be ready on turn 6. Move or release the reservation for free. Manual construction, switching to Manual and occupation clear it.
- **[Move troops](evidence/provinces/march.jpg)** from a garrison to a destination in the same country. Choose the share or adjust the slider, then confirm for one order. Stations divide the national army. A neighboring post adds 15% attack strength. A garrison adds half a defense point per division, up to four.
- **[Invade](evidence/provinces/front.jpg)** by selecting your country and then a neighbor on the globe, or choose a neighboring country inside provincial command. Pick an amber frontier. Review the divisions, cost, forecast and proposed advance. National forces can fight on any reachable front. Each axis still pays for its order. Use **Additional fronts** under **Advance** to coordinate multiple origins directly on the province map.
- **[Hold the front](evidence/provinces/advance.jpg)**. A regular advance can take up to five provinces along the selected routes, depending on country size, force strength and the chosen route. Surviving divisions regroup at the origin between advances. A majority transfers national control. If several powers leave no home province, the last successful attacker takes control. A country can liberate a lost province with one order, 12 credits and one division if at least three remain. Open **[Issue orders → Home defense](evidence/readiness/alert.jpg)** to find these provinces. A [counteroffensive](evidence/readiness/defense.jpg) recovers two adjacent provinces held by the same rival with one order, 24 credits, one munition and two divisions. At least four divisions must be stationed in the country. Unfinished projects are lost on occupation. Completed facilities stay in place and stop paying the defender.
- **Review** the front with **H**. The standings count countries. A provincial victory counts as a battle win and only a national takeover counts as a capture.

The geography is a simplified [Natural Earth import](CREDITS.md). The source uses different administrative levels in different places. Some names and boundaries are historical. Western Sahara uses two historical regions. The game preserves the strategic land and sea connections, including nearest-province entry for a sea link or mismatched outline.

### Starting balance and rosters

- **Standard** scales new provincial forces with the square root of national personnel, keeping the opening playable across very different countries. **Veteran** increases opposing forces and the frequency of AI offensives.
- **Relaxed** starts you with at least ten divisions, reduces the opposition and assists smaller powers with 40 extra credits, 12 industry, 25 influence and ten opening turns free of direct AI invasions. The boost applies when the national baseline is below nine.
- **[Close(r) to Reality](evidence/resources/reality.jpg)** uses the same starting scale for everyone, about one game division per 20,000 personnel, rounded to the nearest division with a floor of two. It uses Standard AI pacing. The selector shows the source year. Ten countries without comparable data use labeled scenario garrisons. Existing saves keep their own armies and difficulty.
- The [World Factbook archive](CREDITS.md) supplies 167 national estimates. Of those, 164 date from 2025. Ranges use their midpoint. Some estimates include security forces or authorized ceilings. Service descriptions guide aviation, marine, coastal and guard specialists. Infantry, armor, engineers and artillery follow scenario rules. The totals cover multiple services, so a game division is a strength counter.
- Provincial garrisons split one national roster. Shared borders and distance determine starting posts. Zoom in to see the lights inside their assigned province. Crowded areas hide individual lights. The provincial list and garrison panel show the full count.

### Resource map

Press **P → Resources**. Pick a good to find matching provinces. Select it repeatedly to cycle through them. A matching building produces its usual income and a local bonus. One neighboring producer of a different good in the same country adds one more unit to each producer. Multiple neighbors do not stack. Occupation suspends production. Governors use matching sites or build defensive redoubts.

| Goods | Local site and bonus per turn | National benefit when both are available |
| --- | --- | --- |
| Grain and timber | Market +2 credits and workshop +1 industry | Recruitment costs 4 fewer credits |
| Iron and oil | Workshop +2 industry and market +2 credits | +15% attack with armor on supplied land |
| Silicon and lithium | Academy +1 or +2 science respectively | +5 science per turn |
| Luxury goods and spices | Council +1 or +2 influence respectively | +4 influence per turn |

The **Economy** panel links to local producers, potential trade partners and foreign resources. Trade pacts and alliances share access to domestic production while active. Imported goods unlock the national benefit once. They grant no extra provincial income and cannot be re-exported. Locations mix regional weights and scenario choices. The Power, Networks and Maritime discounts use the national profile at the start of the campaign.

On a provincial attack, choose **Advance** for a normal campaign, **Breach** to spend two munitions for +25% attack with a single-province limit, or **Breakthrough** after Combined arms to take up to two extra provinces at −15% attack. Machine command removes the penalty. A majority still transfers the whole country. The [preview](evidence/resources/tactics.jpg) shows the ground you stand to take.

### Plan a joint advance

Open **[Issue orders](evidence/plans/orders.jpg)** and select a front. The list puts existing footholds first, then targets with the most available origins. Choose the lead province and troops. Under **Additional fronts**, add a neighboring territory you control, set its entry province and adjust its divisions. **Breach** and **Breakthrough** require a single origin.

- Send at least two divisions through each of two different border provinces for **+10% combined attack**. This pincer bonus applies once. A pincer with two fresh qualifying origins can take one extra province, up to the control threshold. Two columns entering the same province can support one another without the bonus. Inland attacks from existing footholds do not count as border crossings.
- The [striped provinces](evidence/plans/pincer.jpg) show projected gains. If only one province can fall, the lead takes priority. Each approach uses its own local defense. The forecast weights defenses by the number of divisions on each route. Without sufficient intelligence, odds stay hidden.
- On [phones](evidence/plans/phone.jpg), scroll the orders while the total cost and Attack button stay in view. The [battle report](evidence/plans/result.jpg) shows casualties, spending and the land you gained. Pick **Plan next attack** to start another advance. Press **H → Battles** to revisit each route.

### Readiness, ferries and integration

- **[Rotate the front](evidence/readiness/phone.jpg)** after an attack. Each launching territory uses 100% of its attack strength, then 85%, then 70% on later assaults in the same turn. Failed assaults count. Recruitment and troop transfers preserve the penalty. Captured countries start at 85%. Readiness resets when the turn advances. Select a rested origin to avoid the penalty. Defense is unaffected.
- **[Island ferries](evidence/readiness/ferry.jpg)** apply to the 24 nations with no land routes at the start. Keep your original capital. Ferries connect your islands to adjacent friendly shores and reduce unescorted crossing fees from 12 to 4 credits when attacking from an island or moving along a ferry route. A blockade of either shore interrupts the route. Naval escorts still link friendly ports and can earn income. Joint logistics still removes the surcharge.
- **[Integrate peacefully](evidence/readiness/treaty.jpg)** from the province map before anyone occupies a province. One order transfers the whole independent country and garrison. The influence price is 25 plus four times the public starting force estimate. Each country you hold beyond three adds 2 influence, capped at 20 extra. Global networks and Civic identity still reduce the cost.
- Rivals use estimates to judge unseen defenders. They can scout to overcome concealment once they have satellites. Provincial Veteran rivals get invasion windows against other powers on two turns out of three, starting on turn 3. Standard and Close(r) to Reality use one turn in three. Relaxed uses one turn in four. Each nation has its own schedule. Independent territories are always eligible.

These rules apply to provincial games. Older provincial saves start with rested troops on the first updated turn.

### Try an opening

Try this opening in **Classic** on the initial France map.

1. Select Switzerland and **Integrate peacefully**. This spends 37 influence and keeps three Swiss divisions.
2. Select Belgium, set the force to eight divisions from France and **Launch attack**. Watch the frontier move north.
3. Choose **Build → France → Research campus**. End the turn, then spend 34 science on **Robotics**. Your next recruitment raises five divisions.

Different seeds can change independent garrisons. Check the costs before repeating this opening. Armies move immediately. Facilities take one to three turns to complete. An independent neighbor may join by treaty. Taking an active rival's territory requires force. A trade pact blocks attacks both ways for five turns. The flag on each map counter shows the occupying power and the number is the local garrison. A question mark means you lack intelligence. Select **Scout** for three turns of coverage and a temporary attack bonus.

### Campaign length and victory

- **60 turns** keeps the original rules. Control 40 territories or lead at the end of December 2031.
- **100, 150, 200, 250, 300, 350 or 400 turns** lets you compete beyond 40 territories. Hold the most land at the deadline or conquer all 177 territories. [Turn 400](evidence/duration/review.jpg) is April 2060.
- **Campaign menu → Extend campaign** moves an active campaign to any later preset, including games from earlier releases. Your manual checkpoint keeps its own deadline. Save a checkpoint first if you might want to return to the shorter game.

Rivals finish their moves before the final count. Divisions break ties, then technologies. Losing your last territory ends the game. If you win with territory still to take, you can continue without a deadline. Open **Objectives** to see the standings and your territory count over time.

The browser stores an autosave and a separate manual checkpoint in local storage. Use the gear menu to manage them. Starting again replaces only the autosave. Use the same browser profile and opening location to return. Storage for local files depends on the browser. Moving the files, changing to a server address or clearing browser data can make a save unavailable.

## Leaderboard and campaign review

Press **H** or choose **Review** while playing. Scroll over the map, swipe, drag the timeline or play the recorded turns. Change playback speed or use the arrow keys, Home and End. The live campaign stays where you left it. The final result also links to the review.

- [Leaderboard](evidence/review/leaders.jpg) compares all active powers by land, strength, research and victories. Select a power to follow it through the months.
- [Battles](evidence/review/battle.jpg) shows the route, troops committed, casualties and outcome. Select a fight to inspect its front. The Events tab follows the other orders and production changes.
- Records are saved in this browser. A checkpoint follows its own branch of events. Incomplete archives can show fewer months. A dash means the older log did not record the number. Personal records are local and are never uploaded.

## Division lights and recruitment

The original Classic roster includes eight infantry, two armor, one artillery and one marine division. New provincial campaigns and Close(r) to Reality vary the mix by nation. **Select a pulsing light** to start a SIGINT plan with that division. Change the target, adjust the size and compare the forecast. Select **Match troops to target** to pick specialists for the approach and put line infantry ahead of them. This is a suggestion. You can still change the lead column one unit at a time in SIGINT.

The light’s center identifies the troop type. Smaller lights mark other visible forces, with the owner’s color around the edge. Moving lights trace the divisions involved in a recorded attack or transfer. Disabling **Divisions** under **F** hides standing lights and transfer routes. **Base map → Division lights** hides only the standing lights. Zoom in or use SIGINT for crowded and small territories. Locations are illustrative within each territory. The garrison counter gives the full strength.

In Classic mode during a war, [divisions form ranks](evidence/fronts/front.jpg) facing the enemy side of the border. A garrison facing several hostile neighbors splits its lights between them. At sea, formations face the crossing. The marks show which way each unit faces. The divisions still defend their whole territory. Movement between ranks costs no orders and stops animating when your device requests reduced motion.

Select a friendly territory or use **Military → Garrisons** to recruit. Each batch costs one order. The following prices assume supply and no upgrades.

| Troop type | Light | Batch | Credits | Industry | Benefit |
| --- | --- | ---: | ---: | ---: | --- |
| Infantry | Cyan | 3 | 20 | 12 | Low cost per division. Robotics increases the batch to five. |
| Armor | Amber | 2 | 32 | 22 | +1 attack per division on supplied land approaches. |
| Artillery | Coral | 2 | 28 | 18 | +1 attack per division against forts or original capitals held by their founders. |
| Marines | Mint | 2 | 26 | 16 | +1.5 attack per division on a sea crossing. |
| Aviation | Pink | 2 | 35 | 22 | +1 attack from a supplied origin, doubled under air cover. |
| Coastal | Blue | 2 | 24 | 16 | +2 defense against a landing. |
| Guards | Violet | 2 | 24 | 16 | +1 defense per division. |
| Engineers | Lime | 2 | 24 | 15 | +1.5 attack per division against forts. A garrison with engineers restores 15 more stability per turn. |

## Air strikes

Open **Military → Air strikes** or select a foreign territory. The [forecast](evidence/fronts/forecast.jpg) shows the launch site, target, stores, costs, expected losses and any protection. Both missions require supply at the origin and a visible or scouted target. Scout before attempting a strike without satellite imagery. Treaties block strikes. An attack on another power starts or renews three turns of hostilities.

| Mission | Cost | Origin and reach | Base effect |
| --- | --- | --- | --- |
| Drone strike | 1 order, 6 credits, 1 munition, 1 drone kit | Any supplied neighbor | Up to one division lost and two turns of reconnaissance. |
| Bombing run | 1 order, 14 credits, 3 munitions | A supplied airfield within two hops. Airfield II adds one hop. | Up to two divisions lost. Your follow-up attacks against this garrison face 25% less defense this turn. |

Each territory can launch once and receive one strike per turn. A strike leaves at least one division in place. To take the territory, keep enough orders for an invasion. Air cover prevents one loss. The airfield can keep its ongoing cover or airlift assignment.

Each power starts with four munitions and two drone kits. Stores refill by one munition each turn and one kit at the end of even turns, up to eight munitions and three kits. Older campaigns receive the starting stores on upgrade. Review costs and results in the log, trace the routes in **Wars & attacks**, or press **H** and select **Battles** to see each strike alongside the ground fighting.

## Technology tree

Press **R** to open 13 branches with five technologies each. Researching an available card spends science immediately and costs no orders. Select **Trace path** or **Set goal** for the missing steps, total cost and an estimate at current income. The goal is saved with the campaign. The next step appears on the desktop map. You choose when to spend science. Both routes in a branch must be complete to unlock its final technology.

- **Operations** improves recruitment, orders, casualty care and resupply. Field medicine saves one division when a victory would cost three or more.
- **Intelligence** reveals forces, improves recon and unlocks precision guidance, integrated defense and stronger air cover.
- **Counterintelligence** screens a growing share of your provinces and improves satellite coverage of opponents. These effects require provincial play.
- **Industry** improves industrial parks, trade hubs, influence and income from agreements.
- **Forces** cuts specialist batch costs by five industry, rewards mixed columns and improves amphibious and siege attacks. Rapid deployment removes the order cost of friendly transfers. Attacks still cost one order per origin.
- **[Air strike](evidence/fronts/aviation.jpg)** doubles munitions production, extends bombing range, replenishes drone kits every turn and raises the maximum losses from bombs and drones to three and two respectively.
- **Protection** lets forts absorb a bombing loss, jams drones, reduces the bombing penalty to 10%, blocks drone reconnaissance and adds interception at airfields.

- **[Power, Networks and Maritime](evidence/resources/research.jpg)** open after Smart grids, Global networks and Amphibious drills respectively. New provincial campaigns, upgraded saves and Close(r) to Reality get 20% lower science prices in qualifying branches. Power requires at least 25% from one nuclear, wind, solar, geothermal or hydro source. Networks requires at least 20 fixed broadband subscriptions per 100 residents. Maritime requires a recorded naval or maritime service. These thresholds and discounts are game rules. Each discount lists its source observation and year. No evidence means standard cost.
- **[Orbit, Biosphere and Machines](evidence/resources/future.jpg)** join earlier research paths. Orbital relays extend drone range to two hops. Living concrete reinforces forts and redoubts. Machine command adds up to two orders in provincial games. These projects are speculative.

To reproduce the derived data, download the [pinned Factbook ZIP](https://codeload.github.com/factbook/factbook.json/zip/144d6977b2b01ac1cbd220de754c0a005616760b) and run `python3 tools/personnel.py path/to/archive.zip`. This writes `assets/personnel.json` and `assets/foundations.json`. See [credits](CREDITS.md) for source and limitations. No download is required to play.

## Map filters and war history

Press **F**, choose **Filters** or enter `/filters` in the console. Choose a power to see both incoming and outgoing activity. **All** enables the 15 activity categories. **Clear** hides them and **Reset** restores the opening view. The same panel controls the base map, labels, division counters, capital routes and lighting. Nation and category preferences stay in this browser. Dedicated command screens keep their planning guides.

- **Wars & attacks** shows active conflicts, their shared land borders and individual attack routes. A strike against another power starts a war. Renewed fighting postpones the ceasefire for another three turns. An independent garrison can be attacked without starting a war between powers.
- **Live + 5 turns** shows active links, attacks from this turn and the previous five, and recent movements and diplomatic decisions. For example, a turn-one attack is visible through turn six. **Live only** shows active links and this turn’s actions. The numbered turn buttons and **All orders** show recorded actions against current borders. A × count groups repeated actions on one route. Each is separately selectable in the activity list.
- Arrows carry the acting power’s color. Two colors mark mutual relationships. Dotted radio links are opportunities to open talks. Choose a marker or row to inspect it. **Log** opens the synchronized, searchable **Map activity** view. The full archive still contains abandoned turns after a rewind. Earlier checkpoints without a log position resume map history from the restore.
- **Sanctions** cost one order and 12 influence. Each turn for four turns, you lose 2 credits and your target loses 8. Talks are blocked. Lift your sanction for free at any time. You may target one power at a time, and treaty partners are protected. A rival you recently fought can retaliate.

## SIGINT and combat

Press **S**, use the radar on the map, or open **Military → SIGINT**. Choose your starting territory and a neighboring destination. The display frames both formations, shows where intelligence came from and traces the route on the globe or the flat map. Use the crosshair in the panel to bring the selected formations back into view.

| Map symbol | Meaning |
| --- | --- |
| Blue rectangle | Your divisions |
| Green rectangle | Allied divisions |
| Red diamond | Rival divisions |
| Amber square | Independent divisions |
| Gray contact with a question mark | Strength unknown |
| Plane or ship with a percentage | Active support for this engagement |

**Attack from several regions.** Choose the target on the map or in SIGINT, then choose a lead origin. Under **Additional fronts**, raise the slider for each other neighboring territory you want to commit. Leave one division at each origin. Every participating region costs **one order and 10 credits** (5 credits with Skyhook logistics), plus 12 credits for each uncovered sea crossing without Joint logistics (4 on eligible island ferry routes). The launch button shows the total. If any part of the order is invalid or unaffordable, no one moves.

Each column uses its own supply and naval modifiers. Crossing defense is weighted by the number of divisions committed on each approach. The combined attack rolls once against a single garrison. Losses alternate between origins, starting with the lead column. The provincial planner matches troops to the target automatically. In SIGINT, select **Match troops to target** to change the default roster order. Survivors occupy a captured country together and regroup at their origins after a partial advance or defeat. Each attack arrow leads to the same replay. Rival nations can plan joint attacks too.

Each expanded symbol represents a division. The two small crosses above the frame indicate division size. An ID such as `FRA-10` follows the unit when it moves. The prefix identifies where the division was raised. The flag identifies its current owner. Each division contributes one base strength before specialist and percentage bonuses.

- Select individual symbols or use the slider. Dim symbols stay behind. A transfer needs a friendly destination. An attack uses the same combat forecast and resource costs as the territory panel. You must leave at least one division at the origin.
- The first divisions selected take losses first. The default order follows the roster. To protect a unit, deselect it or add it back at the end. The map shows up to 24 symbols per formation, or 12 on compact screens. The paged roster lets you choose from the full force.
- Red slashes mark losses. Surviving attackers enter the captured territory or return to their origin if repelled. **Final positions** shows both garrisons after the action. Reduced motion skips the animation.
- When an AI attacks you, the radar highlights the latest incoming action. Press **S** from the map to review it. **Campaign log → SIGINT replays** lists your battles and transfers. Search by location or division ID. Replay uses the recorded formations and current borders. It costs nothing and does not repeat the combat roll.
- To inspect a distant territory, select it and open **SIGINT** or try `/sigint JPN`. Scouting costs one order and eight credits. Recon drones halve the credit cost and raise the attack bonus from 25% to 40%. It boosts attacks for three turns and counters concealment if you have satellites. Classic games also reveal troops through scouting, frontier and allied intelligence.

On the Classic opening France map press **S**, deselect 02 and add 10. Launch the attack on Belgium. Review the three losses, then switch to the final positions to see which five divisions crossed the border. Look for `FRA-10` in the log.

## Campaign log and commands

Press **L** or select **Campaign log** below the map. Entries show the turn, time in UTC, actor, result and any costs. Search by territory, power or action. Filter by turn or activity and select an entry with an arrow to locate it on the current map. The log records orders, decisions, income, construction, battles, treaties, supply changes, recovery, objectives, victories, defeats, controls and map interactions. It groups continuous gestures and skips pointer hovers and individual keystrokes. Submitted commands are saved verbatim, including rejected ones.

Use **Commands** or `/help` for editable examples. Press Enter to submit and ↑ or ↓ to recall previous commands. The slash is optional. Use territory codes, capitals or quoted names such as `"United Kingdom"`. Player orders follow the same costs, restrictions and confirmations as the buttons.

| Command | Effect |
| --- | --- |
| `/status` | Review resources and remaining orders. |
| `/inspect BEL` | Check what your intelligence reveals about Belgium. |
| `/sigint BEL` | Frame a deployment or inspect a remote contact. |
| `/replay` | Review the last battle or transfer involving your forces. |
| `/goto BEL` | Open Belgium on the map. |
| `/build FRA factory` | Queue an industrial park in France. |
| `/recruit FRA engineers` | Raise engineers. Omit the type to recruit infantry. |
| `/research specialist training` | Spend 20 science to reduce specialist costs. |
| `/attack FRA BEL 8` | Send eight divisions from France to Belgium. |
| `/drone FRA DEU` | Launch a drone strike from France against Germany. |
| `/bomb FRA DEU` | Launch a bombing run from a completed airfield in France. |
| `/attack FRA LUX 3 BEL 4` | Send three divisions from France and four from French-held Belgium to Luxembourg in one battle for two orders. |
| `/filters` | Inspect routes and the current map selection. |
| `/sanction DEU` and `/lift DEU` | Impose or lift sanctions on the power holding Germany. |
| `/save` and `/load` | Save a checkpoint or confirm a rewind. |
| `/end` | End the turn. |
| `/export` | Download the campaign history as JSON. |

**Local admin tools.** Save a checkpoint first if you want to return to regular play. Select **Player** or enter `/admin on` and confirm. This marks the save **Sandbox**, reveals private rival activity and enables direct changes. Try `/admin give credits 100`, `/admin units BEL 15`, `/admin finish FRA`, `/admin orders 5` or `/admin inspect JPN`. These tools are for a single player on this device. Anyone with access to the game can enable them. The console accepts only the listed game commands. `/admin off`, reopening the game, loading a checkpoint or starting a new campaign locks the tools. Locking keeps edits and the Sandbox label. Loading an earlier regular checkpoint restores its state.

**History and storage.** IndexedDB stores each campaign separately from the two save slots. Rewinding adds a checkpoint entry and retains the abandoned turns. Starting a new campaign keeps earlier logs available for read-only review. Export includes the entire selected campaign regardless of search filters. Player exports omit private activity. Admin exports include it. Storage depends on the browser profile, location and available space. If the archive is unavailable, export your session before closing the tab. An exported history is for review and cannot resume a campaign.

Close older tabs before reopening a v0.1 through v0.8 save. Existing queues, deployed forces and diplomatic progress carry over. Versions before v0.5 begin at full stability with no penalties for past wars. The archive imports up to 250 surviving reports from old saves. Earlier interactions cannot be recovered. Saves before v0.7 receive division IDs on import and lack earlier replays. Existing v0.7 and v0.8 divisions retain their IDs. Pre-v0.9 divisions and old replays start as infantry. Recruit specialists in the same campaign or begin a new one for mixed starting forces. New saves require v0.9 or later.

## Regional objectives

Open **Objectives** to choose one optional goal per campaign. It costs no orders. Green borders mark ready territories and gold borders highlight remaining work. Each goal pays once after rival moves, construction and recovery. The global victory conditions stay the same.

- **Regional control** (`/objective reach`) requires control and supply of your homeland and two regional targets. Earn 60 credits and 25 influence.
- **Local development** (`/objective develop`) requires supply at home and in a specified territory, full stability there and a particular facility. Earn 30 science and 30 industry.

Try the initial France campaign. Enter `/objective develop` and confirm, then use `/attack FRA BEL 8` and `/build BEL factory`. End two turns and search for Belgium in the log. The industrial park and recovery finish together on turn 2.

## Construction

Open **Build** or press **B**. The panel keeps the selected friendly territory and otherwise opens at the capital. Switch territories at the top or select another friendly country on the globe. **All projects** lists both active queues and idle territories. A gold hammer on your map counter shows the turns left on the active project.

Each territory has three sites. Pay the listed credits, industry and one order when you start a project. The first project in every territory advances after rival moves and before income. The forecast counts facilities due next turn, assuming you keep the territory. For example, queue an industrial park in France and a trade hub in Switzerland. After one turn the hub earns its first credits. After two turns the park starts producing industry.

| Facility | Level I | Level II | Research needed for II |
| --- | --- | --- | --- |
| Industrial park | +6 industry | +10 industry | Smart grids |
| Research campus | +6 science | +12 science | Orbital imaging |
| Trade hub | +10 credits | +20 credits | Joint logistics |
| Cultural center | +5 influence | +9 influence | Global networks |
| Fortifications | +5 defense | +9 defense | Integrated defense |
| Training center | +2 infantry or +1 specialist per batch | +4 infantry or +2 specialists per batch | Robotics |
| Airfield | +25% cover, 1 hop for cover and 2 for airlift | +40% cover, 2 hops for cover and 3 for airlift | Orbital imaging |
| Naval base | +25% sea attack | +45% sea attack | Precision guidance |
| Power station | +50% resource facility output | +100% resource facility output | Smart grids |

Smart grids also double industrial park output at both levels. A power station boosts the first four facilities in the same territory, rounding down each yield. Fortifications and training centers apply locally. An airfield supports one wing. A naval base requires a marked sea route and helps attacks launched along one.

- **Move first** pauses the current job and preserves its progress. **Rush** finishes the active job for 18 credits and 5 industry per remaining turn. **Cancel** returns the unused proportion of both resources, rounded down. These controls spend no orders and cannot restore an order already used.
- Select a completed facility to upgrade it in place. Its original benefit stays active until the new level opens. Demolition costs one order and clears a site without a refund.
- If you lose the territory, its new owner inherits completed facilities and upgrades. Unfinished work is lost. Rivals also build and upgrade.

## Naval command

Select the ship on the map toolbar, use **Military → Naval command** or press **N**. Each finished naval base supports one fleet in addition to the base’s passive sea attack bonus. A fleet can cover one of the marked routes from its base. Deploying or reassigning one costs one order, 12 credits and 4 industry. Recalling one is free.

- An **escort** on a friendly, independent or trade partner route earns six credits per turn. A friendly crossing can only earn once for the same power.
- A **blockade** on a hostile route costs the rival eight credits each turn. The fleet adds 30% to your attacking or defending divisions on that crossing. A trade pact switches a blockade to an escort for the duration of the pact.
- A **contested** crossing has opposing fleets. Both lose their patrol benefits until a fleet leaves or the two powers agree to trade. The naval bases still give their attack bonuses.
- Both active escorts and blockades waive your normal crossing surcharge. Capturing or demolishing a base ends its fleet assignment. A captured base can field a fleet for its new owner.
- **Locate** frames a crossing. **Plan crossing** selects the origin for a landing. The combat preview shows attack, defense, modifiers and losses on a successful attack. The **Sea lanes** layer shows the global network. Zoom in to separate crowded markers.

For a first patrol, choose France, build a naval base and end two turns. Open **Naval command** and blockade the Channel. Use **Plan crossing** to compare forces, then sign a pact with the United Kingdom to see the route switch to trade. Sixteen starting powers have a marked crossing. The others can gain access by expanding.

## Air cover and supply

Press **A**, select the plane on the map or open **Military → Air & supply**. The Supply layer colors your connected territories green and isolated positions red. Choose a territory to trace its supply route or see how to reconnect it.

- Your capital supplies connected friendly land automatically. A fleet escort from either shore connects friendly territory across a sea route. An airlift can bridge a gap and supply a whole group of territories. Supply follows your new capital if the old one falls.
- Isolated positions pay an extra 10 credits and 4 industry to recruit. Attacks from there lose 20% of base strength. Rapid resupply removes those two penalties. Wings there stay grounded until supply returns. The game warns you before orders that would cut a route.
- An **airfield** costs 38 credits, 16 industry and one order. It opens after two turns. Assigning or reassigning its wing costs one order, 10 credits and 4 industry. Recall is free. A wing can fly one mission at a time.
- **Air cover** adds strength to your divisions when they attack or defend the chosen territory. Sensor fusion adds 15 percentage points when a wing provides cover. Only the strongest friendly wing counts. The **airlift** mission supplies a friendly destination. Each border or marked sea crossing counts as one hop of range. Flights can cross territory held by another power.

To try the Channel landing on the initial map, build an airfield in France, recruit three divisions and end two turns. Press **A** and assign cover over the United Kingdom. Choose **View United Kingdom**, send twelve divisions from France and check the combat forecast before attacking. Once you hold the UK, open **Air & supply** there. Choose **Airlift from France** to reconnect the garrison. Later, escort the Channel with a fleet to free the wing for combat.

## Diplomacy and stability

Press **D** or select **Diplomacy**. Choose a power on the map or in the list. The **Relations** layer shows your stable territories in blue, allied territories in green, trading partners in purple and recent opponents in red. Amber marks an invitation or your own recovering territory.

- A **trade pact** costs 18 influence and one order. It guarantees five turns of peace and pays both parties eight credits each turn. Trade corridors adds five credits per agreement to the power that researched it. An attack suspends talks between those two powers for three turns, even if the defenders hold.
- A **defensive alliance** costs one order and 32 influence, reduced to 16 for a trade partner or 12 when accepting an invitation. It includes eight turns of trade and peace. Upgrading replaces the trade pact and keeps a single income bonus. Each power can have one ally.
- Allies see each other’s territory and neighboring garrisons. Divisions defending a territory next to an ally gain 20% strength, including across a marked sea crossing. Allies retain their own armies and supply networks. An expanding power can prompt two neighbors to ally.
- A gold badge marks an offer. It stays open for two turns unless fighting breaks out between the parties, one falls or you sign a different alliance. Decline for free or review the terms. **Request aid** trades an additional 12 influence for 20 credits from the partner when available. A smaller partner or one with no common border or prior agreement may ask for a contribution. Choose credits or industry before signing.
- **Stability** starts at 40% after conquest and 100% after peaceful integration. Each recovering territory costs four credits per turn until it reaches 100%. After income, connected supply gives 20 stability points, a garrison of four or more divisions gives 10 and an operating cultural center gives 20. Engineers add 15 more points per garrison. These effects add together. **Fund relief** spends one order, 15 credits and 12 influence for up to 40 points immediately. It also advances the first local construction project or upgrade by one turn, including its final turn. If the queue is empty, you receive only the stability increase.

On the original France map, take Belgium with eight divisions, then open **Stability** to review the recovery forecast. End the turn and open **Foreign affairs**. Ask Germany for aid and sign. The treasury gains 20 credits and German support covers both France and Belgium. Open **Stability → Belgium → Build** and start a cultural center. Use the stability link in the construction panel to return. Fund relief to open the center now and bring Belgium to full stability, or save the order and wait until the next turn.

## Develop

The repository holds source, imported geography and durable evidence. Generated files under `dist/` are reproducible. On a fresh checkout, run these commands from the project directory with Node 24+ and npm.

```sh
npm ci --ignore-scripts
npm run build
npm test
npm run check
```

### Provincial balance checks

Run `node tools/provincial-balance.mjs` for Fiji, Belgium, France and India, or add `--verify` for Iceland, Cuba, Poland and Brazil with different seeds. Each run emits 96 JSON lines for four difficulties, three fixed seeds per nation, two openings and a 60-turn limit. For parallel runs, supply a zero-based shard number and the number of shards, such as `node tools/provincial-balance.mjs 0 8`. Combine all shards before comparing.

The [journal comparison](https://erikburdett.github.io/Sovereign/#readiness) uses [192 matched pairs](evidence/readiness/comparison.json). To repeat the baseline, run the same script in a v0.18.0 checkout. The scripted player prioritizes different research and expansion orders, checks visible odds and uses ordinary commands. It makes no use of joint attacks or counteroffensives. Mean rank combines 20-power and 21-power games. Compare the same starting nation and difficulty between versions.

### Browser checks

The browser test uses Playwright Chromium in a disposable profile. If the browser binary is missing, run `npm exec -- playwright install chromium`. For a local HTTP origin, `npm start` serves only the build at http://127.0.0.1:4197 until you interrupt it.

- `src/modern.js` holds the calendar, starting powers, routes, buildings and research dependencies. `src/engine.js` resolves legal orders, combat, AI, events and victory with a serialized random state. The UI calls the same cost and legality checks as the AI. `src/construction.js` supplies the shared project rules and `src/construction-panel.js` renders the queue and facility controls. `src/navy.js` resolves patrol effects, `src/naval-panel.js` renders the controls and battle forecasts, and `src/sea-map.js` frames crossings and draws fleet counters. `src/logistics.js` traces supply, validates missions and plans rival flights. `src/air-panel.js` and `src/air-map.js` use those same routes. `src/politics.js` handles treaty terms, AI proposals, mutual defense and recovery. `src/politics-panel.js` presents diplomatic options and local stability.
- `src/activity.js` observes the live game. `src/log-store.js` writes the archive. `src/log-panel.js` handles search and export. `src/commands.js` parses orders and applies local admin edits. `src/objectives.js` checks the targets in the era data and `src/objective-panel.js` displays progress.
- `src/divisions.js` tracks persistent IDs and resolves force movement and losses for both players and rivals. `src/signal-map.js` draws the interactive contact overlay and `src/signal-panel.js` renders planning and replay controls. `tools/symbols.mjs` validates and bakes the five milsymbol styles into the build.
- `src/globe.js` projects the geography and handles map interaction. `src/planet.glsl` shades the orbital view. The Canvas projection also works when WebGL 2 is unavailable.
- `tools/sources.sh` is the optional importer. It uses uv and the pinned Python packages in `tools/provinces.py` for province boundaries. The checked-in province index is part of the save format. Preserve it or migrate the saves before changing the underlying dataset. It checks the original downloads against `art/manifest.sha256` before rebuilding geography and textures. Normal builds need no map downloads. See [credits](CREDITS.md) and [camera review](art/README.md).
- `npm run benchmark:duration` runs three Classic campaigns and a provincial Japan campaign for 400 turns each. It reports turn timings, archive count, autosave size and review time. `npm run check -- --group=duration` plays Japan through the browser, checks two reloads, compares the final save to the simulation and tests the log and timeline. See [measurement details](evidence/duration/results.json).
- `tests/playthrough.js` supplies a reproducible policy. `node tools/balance.mjs` prints results across all starts and difficulties. The initial results are in `evidence/balance.json` and the v0.2 comparison is in `evidence/construction/balance.json`. The initial policy and seed serve as a baseline. Human win rates are unknown.
- `node tools/openings.mjs evidence/<new-directory>` compares six strategies on three seeds. The industrial plan has two variants with the same project sequence. One accepts affordable invitations and the other ignores them. The v0.3 through v0.9 results are in `evidence/naval/`, `evidence/air/`, `evidence/politics/`, `evidence/log/`, `evidence/signals/`, `evidence/flows/` and `evidence/beacons/`. The scripted games leave regional objectives unselected. The 348 Standard games include the 20 research starts also used in the difficulty comparison. The other 40 runs use Relaxed and Veteran.

## Licenses and offline releases

The [MIT license](LICENSE) covers the original game code. Keep it and the [third-party notices](THIRD_PARTY_NOTICES.txt) with distributions. See [CREDITS.md](CREDITS.md) for the data sources and reuse guidance. GitHub hosts the source and playable ZIP. The package is marked private to prevent accidental npm publication.

The seven direct dependencies supply the game and journal with JavaScript, fonts, flags and unit symbols. Development tools install separately. Run `npm run check:licenses` to compare the installed versions, lockfile and checked-in notices. After reviewing a dependency change, update the inventory in `tools/licenses.mjs` as needed and run `npm run notices`. Commit the reviewed notices with the package changes.

Run `npm run package` with Python 3.8+ to build a versioned ZIP and `dist/SHA256SUMS`. The archive contains only the offline game, journal, privacy policy, terms of use, license page, credits and two license files. Verify it from the project root with `sha256sum -c dist/SHA256SUMS`. The public release pairs the ZIP with its checksum and separate copies of both license files.

## Hosted site

Run `npm run site` to build the showcase and web game under `site/`. The generated home page loads journal images on demand. `play.html` runs the game. The public site serves this folder from the root of the `gh-pages` branch. Deploy only the generated pages, media, notices, `version.json`, `sitemap.xml` and `.nojekyll`. Never publish a checkout or working directory as a static site.

The default build disables measurement. For an authorized GA4 web stream, the maintainer can run `node tools/pages.mjs G-XXXXXXXXXX` after the build, substituting the stream's public measurement ID. An optional second argument, `GTM-XXXXXXXX`, selects the public Google Tag Manager loader when it already points to that stream. Use only one loader. This enables measurement on the hosted home page for visits, launch clicks and offline downloads. Everyone must opt in before the loader runs. Analytics preferences in the footer allow withdrawal. Global Privacy Control and Do Not Track take priority. The game stores a choice for up to 180 days. See [the privacy policy](https://erikburdett.github.io/Sovereign/privacy.html). The offline ZIP never includes a Google tag. No Google account credential belongs in source or in a build.

The official site uses the hosted build flag `--play-analytics`. It adds a choice before the campaign opens. Both options give access to the full game. A journal grant cannot enable game measurement. The game uses the stream's direct Google tag after a separate opt-in and requests no ad personalization. Review the web stream's enhanced measurement settings before enabling this option. To change a game choice, open **Campaign menu → Analytics preferences**.

With game measurement enabled, use the GA4 **Pages and screens** report filtered to `/Sovereign/play.html` for focused engagement time. This can include reading and planning. **Events** counts activations of named controls, including `game_start_click`, `game_end_turn_click`, `game_research_click`, `game_provinces_click` and `game_update_click`. These are clicks, so a canceled action may still count. The custom events include no command text, save data, coordinates or raw button labels. Test with `npm run check -- --group=privacy` using intercepted requests.

The [host-level crawl rules](https://erikburdett.github.io/robots.txt) allow Google Search, its image crawler and Search Console inspection on the Sovereign path. Other crawlers are asked to stay out of this path. The [sitemap](https://erikburdett.github.io/Sovereign/sitemap.xml) lists the showcase and game. Crawlers may ignore these rules. GitHub Pages serves public files, so never use the crawler policy to protect private information.

## Keep the journal current

Add a dated JSON file in `docs/development/journal/` for each playable change. Use a unique stable ID and the existing fields for request, summary, changes, checks, limits, next actions and labeled views. Keep older screenshots at stable paths. Use a new evidence directory for future comparisons. Update `atelier/plans.json` as milestones change. Run the build to regenerate both the standalone journal and `atelier/space.json`, then verify the book link in the game. Use `node tools/browser.mjs --capture evidence/<new-directory>` for fresh review pictures and the opening comparison. Normal checks use session scratch. Use `--group=provinces` for local management, movement and occupation or `--group=provincial-duration` to verify all 400 turns with local governments. Use `--group=privacy` to test disclosure links, data removal, framed loading and opt-in with remote requests intercepted, `--group=fronts` for formations, missions and research, `--group=first` for the opening screen and save recovery, or `--group=nations`, `--group=review`, `--group=beacons`, `--group=flows`, `--group=signals`, `--group=log`, `--group=campaign`, `--group=operations` or `--group=legacy` to run a single group. With the original v0.1 through v0.10 offline archives available, `npm run check -- --legacy` generates and upgrades autosaves and manual checkpoints from all ten versions in a disposable browser.

## Scope and next work

The first campaign covers the modern era. The strategic map uses countries and selected sea links. Provincial command adds local development and occupation within that geography. Intelligence hides forces, while borders stay visible. A division is the unit of combat. Fleets patrol routes from bases. Air wings fly cover or supply missions. Air strikes use shared national stocks. Alliances use a fixed menu of terms. Local stability affects recovery costs. There are no revolts or shared command of armies. Individual vessels and aircraft, cargo limits, tactical battles, multiplayer, historical maps and cloud saves are outside this build. Before adding another era, separate the remaining modern rules and language in the engine and interface, register period-specific borders and data, and test migration and save isolation. The live roadmap is in the journal.
