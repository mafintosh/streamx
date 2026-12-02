const test = require('brittle')
const StreamError = require('streamx/errors')

test('can make errors', function (t) {
  {
    const err = StreamError.STREAM_DESTROYED()

    t.is(err.code, 'STREAM_DESTROYED')
    t.is(err.message, 'Stream was destroyed')
    t.ok(StreamError.isStreamDestroyed(err))
  }

  {
    const err = StreamError.PREMATURE_CLOSE()

    t.is(err.code, 'PREMATURE_CLOSE')
    t.is(err.message, 'Premature close')
    t.ok(StreamError.isPrematureClose(err))
  }

  {
    const err = StreamError.ABORTED()

    t.is(err.code, 'ABORTED')
    t.is(err.message, 'Stream aborted')
    t.ok(StreamError.isAborted(err))
  }

  {
    const err = StreamError.BAD_ARGUMENT()

    t.is(err.code, 'BAD_ARGUMENT')
    t.is(err.message, 'Bad argument')
    t.ok(StreamError.isBadArgument(err))
  }

  {
    const err = StreamError.BAD_ARGUMENT('Pipeline requires at least 2 streams')

    t.is(err.code, 'BAD_ARGUMENT')
    t.is(err.message, 'Pipeline requires at least 2 streams')
    t.ok(StreamError.isBadArgument(err))
  }
})

test('errors can be imported from ESM', async function (t) {
  const { default: ImportedStreamError } = await import('streamx/errors')
  const err = ImportedStreamError.ABORTED()

  t.is(ImportedStreamError, StreamError)
  t.ok(err instanceof StreamError)
  t.ok(StreamError.isAborted(err))
})
