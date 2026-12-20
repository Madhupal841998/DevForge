import { useEffect, useRef, useState } from 'react'

const runnerDocument = `<!doctype html><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval'; connect-src 'none'; img-src 'none'; form-action 'none'; base-uri 'none'"><script>
window.addEventListener('message', (event) => {
  const task = event.data;
  if (event.source !== parent || !task || task.type !== 'devforge:run') return;
  try {
    if (!/^[A-Za-z_$][\\w$]*$/.test(task.functionName)) throw new Error('Invalid function name');
    const getFunction = new Function(task.code + '\\nreturn typeof ' + task.functionName + ' === \"function\" ? ' + task.functionName + ' : null;');
    const fn = getFunction();
    if (!fn) throw new Error('The expected function was not found in your code.');
    const results = task.tests.map(([args, expected], index) => {
      try {
        const actual = fn(...args);
        return { index, passed: JSON.stringify(actual) === JSON.stringify(expected), actual, expected };
      } catch (error) {
        return { index, passed: false, error: String(error && error.message || error), expected };
      }
    });
    parent.postMessage({ type: 'devforge:result', requestId: task.requestId, results }, '*');
  } catch (error) {
    parent.postMessage({ type: 'devforge:result', requestId: task.requestId, error: String(error && error.message || error) }, '*');
  }
});
</script>`

export function useSandboxRunner() {
  const frameRef = useRef(null)
  const [ready, setReady] = useState(false)
  const [epoch, setEpoch] = useState(0)

  useEffect(() => {
    const frame = frameRef.current
    const onMessage = (event) => {
      if (event.source === frame?.contentWindow && event.data?.type === 'devforge:ready') setReady(true)
    }
    const onLoad = () => {
      setReady(true)
      frame?.contentWindow?.postMessage({ type: 'devforge:init' }, '*')
    }
    window.addEventListener('message', onMessage)
    frame?.addEventListener('load', onLoad)
    return () => {
      window.removeEventListener('message', onMessage)
      frame?.removeEventListener('load', onLoad)
    }
  }, [epoch])

  const run = (functionName, code, tests) => new Promise((resolve, reject) => {
    const frame = frameRef.current
    if (!frame?.contentWindow) {
      reject(new Error('The isolated code runner is not ready yet.'))
      return
    }
    const requestId = `${Date.now()}-${Math.random()}`
    const onMessage = (event) => {
      if (event.source !== frame.contentWindow || event.data?.type !== 'devforge:result' || event.data.requestId !== requestId) return
      cleanup()
      event.data.error ? reject(new Error(event.data.error)) : resolve(event.data.results)
    }
    const timeout = window.setTimeout(() => {
      cleanup()
      setReady(false)
      setEpoch((value) => value + 1)
      reject(new Error('Execution timed out. Check for an infinite loop and try again.'))
    }, 2500)
    const cleanup = () => {
      window.clearTimeout(timeout)
      window.removeEventListener('message', onMessage)
    }
    window.addEventListener('message', onMessage)
    frame.contentWindow.postMessage({ type: 'devforge:run', requestId, functionName, code, tests }, '*')
  })

  const frame = (
    <iframe
      key={epoch}
      ref={frameRef}
      className="sandbox-runner"
      title="Isolated code execution"
      sandbox="allow-scripts"
      srcDoc={runnerDocument}
      tabIndex={-1}
    />
  )

  return { run, ready, frame }
}
