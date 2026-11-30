var app = require('./app')

var srv = app.createServer()

var port = process.env.PORT || 3000
srv.listen(port, function () { console.log('listening on ' + port) })
