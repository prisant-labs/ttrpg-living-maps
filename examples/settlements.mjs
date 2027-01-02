import {rng} from '../engine/generation/random.mjs'
import {validate} from '../engine/settlements/model.mjs'

const cultures = ['elven', 'dwarven', 'gnomish']
const roofs = ['verdigris', 'clay', 'slate']
const point = (id, name, x, z, y) => ({id,name,x,y,z})
const edge = (a,b,width = 4,kind = 'street',id = a + '-' + b) => ({id,a,b,width,kind})
const tile = (west,east,north,south,y) =>
  ({x:(west+east)/2, z:(north+south)/2, y, w:east-west, d:south-north})

// Projection of an approved three-terrace survey. Only this boundary knows
// the old route order and field names. The shared model has no harbor rules.
export function fromPort(raw) {
  const {terraces,channel:c,bridge,door,stair,route,sites} = raw
  if (raw.revision !== 1 || (Object.hasOwn(raw,'formatVersion') && raw.formatVersion !== 2) ||
      raw.units !== 'illustrative metres' || raw.axes !== 'x east, z south, y elevation' ||
      sites.some(s => Object.hasOwn(s,'angle') || Object.hasOwn(s,'locked')) ||
      terraces.length !== 3 || route.length !== 8 || !sites.some(s => s.id === door.site) ||
      route.some(p => p.length !== 3 || !p.every(Number.isFinite)) ||
      route[6][0] !== door.x || route[6][2] !== door.z ||
      !route.slice(3,6).every(([x,y,z]) => z === bridge.z && y === bridge.y) ||
      !(route[3][0] <= bridge.west && bridge.west < c.west && c.west < route[4][0] &&
        route[4][0] < c.east && c.east < bridge.east && bridge.east <= route[5][0])) {
    throw new TypeError('Expected a surveyed port crossing')
  }
  // This reader projects axis-aligned lots. Touching a bank is legal, but
  // a centre point alone cannot prove that every corner has support.
  for (const {x,y,z,w,d} of sites) {
    const west=x-w/2, east=x+w/2, north=z-d/2, south=z+d/2
    const supported=terraces.some(t=>t.y===y && west>=t.west && east<=t.east &&
      north>=t.north && south<=t.south)
    if (!supported || (west<c.east && east>c.west && north<c.mouth && south>c.head))
      throw new TypeError('Port lot needs a dry foundation on one terrace')
  }
  const bounds = {
    west: Math.min(...terraces.map(t => t.west)), east: Math.max(...terraces.map(t => t.east)),
    north: Math.min(...terraces.map(t => t.north)), south: c.mouth + 18
  }
  const land = terraces.flatMap(t => t.south <= c.head ?
    [tile(t.west,t.east,t.north,t.south,t.y)] :
    [tile(t.west,c.west,t.north,t.south,t.y), tile(c.east,t.east,t.north,t.south,t.y)])
  const width = c.east - c.west
  const water = [[c.head,width],[c.mouth,width],[c.mouth+1,bounds.east-bounds.west],
    [bounds.south,bounds.east-bounds.west]].map(([z,width]) => ({x:(c.west+c.east)/2,z,y:c.level,width}))
  const inn = sites.find(s => s.id === door.site)
  const waypoint = (i,id,name) => point(id,name,route[i][0],route[i][2],route[i][1])
  // Split the straight crossing at its abutments instead of a mid-water stop.
  const nodes = [
    waypoint(0,'start','Upper ward'), waypoint(1,'top',stair.name), waypoint(2,'foot','Lower landing'),
    waypoint(3,'west','West quay'), point('near','West bank',bridge.west,bridge.z,bridge.y),
    point('far',bridge.name,bridge.east,bridge.z,bridge.y), waypoint(5,'east','East quay'),
    waypoint(6,'threshold','Doorstep'), waypoint(7,'inside',inn.name)
  ]
  const edges = [
    edge('start','top'), edge('top','foot',stair.width,'stair'), edge('foot','west'),
    edge('west','near'), edge('near','far',bridge.width,'bridge',bridge.id), edge('far','east'),
    edge('east','threshold'), edge('threshold','inside',door.width,'room')
  ]
  return validate({
    version:1, id:raw.key, name:raw.name, bounds, land, water, nodes, edges, start:'start', targets:['inside','far','west'],
    sites:sites.map(({id,name,x,y,z,w,d,floors,roof,type}) => ({
      id,name,x,y,z,w,d,floors,roof,doors:id === door.site ? ['threshold'] : [],
      culture:type === 'hall' ? 'dwarven' : type === 'belfry' ? 'gnomish' : 'elven'
    }))
  })
}

