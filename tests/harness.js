import { App, Platform, notices } from 'obsidian'
import Cloudquill from '../src/main'

window.boot = async (mobile) => {
  Object.assign(Platform, { isMobile: mobile, isPhone: mobile, isDesktop: !mobile })
  document.body.classList.toggle('is-mobile', mobile)
  const app = new App()
  const plugin = new Cloudquill(app, { id: 'cloudquill' })
  await plugin.onload()
  Object.assign(window, { app, plugin, notices })
}
window.run = id => {
  const command = window.plugin.commands[id], { pane, activeFile } = window.app.workspace
  return command.editorCallback ? command.editorCallback(pane.editor, { file: activeFile }) : command.callback()
}
window.bytes = async path => { const d = window.app.vault.data.get(path); let s = ''; for (const b of d) s += String.fromCharCode(b); return btoa(s) }
