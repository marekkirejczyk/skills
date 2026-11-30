// Runs every test file of this layer in one process: a process per file costs
// more CPU than all of this layer's tests together.
const fs = require('fs')
const path = require('path')

const directory = path.join(__dirname, 'routes')
for (const file of fs.readdirSync(directory).filter((name) => name.endsWith('.test.js')).sort()) {
  require(path.join(directory, file))
}
