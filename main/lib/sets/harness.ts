// Loaded by scripts/render-sets.mjs in a headless browser.
import { renderSet } from "./studio"
import { SET_MODELS } from "./models"

Object.assign(window, { renderSet, setSlugs: Object.keys(SET_MODELS) })
