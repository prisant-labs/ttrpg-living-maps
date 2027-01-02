import { Group } from 'three'
import { roomLayout } from './detail-walk-layout.mjs'
import { forge } from './scene-mesh.mjs'

// Each oak leaf slides along the wall. No swept hinge area or hidden change
// to the survey. Guided views with no door state keep every passage clear.
export function detailDoors(scene,world) {
  const leaves=[]
  for(const site of world.sites){
    const theta=-(site.angle??0)*Math.PI/180
    const {doors}=roomLayout(site,world.nodes)
    for(const {id,side} of doors){
      const node=world.nodes.find(n=>n.id===id)
      const portal=new Group()
      portal.position.set(node.x,node.y,node.z)
      portal.rotation.y=theta+side*Math.PI/2
      portal.name='Door '+id
      scene.add(portal)
      for(const half of [-1,1]){
        const leaf=new Group()
        leaf.position.z=-.04
        const {use,box,beam,lathe,finish}=forge(leaf)
        use('timber')
        for(let i=0;i<5;i++)box([0x8a5133,0x70432a,0x80482d][i%3],.2*(i-2),1.225,0,.198,2.44,.108)
        for(const face of [-1,1]){
          const z=.067*face
          use('hardware')
          for(const y of [.27,2.15]){
            box(0x322d2b,0,y,z,.96,.096,.025)
            for(const x of [-.39,-.13,.13,.39])box(0xce995b,x,y,.083*face,.024,.025,.012)
          }
          use('timber')
          beam(0x5a3622,[-.43*half,.33,z],[.43*half,2.09,z],.11,.034)
          use('hardware')
          box(0x312a24,-.33*half,1.06,z,.14,.28,.043)
          lathe(0xe8ae59,-.33*half,1.01,.115*face,.059,.067,.105,8)
        }
        finish()
        portal.add(leaf)
        leaves.push({leaf,id,half,narrow:(side%2?site.d:site.w)<4.25})
      }
    }
  }
  function syncDoors(open) {
    for(const {leaf,id,half,narrow} of leaves){
      const clear=open===undefined||open.includes(id)
      leaf.position.x=half*(clear?1.53:.5)
      leaf.visible=!(clear&&narrow)
    }
  }
  syncDoors()
  return syncDoors
}