function building(id,name,x,z,y,w,d,i,doors) {
  return {id,name,x,y,z,w,d,doors,floors:2,roof:roofs[i],culture:cultures[i]}
}

// Frontage locations are deliberate. Each has an independent random stream,
// so changing a roof cannot consume the next site's height or street address.
function homes(seed, lots) {
  return lots.map(([x,z,y],i) => {
    const id = 'house-' + (i+1)
    const roll = rng(seed + '/' + id)
    return {...building(id,null,x,z,y,roll.pick([9,10,11]),roll.pick([8,9,10]),i%3,[]),
      floors:roll.pick([1,2,2,3]), roof:roll.pick(roofs)}
  })
}

// Choose a conservative terrace height at every road crossing and foundation.
// A deck above its supporting terrace remains at its surveyed elevation.
function terraces(world, height) {
  const {west,east,north,south} = world.bounds
  const byID = new Map(world.nodes.map(n => [n.id,n]))
  const roads = world.edges.map(e => [byID.get(e.a),byID.get(e.b),e.width/2,e.kind])
  const land = []
  for (let z=north; z<south; z+=10) {
    const channel = world.water.find(p => p.z === z)
    const next = world.water.find(p => p.z === z+10)
    const gaps = channel && next ? [(channel.x+next.x)/2-5, (channel.x+next.x)/2+5] : []
    for (let x=west; x<east; x+=20) {
      for (const [a,b] of gaps.length ? [[x,Math.min(x+20,gaps[0])],[Math.max(x,gaps[1]),x+20]] : [[x,x+20]]) {
        const right = Math.min(b,east)
        if (right-a < .1) continue
        let y = Math.floor(height((a+right)/2,z+5))
        for (const site of world.sites) {
          if (site.x+site.w/2 > a && site.x-site.w/2 < right &&
              site.z+site.d/2 > z && site.z-site.d/2 < z+10) y = Math.min(y,site.y)
        }
        for (const [p,q,r,kind] of roads) {
          // Lower both banks beneath the full span. The apron rises away
          // from the bridge so the crossing stays visible from eye level.
          if (kind === 'bridge') {
            const dx = Math.max(0,Math.min(p.x,q.x)-right,a-Math.max(p.x,q.x))
            const dz = Math.max(0,Math.min(p.z,q.z)-z-10,z-Math.max(p.z,q.z))
            const dist = Math.hypot(dx,dz)
            y = Math.min(y, Math.min(p.y,q.y)-1.5+Math.max(0,dist-9)*.28)
          }
          // Intersect each segment with the tile expanded by the road radius.
          let lo = 0, hi = 1
          for (const [start,end,min,max] of [[p.x,q.x,a-r,right+r],[p.z,q.z,z-r,z+10+r]]) {
            if (start === end) {
              if (start < min || start > max) hi = -1
              continue
            }
            const u = (min-start)/(end-start), v = (max-start)/(end-start)
            lo = Math.max(lo,Math.min(u,v))
            hi = Math.min(hi,Math.max(u,v))
          }
          if (hi >= lo) y = Math.min(y,p.y+(q.y-p.y)*(q.y >= p.y ? lo : hi))
        }
        land.push(tile(a,right,z,z+10,Math.floor(y*10)/10))
      }
    }
  }
  return land
}

