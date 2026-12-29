// Profiles describe local conditions. Placement, collision and editing rules
// are shared across sites. Landmark tuples give name, span, depth and pitch in plan.
export const places = {
  canopy: {
    name: 'Aureleaf', description: 'The canopy crossing', tradition: 'elven',
    width: 32, bend: 10, fall: 64, deck: 23, grade: 7, estuary: 4,
    setback: 72, roof: '#147b73', roofs: ['#186461','#26977e','#438377','#bd8231'],
    land: ['#758d4a','#9eb45f','#446746'], rock: '#797b65', forest: 290,
    landmarks: [['Starling House', 32, 32, -.32], ['The Elm Crown', 36, 28, .45]]
  },
  forge: {
    name: 'Cinderdeep', description: 'The mountain hold', tradition: 'dwarven',
    width: 24, bend: -8, fall: 89, deck: 15, grade: 16, estuary: 8,
    setback: 69, roof: '#914521', roofs: ['#934432','#4a4e64','#bd6332','#476479'],
    land: ['#887366','#b9987c','#795c52'], rock: '#564d58', forest: 85,
    landmarks: [['The Brazen Anvil', 40, 36, -.2], ['The Rune Vault', 36, 32, .34]]
  },
  port: {
    name: 'Brinewick', description: 'The river port', tradition: 'human',
    width: 48, bend: 5, fall: 40, deck: 4, grade: 4, estuary: 64,
    setback: 84, roof: '#ac4730', roofs: ['#893e32','#b86736','#23656a','#45547a'],
    land: ['#8d9e58','#babc6f','#789260'], rock: '#948269', forest: 140,
    landmarks: [['The Tern & Bell', 36, 28, -.42], ['Mariner House', 32, 36, .23]]
  }
}
