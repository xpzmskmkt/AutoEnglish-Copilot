'use strict'
const path = require('node:path')
const { spawn } = require('node:child_process')
const { createInterface } = require('node:readline')
const { createAlerts } = require('./alerts')
const bus = require('./bus')

function start(actions) {
  const exe = path.join(require('./config').ROOT, process.pkg ? '' : 'dist', 'AutoEnglish-tray.exe')
  const host = spawn(exe, [], { windowsHide:true, stdio:['pipe','pipe','ignore'] })
  let running = false
  let closed = false
  const check = createAlerts()
  function send(command) {
    if (!closed && host.stdin.writable) host.stdin.write(command + '\n')
  }
  function update(st) {
    if (running !== st.running) {
      running = st.running
      send(running ? 'run' : 'idle')
    }
    const event = check(st)
    if (event) send(event)
  }
  function close(expected) {
    if (closed) return
    closed = true
    bus.off('state', update)
    host.stdin.destroy()
    host.stdout.destroy()
    const timeout=setTimeout(()=>{
      if(host.exitCode===null && !host.killed)host.kill()
    },1500)
    timeout.unref()
    if(expected!==true)actions.unavailable()
  }
  host.once('error', close)
  host.once('close', close)
  host.stdin.on('error', close)
  host.stdout.on('error', close)
  host.stdout.once('end',close)
  const lines = createInterface({ input:host.stdout })
  lines.on('error', close)
  lines.on('line', cmd => {
    if (closed) return
    if (cmd === 'open') actions.open()
    if (cmd === 'stop' && running) actions.stop()
    if (cmd === 'exit') {
      if (running || actions.busy()) send('busy')
      else actions.exit()
    }
  })
  bus.on('state', update)
  return ()=>close(true)
}
module.exports = { start }