export function ashbell(seed = 17) {
  const nodes = [
    point('gate','West gate',28,139,12), point('market','Market',101,137,17), point('rise','Rise',105,74,22),
    point('high-west','High west',142,74,24), point('high-east','High east',192,74,24),
    point('fork','Fork',242,112,20), point('hall-west','Hall west',290,87,24),
    point('low-east','Low east',210,183,10), point('low-west','Low west',160,183,10),
    point('forge-door','Forge door',101,208,12), point('mill-door','Mill door',256,203,8),
    point('grove','Grove',63,48,23), point('lane','East lane',286,157,14),
    point('mill-bend','Mill bend',289,203,8), point('hall-bend','Hall bend',263,87,24),
    point('hall-south','Hall south',301,96,24), point('hall','Guild hall',301,87,24),
    point('forge','Forge',101,214,12), point('mill','Mill',248,203,8)
  ]
  const edges = [
    edge('gate','market',5),edge('market','rise'),edge('rise','high-west'),
    edge('high-west','high-east',3.6,'bridge','high'),edge('high-east','fork'),
    edge('fork','hall-bend'),edge('hall-bend','hall-west'),edge('fork','low-east'),
    edge('low-east','low-west',2.4,'bridge','low'),edge('low-west','market'),
    edge('market','forge-door'),edge('rise','grove',1.8),edge('low-east','lane'),
    edge('fork','lane'),edge('lane','mill-bend'),edge('mill-bend','mill-door'),
    edge('hall-south','lane'),edge('hall-west','hall',2,'room'),edge('hall-south','hall',2,'room'),
    edge('mill-door','mill',2,'room'),edge('forge-door','forge',2,'room')
  ]
  const sites = [
    building('guild','Guild hall',301,87,24,22,18,0,['hall-west','hall-south']),
    building('smith','Forge',101,214,12,18,12,1,['forge-door']),
    building('wheel','Mill',248,203,8,16,14,2,['mill-door']),
    ...homes(seed,[
      [43,124,14],[60,123,16],[78,123,16],[51,154,13],[71,154,14],[87,154,16],
      [88,99,20],[89,81,22],[94,51,24],[118,59,24],[138,59,25],[121,94,21],
      [118,120,19],[124,134,18],[88,177,15],[88,197,13],[118,179,13],[119,196,12],
      [213,69,25],[229,79,24],[243,68,26],[266,71,25],[287,62,26],[311,60,27],
      [271,105,21],[279,123,19],[315,111,22],[308,136,18],[254,148,16],
      [229,190,10],[247,181,11],[272,181,11],[308,190,11]
    ])
  ]
  const water = Array.from({length:27},(_,i) => {
    const z = i*10
    return {x:Math.round(149+z*.24+5*Math.sin(z/37)),z,y:Math.round(20-z*.072),width:14}
  })
  const world = {version:1,id:'ashbell',name:'Ashbell Vale',bounds:{west:0,east:360,north:0,south:260},
    water,sites,nodes,edges,start:'gate',targets:['hall','mill','forge','grove']}
  world.land = terraces(world, (x,z) => 30-z*.096+4*Math.cos((x-81)/56)+7*Math.sin((x-125)/76))
  return validate(world)
}

export function dry(seed = 53) {
  const nodes = [
    point('pass','South pass',100,313,7),point('well','Well',100,251,13),
    point('west','Orchard',48,206,19),point('ridge','Ridge',80,112,27),
    point('square','Square',120,82,31),point('east','Switchback',168,167,23),
    point('north-door','Tower door',120,58,34),point('tower','Hill tower',120,50,34),
    point('yard','Clay yard',62,166,22),point('kiln-door','Kiln door',48,166,22),
    point('kiln','Kiln',40,166,22)
  ]
  const edges = [
    edge('pass','well'),edge('well','west'),edge('west','yard'),edge('yard','ridge'),edge('ridge','square'),
    edge('square','east'),edge('east','well'),edge('square','north-door'),
    edge('north-door','tower',2,'room'),edge('yard','kiln-door'),edge('kiln-door','kiln',2,'room')
  ]
  const sites = [
    {...building('watch','Hill tower',120,50,34,16,16,1,['north-door']),floors:4},
    building('pottery','Kiln',40,166,22,16,12,2,['kiln-door']),
    ...homes(seed,[
      [85,275,11],[114,266,12],[78,250,14],[124,247,15],[54,227,17],
      [74,208,20],[77,185,22],[82,162,24],[96,124,27],[63,108,27],
      [87,86,30],[97,63,32],[140,81,31],[162,119,28],[143,163,24],[133,184,22],[111,213,18]
    ])
  ]
  const world = {version:1,id:'hearth',name:'Hearth Tor',bounds:{west:0,east:210,north:0,south:340},
    water:[],sites,nodes,edges,start:'pass',targets:['tower','kiln','ridge']}
  world.land = terraces(world,(x,z) => 39-z*.103-7*Math.abs(x-110)/110)
  return validate(world)
}
