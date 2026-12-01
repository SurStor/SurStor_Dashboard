import { useEffect, useState } from 'react'

// Where the SurStor Vault app lives. TODO (Fix 01 — one SurStor identity):
// source this from /api/dashboard-config once the dashboard and Vault share a
// single deployment-configured origin and one account. Until then this opens
// the Vault app, which keeps its own sign-in.
export const VAULT_URL = 'https://surstor-eu.testing.lt/vault/'

const DISMISS_KEY = 'surstor-vault-bridge-dismissed'

// The "Reveal" step of the dashboard -> Vault journey. Earned, not nagged:
// it appears only once there is real usage to reflect back, and the viewer can
// dismiss it. It invites; it never claims the work is already in the Vault.
export default function VaultBridge({requests}:{requests:number}) {
  const [dismissed,setDismissed]=useState(true)
  useEffect(()=>{ try { setDismissed(localStorage.getItem(DISMISS_KEY)==='1') } catch { setDismissed(false) } },[])
  if (requests < 1 || dismissed) return null
  function dismiss(){ setDismissed(true); try { localStorage.setItem(DISMISS_KEY,'1') } catch { /* storage may be blocked */ } }
  return <section className="usage-panel vault-bridge" aria-label="Your Vault">
    <p className="vault-bridge-kicker">Your work · your keys</p>
    <h2>{requests.toLocaleString()} AI {requests===1?'request':'requests'} this period. Where did the work go?</h2>
    <p>The prompts and answers behind those numbers live inside your tools, not with you. SurStor Vault keeps your notes, drafts, and AI conversations encrypted in your browser — with a verifiable record of what was stored.</p>
    <div className="vault-bridge-actions">
      <a className="vault-bridge-cta" href={VAULT_URL} target="_blank" rel="noopener noreferrer">Keep this work in your Vault →</a>
      <button type="button" className="vault-bridge-dismiss" onClick={dismiss}>Not now</button>
    </div>
  </section>
}
