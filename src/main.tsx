import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import { startFetchingAhead } from './os/ahead.ts'
import { measureDevice } from './os/device.ts'
import OS from './os/OS.tsx'
import { startWatchingReleases } from './os/release.ts'
import { startSettings } from './os/settings.ts'
import { stage } from './os/stage.ts'

// Every page on the site loads this same file. Which app is on the screen is
// decided by the address, before the first render, so /game/ opens straight
// into Drift rather than showing the Home Screen on the way.
startSettings()
stage.setMetrics(measureDevice(false))
stage.boot()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <OS />
  </StrictMode>,
)

startWatchingReleases()
startFetchingAhead()
