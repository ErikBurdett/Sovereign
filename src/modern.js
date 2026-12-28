import data from '../assets/regions.json' with { type: 'json' }

// Geographic IDs, starting conditions, calendar and balance belong to the scenario.
export const modern = {
  id: 'modern-01',
  name: 'New World Order',
  year: 2027,
  months: 1,
  turns: 60,
  turnLimits: [60, 100, 150, 200, 250, 300, 350, 400],
  target: 40,
  objectives: {
    // Home power, two regional destinations and a local development priority.
    regions: {
      FRA: ['BEL', 'CHE', 'factory'],
      DEU: ['POL', 'CZE', 'lab'],
      GBR: ['IRL', 'ISL', 'port'],
      ESP: ['PRT', 'MAR', 'bank'],
      ITA: ['TUN', 'GRC', 'port'],
      TUR: ['GEO', 'BGR', 'bank'],
      RUS: ['KAZ', 'MNG', 'factory'],
      EGY: ['SDN', 'LBY', 'forum'],
      NGA: ['NER', 'CMR', 'plant'],
      ZAF: ['NAM', 'BWA', 'factory'],
      USA: ['CAN', 'CUB', 'lab'],
      MEX: ['GTM', 'BLZ', 'bank'],
      BRA: ['PER', 'COL', 'plant'],
      ARG: ['CHL', 'URY', 'forum'],
      IND: ['NPL', 'BGD', 'lab'],
      CHN: ['VNM', 'MNG', 'factory'],
      JPN: ['KOR', 'TWN', 'port'],
      AUS: ['NZL', 'PNG', 'airfield'],
      IDN: ['MYS', 'PHL', 'port'],
      IRN: ['IRQ', 'AZE', 'bank'],
    },
    rewards: { reach: { credits: 60, influence: 25 }, develop: { science: 30, industry: 30 } },
  },
  powers: {
    FRA: '#48caff',
    DEU: '#ff605e',
    GBR: '#b594ff',
    ESP: '#ffbc4b',
    ITA: '#46e5a0',
    TUR: '#f578ab',
    RUS: '#ec8052',
    EGY: '#7bd9c6',
    NGA: '#ef90a8',
    ZAF: '#95e675',
    USA: '#45a7ff',
    MEX: '#55ddaf',
    BRA: '#f6d45b',
    ARG: '#99ccff',
    IND: '#ff992f',
    CHN: '#fd6865',
    JPN: '#c2a1ff',
    AUS: '#70ddf3',
    IDN: '#95ce63',
    IRN: '#d898f9',
  },
  // A crossing is playable in either direction. A maritime expedition costs extra.
  crossings:
    `GBR-FRA GBR-NLD GBR-NOR GBR-ISL ISL-CAN IRL-ISL ESP-MAR ITA-TUN ITA-MLT MLT-LBY ITA-GRC GRC-CYP CYP-TUR CYP-LBN CYP-EGY NOR-DNK SWE-DNK SWE-FIN EST-FIN ALB-ITA PRT-CPV CPV-SEN CPV-BRA SAU-EGY YEM-DJI ARE-IRN BHR-SAU QAT-BHR YEM-SOM
 MDG-MOZ MDG-COM COM-TZA MUS-MDG MUS-MDV MDV-LKA MDV-IND LKA-IND
 RUS-USA RUS-JPN JPN-KOR JPN-TWN TWN-CHN TWN-PHL KOR-CHN PHL-IDN PHL-MYS PHL-VNM MYS-SGP SGP-IDN IDN-AUS AUS-PNG AUS-NZL PNG-SLB SLB-VUT VUT-FJI NZL-FJI FJI-USA
 BHS-USA BHS-CUB CUB-USA CUB-MEX CUB-HTI CUB-JAM JAM-HTI JAM-COL DOM-BRB BRB-TTO TTO-VEN USA-JPN NZL-CHL`
      .trim()
      .split(/\s+/),
  troops: {
    infantry: {
      name: 'Infantry',
      short: 'INF',
      tone: '#63ddff',
      symbol: 'UCI',
      credits: 20,
      industry: 12,
      effect: 'Line troops. Robotics and training centers increase the batch.',
    },
    armor: {
      name: 'Armor',
      short: 'ARM',
      tone: '#ffbd61',
      symbol: 'UCA',
      credits: 32,
      industry: 22,
      effect: '+1 attack each on supplied land approaches.',
    },
    artillery: {
      name: 'Artillery',
      short: 'ART',
      tone: '#ff817c',
      symbol: 'UCF',
      credits: 28,
      industry: 18,
      effect: '+1 attack each against capitals and forts.',
    },
    marines: {
      name: 'Marines',
      short: 'MAR',
      tone: '#64f3cc',
      symbol: 'UCIM',
      credits: 26,
      industry: 16,
      effect: '+1.5 attack each on sea crossings.',
    },
    aviation: {
      name: 'Aviation',
      short: 'AVN',
      tone: '#f2a3ef',
      symbol: 'UCV',
      credits: 35,
      industry: 22,
      effect: '+1 attack per wing from a supplied origin. Doubled under air cover.',
    },
    coastal: {
      name: 'Coastal',
      short: 'CST',
      tone: '#90acff',
      symbol: 'UCFM',
      credits: 24,
      industry: 16,
      effect: '+2 defense per group against a sea landing.',
    },
    guards: {
      name: 'Guards',
      short: 'GRD',
      tone: '#be9bff',
      symbol: 'UCD',
      credits: 24,
      industry: 16,
      effect: '+1 defense each while holding territory.',
    },
    engineers: {
      name: 'Engineers',
      short: 'ENG',
      tone: '#d0e96d',
      symbol: 'UCE',
      credits: 24,
      industry: 15,
      effect:
        '+1.5 attack each against forts. A garrison with engineers recovers 15 extra stability per turn.',
    },
  },
  initialRoles: ['armor', 'armor', 'artillery', 'marines'],
  strikes: {
    start: { munitions: 4, kits: 2 },
    capacity: { munitions: 8, kits: 3 },
    drone: { munitions: 1, kits: 1, credits: 6 },
    bomb: { munitions: 3, credits: 14 },
  },
  branches: [
    [
      'Operations',
      'Waypoints',
      '#70daff',
      ['robotics', 'logistics', 'medicine', 'autonomy', 'resupply'],
    ],
    ['Intelligence', 'Radar', '#b6a0ff', ['sensors', 'precision', 'drones', 'shields', 'fusion']],
    ['Industry', 'Factory', '#ffc379', ['grid', 'networks', 'finance', 'exchange', 'materials']],
    ['Forces', 'Shield', '#69e5bd', ['training', 'combined', 'landing', 'siege', 'mobility']],
    ['Air strike', 'Plane', '#ff9884', ['magazines', 'range', 'fabrication', 'payload', 'swarm']],
    ['Protection', 'ShieldPlus', '#96beff', ['bunkers', 'jamming', 'shelters', 'blackout', 'aegis']],
    ['Power', 'Zap', '#f9d974', ['storage', 'district', 'island', 'smallreactor', 'stellar']],
    ['Networks', 'Network', '#83d1ff', ['fiber', 'civic', 'telemetry', 'cloud', 'holo']],
    ['Maritime', 'Ship', '#67ecca', ['convoy', 'hydro', 'shipping', 'landingcraft', 'dock']],
    ['Orbit', 'Orbit', '#78d9fc', ['relay', 'solar', 'lunar', 'skyhook', 'mirrors']],
    ['Biosphere', 'Leaf', '#9ee499', ['vertical', 'carbon', 'coral', 'mycelium', 'accord']],
    ['Machines', 'Cpu', '#e4a4ff', ['micro', 'print', 'medbots', 'ghost', 'command']],
    [
      'Counterintelligence',
      'Eye',
      '#77ebd3',
      ['camouflage', 'silence', 'multispectral', 'adaptive', 'radar'],
    ],
  ],
  tech: {
    magazines: ['Munitions plants', 'Produce two munitions per turn instead of one.', 28, null],
    range: ['Long-range aviation', 'Bombers can reach one additional territory away.', 48, 'magazines'],
    fabrication: [
      'Drone fabrication',
      'Replace one drone kit every turn instead of every other turn.',
      36,
      'magazines',
    ],
    payload: [
      'Heavy payloads',
      'Bombing runs inflict up to three division losses instead of two.',
      72,
      'range',
    ],
    swarm: [
      'Drone swarms',
      'Drone strikes inflict up to two division losses instead of one.',
      92,
      ['payload', 'fabrication'],
    ],
    bunkers: ['Bunkers', 'A fort prevents one division loss from each bombing run.', 26, null],
    jamming: ['Signal jamming', 'Prevent one division loss from each drone strike.', 46, 'bunkers'],
    shelters: [
      'Dispersal shelters',
      'Cut the defense penalty after a bombing run from 25% to 10%.',
      42,
      'bunkers',
    ],
    blackout: ['Signal blackout', 'Deny the recon bonus from incoming drone strikes.', 62, 'jamming'],
    aegis: [
      'Air defense network',
      'Territories with an airfield prevent one extra loss from either strike.',
      90,
      ['blackout', 'shelters'],
    ],
    sensors: [
      'Orbital imaging',
      'Unlock satellite coverage of foreign garrisons. Scout to see through concealment.',
      28,
      null,
    ],
    robotics: ['Robotics', 'Recruit 5 infantry at a time instead of 3.', 34, null],
    grid: ['Smart grids', 'Double the output of all industrial parks.', 26, null],
    logistics: ['Joint logistics', 'No crossing fees.', 54, 'robotics'],
    precision: ['Precision guidance', '+30% attack.', 52, 'sensors'],
    networks: ['Global networks', '+8 influence per turn. Integration costs 10 less.', 52, 'grid'],
    shields: ['Integrated defense', '+35% defense.', 84, 'precision'],
    autonomy: ['Automation', '+20 credits per turn.', 92, 'logistics'],
    medicine: [
      'Field medicine',
      'Save one division when a victory would cost at least three.',
      46,
      'robotics',
    ],
    resupply: [
      'Rapid resupply',
      'Remove isolated recruitment surcharges and the isolation attack penalty.',
      98,
      ['autonomy', 'medicine'],
    ],
    drones: [
      'Recon drones',
      'Scouting costs 4 credits and the attack bonus rises to 40%.',
      38,
      'sensors',
    ],
    fusion: [
      'Sensor fusion',
      'Air cover adds 15 more percentage points on attack and defense.',
      88,
      ['shields', 'drones'],
    ],
    finance: ['Digital banking', 'Each operating bank earns 6 more credits per turn.', 40, 'grid'],
    exchange: ['Trade corridors', '+5 credits per turn per trade pact or alliance.', 62, 'networks'],
    materials: [
      'Advanced materials',
      'Each operating industrial park produces 4 more industry per turn.',
      78,
      ['exchange', 'finance'],
    ],
    training: ['Specialist training', 'Specialist batches cost 5 less industry.', 20, null],
    combined: ['Combined arms', '+15% attack with infantry and armor together.', 42, 'training'],
    landing: [
      'Amphibious drills',
      'Marines add another 1.5 attack each on sea crossings.',
      38,
      'training',
    ],
    siege: [
      'Siege systems',
      '+1 more attack per artillery against capitals and forts.',
      64,
      'combined',
    ],
    mobility: [
      'Rapid deployment',
      'Friendly division transfers cost credits only, with no order required.',
      82,
      ['siege', 'landing'],
    ],
    storage: ['Grid storage', '+4 industry per turn.', 95, 'grid'],
    district: ['District heating', 'Each power plant earns 4 credits per turn.', 145, 'storage'],
    island: ['Island grids', 'Each isolated territory earns 3 credits per turn.', 145, 'storage'],
    smallreactor: ['Microreactors', 'Power plants add 4 science per turn.', 205, 'district'],
    stellar: [
      'Stellarator fusion',
      'Gain 12 industry per turn. Industrial parks produce 3 more.',
      340,
      ['smallreactor', 'island'],
    ],
    fiber: ['Fiber backbone', 'Gain 4 science per turn.', 95, 'networks'],
    civic: ['Civic identity', 'Integrate independent neighbors for 8 less influence.', 130, 'fiber'],
    telemetry: [
      'Live telemetry',
      'Scout for 2 fewer credits. Recon lasts one more turn.',
      125,
      'fiber',
    ],
    cloud: ['Cloud exchanges', 'Trade pacts and alliances add 3 science per turn each.', 195, 'civic'],
    holo: [
      'Holographic staff',
      'Air cover adds 10 percentage points. Gain 8 influence per turn.',
      315,
      ['cloud', 'telemetry'],
    ],
    convoy: ['Fleet scheduling', 'Fleet deployments cost 8 fewer credits.', 85, 'landing'],
    hydro: ['Ocean observatories', 'Naval bases produce 3 science per turn.', 140, 'convoy'],
    shipping: ['Smart freight', 'Earn 4 more credits per active escort.', 135, 'convoy'],
    landingcraft: ['Lift fans', 'Gain 10% attack on sea crossings.', 195, 'hydro'],
    dock: [
      'Robotic drydocks',
      'Each naval base earns 5 industry and 5 credits per turn.',
      305,
      ['landingcraft', 'shipping'],
    ],
    relay: [
      'Orbital relays',
      'Drones can strike two hops from a supplied base.',
      120,
      ['sensors', 'fabrication'],
    ],
    solar: ['Orbital solar arrays', 'Each power plant adds 3 industry per turn.', 185, 'relay'],
    lunar: [
      'Lunar foundries',
      '+8 industry per turn. Timber and iron workshops gain 1 more.',
      180,
      'relay',
    ],
    skyhook: ['Skyhook logistics', 'Reduce invasion costs by 5 credits per origin.', 255, 'solar'],
    mirrors: [
      'Mirror satellites',
      'Scouting adds another 25 percentage points to attack.',
      395,
      ['skyhook', 'lunar'],
    ],
    vertical: [
      'Vertical farms',
      'Recruit for 3 fewer credits. Grain markets gain 1 credit.',
      110,
      ['grid', 'medicine'],
    ],
    carbon: ['Carbon capture', '+6 credits per turn. Oil markets gain 1 more.', 165, 'vertical'],
    coral: ['Living concrete', 'Forts add 2 more defense. Redoubts add 1 more.', 165, 'vertical'],
    mycelium: ['Mycelial computing', 'Each operating research campus gains 4 science.', 250, 'carbon'],
    accord: [
      'Climate compact',
      '+6 influence and 6 more credits per pact each turn. Luxury and spice councils gain 1 influence.',
      365,
      ['mycelium', 'coral'],
    ],
    micro: [
      'Molecular printers',
      'Specialists cost 4 less industry. Silicon and lithium academies gain 1 science.',
      125,
      ['robotics', 'training'],
    ],
    print: ['Mobile foundries', 'Replenish one extra munition per turn.', 175, 'micro'],
    medbots: [
      'Rescue swarms',
      'Save one more division when a victory would cost at least two.',
      190,
      'micro',
    ],
    ghost: [
      'Decoy formations',
      'Lose a third of committed troops on defeat instead of half, rounded up.',
      275,
      'print',
    ],
    command: ['Machine command', 'Breakthroughs no longer reduce attack.', 420, ['ghost', 'medbots']],
    camouflage: [
      'Field camouflage',
      'Screen 25% of provinces. Screened fronts gain 15% defense. Set priorities on the Intel map.',
      48,
      'sensors',
    ],
    silence: ['Emission control', 'Screen 50% of provinces against basic imaging.', 86, 'camouflage'],
    multispectral: ['Multispectral imaging', 'Reduce rival concealment by one tier.', 96, 'camouflage'],
    adaptive: ['Adaptive camouflage', 'Screen 75% of provinces against basic imaging.', 172, 'silence'],
    radar: [
      'Radar imaging',
      'Reduce rival concealment by two tiers. Scout to clear the last tier.',
      235,
      ['adaptive', 'multispectral'],
    ],
  },
  diplomacy: {
    tradeTurns: 5,
    tradePrice: 18,
    revenue: 8,
    allianceTurns: 8,
    alliancePrice: 32,
    upgradePrice: 16,
    invitationPrice: 12,
    defense: 20,
    embargoTurns: 3,
    sanctionTurns: 4,
    sanctionPrice: 12,
    sanctionUpkeep: 2,
    sanctionPenalty: 8,
    offerTurns: 2,
    offerInterval: 6,
    aid: 20,
    aidPrice: 12,
    pressureGap: 2,
    payment: 24,
    maxPayment: 60,
  },
  recovery: {
    unrest: 60,
    upkeep: 4,
    supply: 20,
    garrison: 4,
    security: 10,
    culture: 20,
    relief: 40,
    cost: { credits: 15, influence: 12 },
  },
  air: {
    sortie: { credits: 10, industry: 4 },
    isolatedAttack: 20,
    extraRecruit: { credits: 10, industry: 4 },
  },
  navy: {
    deploy: { credits: 12, industry: 4 },
    escort: 6,
    penalty: 8,
    support: 30,
  },
  sites: 3,
  rush: { credits: 18, industry: 5 },
  buildings: {
    factory: {
      name: 'Industrial park',
      resource: 'industry',
      base: { credits: 24, industry: 8, turns: 2, bonus: 6 },
      upgrade: { credits: 45, industry: 18, turns: 2, bonus: 10, requires: 'grid' },
    },
    lab: {
      name: 'Research campus',
      resource: 'science',
      base: { credits: 34, industry: 8, turns: 1, bonus: 6 },
      upgrade: { credits: 52, industry: 18, turns: 2, bonus: 12, requires: 'sensors' },
    },
    bank: {
      name: 'Trade hub',
      resource: 'credits',
      base: { credits: 30, industry: 6, turns: 1, bonus: 10 },
      upgrade: { credits: 48, industry: 15, turns: 2, bonus: 20, requires: 'logistics' },
    },
    forum: {
      name: 'Cultural center',
      resource: 'influence',
      base: { credits: 28, industry: 8, turns: 1, bonus: 5 },
      upgrade: { credits: 42, industry: 16, turns: 2, bonus: 9, requires: 'networks' },
    },
    fort: {
      name: 'Fortifications',
      base: { credits: 20, industry: 14, turns: 2, bonus: 5 },
      upgrade: { credits: 38, industry: 24, turns: 2, bonus: 9, requires: 'shields' },
    },
    barracks: {
      name: 'Training center',
      base: { credits: 36, industry: 16, turns: 2, bonus: 2 },
      upgrade: { credits: 54, industry: 24, turns: 3, bonus: 4, requires: 'robotics' },
    },
    airfield: {
      name: 'Airfield',
      base: { credits: 38, industry: 16, turns: 2, bonus: 25 },
      upgrade: { credits: 62, industry: 24, turns: 3, bonus: 40, requires: 'sensors' },
    },
    port: {
      name: 'Naval base',
      requiresSea: true,
      base: { credits: 42, industry: 18, turns: 2, bonus: 25 },
      upgrade: { credits: 64, industry: 26, turns: 3, bonus: 45, requires: 'precision' },
    },
    plant: {
      name: 'Power station',
      base: { credits: 48, industry: 20, turns: 3, bonus: 50 },
      upgrade: { credits: 76, industry: 30, turns: 3, bonus: 100, requires: 'grid' },
    },
  },
}
export const regions = structuredClone(data)
export const ids = Object.keys(regions)
for (const link of modern.crossings) {
  const [a, b] = link.split('-')
  if (regions[a].land.includes(b)) continue
  regions[a].sea.push(b)
  regions[b].sea.push(a)
}
for (const r of Object.values(regions)) r.near = [...r.land, ...r.sea]
export const name = (id) => regions[id]?.name ?? 'Independent'
const dateFormat = new Intl.DateTimeFormat('en-US', {
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
})
export function calendar(turn) {
  return dateFormat.format(Date.UTC(modern.year, (turn - 1) * modern.months, 1))
}

