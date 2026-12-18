'use strict'
// createAlerts factory
function createAlerts() {
  let wasRunning = false
  let manualFired = false

  return function check(st) {
    if (!st) return null
    const running = Boolean(st.running)

    if (wasRunning && !running) {
      wasRunning = false
      manualFired = false
      return 'end'
    }

    if (running) {
      if (!wasRunning) {
        wasRunning = true
        manualFired = false
      }
      if (st.tally && st.tally.manual > 0 && !manualFired) {
        manualFired = true
        return 'manual'
      }
    }

    return null
  }
}

module.exports = { createAlerts }
