const test = require('brittle')
const { Readable, getStreamError } = require('../')
const StreamError = require('../lib/errors')

test('streams are async iterators', async function (t) {
  const data = ['a', 'b', 'c', null]
  const expected = data.slice(0)

  const r = new Readable({
    read(cb) {
      this.push(data.shift())
      cb(null)
    }
  })

  for await (const chunk of r) {
    t.is(chunk, expected.shift())
  }

  t.is(expected.shift(), null)
})

test('break out of iterator', async function (t) {
  const r = new Readable({
    read(cb) {
      this.push('tick')
      cb(null)
    },
    destroy(cb) {
      t.pass('destroying')
      cb(null)
    }
  })

  let runs = 10

  for await (const chunk of r) {
    t.is(chunk, 'tick')
    if (--runs === 0) break
  }
})

test('throw out of iterator', async function (t) {
  const r = new Readable({
    read(cb) {
      this.push('tick')
      cb(null)
    },
    destroy(cb) {
      t.pass('destroying')
      cb(null)
    }
  })

  let runs = 10

  await t.exception(async function () {
    for await (const chunk of r) {
      t.is(chunk, 'tick')
      if (--runs === 0) throw new Error('stop')
    }
  })
})

test('intertesting timing', async function (t) {
  const r = new Readable({
    read(cb) {
      setImmediate(() => {
        this.push('b')
        this.push('c')
        this.push(null)
        cb(null)
      })
    },
    destroy(cb) {
      t.pass('destroying')
      cb(null)
    }
  })

  r.push('a')

  const iterated = []

  for await (const chunk of r) {
    iterated.push(chunk)
    await new Promise((resolve) => setTimeout(resolve, 10))
  }

  t.alike(iterated, ['a', 'b', 'c'])
})

test('intertesting timing with close', async function (t) {
  t.plan(3)

  const r = new Readable({
    read(cb) {
      setImmediate(() => {
        this.destroy(new Error('stop'))
        cb(null)
      })
    },
    destroy(cb) {
      t.pass('destroying')
      cb(null)
    }
  })

  r.push('a')

  const iterated = []

  await t.exception(async function () {
    for await (const chunk of r) {
      iterated.push(chunk)
      await new Promise((resolve) => setTimeout(resolve, 10))
    }
  })

  t.alike(iterated, ['a'])
})

test('cleaning up a closed iterator', async function (t) {
  const r = new Readable()
  r.push('a')
  t.plan(1)

  const fn = async () => {
    for await (const chunk of r) {
      // eslint-disable-line
      r.destroy()
      await new Promise((resolve) => r.once('close', resolve))
      t.is(chunk, 'a')
      return
    }
  }
  await fn()
})

test('using abort controller', { skip: !!global.Bare }, async function (t) {
  function createInfinite(signal) {
    let count = 0
    const r = new Readable({ signal })
    r.push(count)
    const int = setInterval(() => r.push(count++), 5000)
    r.once('close', () => clearInterval(int))
    return r
  }
  const controller = new AbortController()
  const inc = []
  setImmediate(() => controller.abort())

  let r
  await t.exception(async function () {
    r = createInfinite(controller.signal)
    for await (const chunk of r) {
      inc.push(chunk)
    }
  })

  t.alike(inc, [0])
  const err = getStreamError(r)
  t.ok(StreamError.isAborted(err))
})

test('from async iterator and to async iterator', async function (t) {
  const expected = []

  const stream = Readable.from(
    (async function* () {
      yield 'a'
      yield 'b'
    })()
  )

  for await (const data of stream) {
    expected.push(data)
  }

  t.alike(expected, ['a', 'b'])
})

test('break from async iterator without return', async function (t) {
  const stream = Readable.from({
    [Symbol.asyncIterator]() {
      return this
    },
    next() {
      return Promise.resolve({ value: 'a', done: false })
    }
  })

  for await (const data of stream) {
    t.is(data, 'a')
    break
  }

  t.ok(stream.destroyed)
})

test('destroy async iterator without return preserves error and closes', async function (t) {
  const stream = Readable.from({
    [Symbol.asyncIterator]() {
      return this
    },
    next() {
      return Promise.resolve({ value: 'a', done: false })
    }
  })
  const error = new Error('stop')
  let emittedError
  stream.on('error', (err) => {
    emittedError = err
  })
  const closed = new Promise((resolve) => stream.once('close', resolve))

  stream.destroy(error)
  await closed

  t.is(emittedError, error)
  t.is(getStreamError(stream), error)
})

test('break waits for async iterator cleanup', async function (t) {
  let finishCleanup
  let startedCleanup
  const started = new Promise((resolve) => {
    startedCleanup = resolve
  })
  const stream = Readable.from({
    [Symbol.asyncIterator]() {
      return this
    },
    next() {
      return Promise.resolve({ value: 'a', done: false })
    },
    return() {
      startedCleanup()
      return new Promise((resolve) => {
        finishCleanup = resolve
      })
    }
  })
  let closed = false
  stream.once('close', () => {
    closed = true
  })
  const consuming = (async () => {
    for await (const data of stream) {
      t.is(data, 'a')
      break
    }
  })()

  await started
  await new Promise((resolve) => setImmediate(resolve))
  t.absent(closed)
  finishCleanup({ done: true })
  await consuming
  t.ok(closed)
})

test('async iterator without return reaches EOF', async function (t) {
  let count = 0
  const stream = Readable.from({
    [Symbol.asyncIterator]() {
      return this
    },
    next() {
      return Promise.resolve(count++ === 0 ? { value: 'a', done: false } : { done: true })
    }
  })
  const values = []
  for await (const data of stream) values.push(data)
  t.alike(values, ['a'])
})
