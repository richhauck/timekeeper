/**
 * Give the development copy of Electron the Timekeeper icon (macOS only).
 *
 * macOS takes the icon in the About window, notifications and Dock from the app
 * bundle. In development that is node_modules' Electron.app. Packaged builds get
 * their icon from electron-builder. Runs before `npm run dev`, so it also
 * covers a fresh install or an updated Electron.
 */
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import { createRequire } from 'node:module'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

function applyIcon() {
  const source = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'resources', 'icon.png')
  const electron = path.dirname(createRequire(import.meta.url).resolve('electron/package.json'))
  const bundle = path.join(electron, 'dist', 'Electron.app')
  const target = path.join(bundle, 'Contents', 'Resources', 'electron.icns')

  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'timekeeper-icon-'))
  try {
    const iconset = path.join(tmp, 'icon.iconset')
    const icns = path.join(tmp, 'icon.icns')
    fs.mkdirSync(iconset)
    for (const size of [16, 32, 128, 256, 512]) {
      for (const scale of [1, 2]) {
        const px = String(size * scale)
        const name = `icon_${size}x${size}${scale === 2 ? '@2x' : ''}.png`
        execFileSync('sips', ['-z', px, px, source, '--out', path.join(iconset, name)], { stdio: 'ignore' })
      }
    }
    execFileSync('iconutil', ['-c', 'icns', iconset, '-o', icns])
    if (fs.existsSync(target) && fs.readFileSync(icns).equals(fs.readFileSync(target))) return

    // Swap in a new file rather than writing over the old one: a package
    // manager may have hard-linked it to a copy shared with other projects.
    fs.copyFileSync(icns, `${target}.new`)
    fs.renameSync(`${target}.new`, target)
    // Make macOS drop its cached icon.
    const now = new Date()
    fs.utimesSync(bundle, now, now)
    console.log('Applied the Timekeeper icon to the development copy of Electron.')
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true })
  }
}

if (process.platform === 'darwin') {
  try {
    applyIcon()
  } catch (err) {
    // Only cosmetic, so never keep the app from starting.
    console.warn(`Could not set the development icon: ${err.message}`)
  }
}