// Keep the original scenario's scripted powers. A minor start adds exactly one
// active faction. Remaining independent garrisons can still join by treaty.
export const majorIds = Object.keys(modern.powers)
export const activePowers = (player) => (majorIds.includes(player) ? majorIds : [...majorIds, player])

// Assign stable, distinct political colors. Color the most connected regions
// first, maximizing distance from established neighbors and nearby countries.
const channels = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
const palette = Array.from({ length: 360 }, (_, h) => {
  const channel = (shift) => Math.round(162 + Math.cos(((h + shift) * Math.PI) / 180) * 78)
  return [channel(0), channel(-120), channel(120)]
})
const assigned = Object.fromEntries(majorIds.map((p) => [p, channels(modern.powers[p])]))
const dist = (a, b) => 2 * (a[0] - b[0]) ** 2 + 3 * (a[1] - b[1]) ** 2 + 2 * (a[2] - b[2]) ** 2
const minorIds = ids
  .filter((id) => !modern.powers[id])
  .sort((a, b) => regions[b].near.length - regions[a].near.length)
const used = new Set(Object.values(modern.powers))
const hex = (rgb) => '#' + rgb.map((c) => c.toString(16).padStart(2, '0')).join('')
const nationalColors = { ...modern.powers }
for (const p of minorIds) {
  const r = regions[p]
  const neighbors = r.near.filter((id) => assigned[id]).map((id) => assigned[id])
  const nearby = Object.keys(assigned)
    .filter((id) => {
      const [lon, lat] = regions[id].pos
      const dx = Math.abs(r.pos[0] - lon)
      return Math.hypot(Math.min(dx, 360 - dx) * Math.cos((lat * Math.PI) / 180), lat - r.pos[1]) < 13
    })
    .map((id) => assigned[id])
  let best = -1
  for (let i = 0; i < palette.length; i++) {
    const rgb = palette[i]
    if (used.has(hex(rgb))) continue
    const score =
      Math.min(180000, ...neighbors.map((other) => dist(rgb, other))) +
      0.28 * Math.min(120000, ...nearby.map((other) => dist(rgb, other))) +
      ((i * 37 + ids.indexOf(p) * 73) % 360)
    if (score > best) {
      best = score
      assigned[p] = rgb
    }
  }
  nationalColors[p] = hex(assigned[p])
  used.add(nationalColors[p])
  // Prefer independent neighbors. For an enclave, plan the second objective
  // through its sole exit. The first destination always borders the player.
  const byIndependence = (a, b) => Number(!!modern.powers[a]) - Number(!!modern.powers[b])
  const [a, next] = [...r.near].sort(byIndependence)
  const b = next ?? regions[a].near.filter((n) => n !== p).sort(byIndependence)[0]
  const building = regions[a].sea.length ? 'port' : r.land.length > 3 ? 'factory' : 'lab'
  modern.objectives.regions[p] = [a, b, building]
}
modern.colors = nationalColors
