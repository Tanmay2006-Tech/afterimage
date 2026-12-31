// One verified solving route per level, used by the Hint button. Checked by tests/hints.cjs.
window.AfterimageHints = Object.freeze([
  'up up loop right up up right right up up right',
  'up up up loop right up up up right right up right',
  'up up loop right up up right right up loop up wait right up right right right right up up',
  'up up loop right up up right right up up right',
  'up up up up loop right up up up up right right right'
].map(route => Object.freeze(route.split(' '))));
