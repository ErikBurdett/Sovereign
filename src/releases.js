import { icon } from './icons.js'
export const repository = 'https://github.com/ErikBurdett/Sovereign'
export const policyLinks =
  '<div class="policy-links"><a href="privacy.html" target="_blank" rel="noopener noreferrer">Privacy policy</a><a href="terms.html" target="_blank" rel="noopener noreferrer">Terms of use</a></div>'
export const instructions = `<p>Sign in to GitHub and open the Sovereign repository. Choose <b>Watch → Custom → Releases → Apply</b> to hear about new versions.</p>
<p>Manage notifications or unsubscribe from the same menu. Sovereign doesn’t collect your email address.</p>
<a class="order" href="${repository}" target="_blank" rel="noopener noreferrer">Open GitHub ${icon('ExternalLink', 16)}</a>`
export const credit = 'Developed by Dharma Web Solutions · Lead developer Erik Burdett'
export function showUpdates() {
  try {
    return localStorage.getItem('sovereign-updates') !== 'hidden'
  } catch {
    return true
  }
}
export function dismissUpdates() {
  try {
    localStorage.setItem('sovereign-updates', 'hidden')
  } catch {}
}
