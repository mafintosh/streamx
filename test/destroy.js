const test = require('brittle')
const { Duplex } = require('../')

test('destroy is never sync', function (t) {
  t.plan(1)

  let openCb = null

  const s = new Duplex({
    open(cb) {
      openCb = cb
    },
    predestroy() {
      openCb(new Error('stop'))
    }
  })

  s.resume()
  setImmediate(() => {
    s.destroy()
    s.on('close', () => t.pass('destroy was not sync'))
  })
})

test('closed is true once close has been emitted', async function (t) {
  const s = new Duplex()

  s.destroy()

  t.is(s.closed, false)

  await new Promise((resolve) => s.once('close', resolve))

  t.is(s.closed, true)
})

test('errored is the destroy error, or null for a clean destroy', function (t) {
  const failed = new Duplex()
  const clean = new Duplex()

  failed.on('error', () => {})

  t.is(failed.errored, null)

  failed.destroy(new Error('boom'))
  clean.destroy()

  t.is(failed.errored.message, 'boom')
  t.is(clean.errored, null)
})
