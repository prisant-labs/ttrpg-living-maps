const scene = document.querySelector('#scene')
const launch = document.querySelector('#launch')
const views = [
  ['plan-rain','Flood map of Tidevault','plan&tide=high&weather=rain','flood map'],
  ['high-rain',scene.alt,'high&tide=high&weather=rain','storm view'],
  ['quay','A sailing boat at the quay','quay','quay view']
]
const buttons = document.querySelectorAll('.switch button')
buttons.forEach((button,index) => button.onclick = () => {
  const [file,alt,query,label] = views[index]
  scene.src = '../showcase/assets/10-port-' + file + '.jpg'
  scene.alt = alt
  launch.href = '../labs/waves/riverlands/index.html?wave=10&world=port&view=' + query
  launch.firstChild.textContent = 'Open the ' + label + ' '
  buttons.forEach(item => item.setAttribute('aria-pressed',item === button))
})

const trace = document.querySelector('#trace')
const statusLine = document.querySelector('#status')
function draw(parent,tag,attributes = {}) {
  const node = document.createElementNS(trace.namespaceURI,tag)
  for (const [key,value] of Object.entries(attributes)) node.setAttribute(key,value)
  parent.append(node)
  return node
}
function layer(label) {
  const group = draw(trace,'g')
  const button = document.createElement('button')
  button.textContent = label
  button.setAttribute('aria-pressed',true)
  button.onclick = () => {
    const visible = button.getAttribute('aria-pressed') !== 'true'
    group.style.display = visible ? '' : 'none'
    button.setAttribute('aria-pressed',visible)
  }
  document.querySelector('#layers').append(button)
  return group
}
async function survey() {
  const response = await fetch('../labs/waves/riverlands/wave-10.json')
  const {map} = await response.json()
  const samples = map.river.samples
  const left = samples.map(s => [s.x-s.width/2,s.z])
  const right = samples.map(s => [s.x+s.width/2,s.z]).reverse()
  draw(layer('River'),'polygon',{points:left.concat(right).join(' '),fill:'#286777',stroke:'#76cce0'})
  const roads = layer('Roads')
  for (const road of map.roads) {
    draw(roads,'polyline',{points:road.points.join(' '),fill:'none',stroke:'#b1a284','stroke-width':road.width,'stroke-linejoin':'round'})
  }
  const buildings = layer('Buildings')
  for (const b of map.buildings) {
    draw(buildings,'polygon',{points:b.footprint.join(' '),fill:b.roof,stroke:'#ffe8c3'})
  }
  const [cx,cy] = map.buildings.find(b => b.id === 'west').origin
  draw(buildings,'circle',{cx,cy,r:29,stroke:'#ffd176','stroke-width':2,fill:'none'})
  draw(buildings,'text',{x:cx,y:cy-37,fill:'#ffd176','text-anchor':'middle','font-size':14}).textContent = 'The Tern & Bell'
  statusLine.textContent = samples.length + ' river samples · ' + map.roads.length + ' paths · ' + map.buildings.length + ' buildings'
}
survey().catch(() => statusLine.textContent = 'Survey unavailable. Open the town JSON to inspect the coordinates.')
