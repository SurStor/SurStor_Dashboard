import { useEffect, useState } from 'react'
import type { SupabaseClient } from '@supabase/supabase-js'
type Token={id:string;name:string;created_at:string;last_used_at:string|null;revoked_at:string|null}
const linkButton:React.CSSProperties={background:'none',border:'none',padding:0,color:'#8be5bd',textDecoration:'underline',textUnderlineOffset:'4px',cursor:'pointer',font:'inherit'}
export default function UploadTokens({client}:{client:SupabaseClient}) {
  const [tokens,setTokens]=useState<Token[]>([]),[name,setName]=useState(''),[secret,setSecret]=useState(''),[message,setMessage]=useState(''),[busy,setBusy]=useState(false)
  // Keep the "add a device" form hidden until asked for, so the default view is
  // the list of devices rather than credential machinery.
  const [adding,setAdding]=useState(false)
  async function load() {
    const result=await client.rpc('surstor_tokens')
    if(result.error) throw result.error
    setTokens(result.data)
  }
  useEffect(()=>{void load().catch(()=>setMessage('Could not load your devices.'))},[client])
  async function create(e:React.FormEvent) {
    e.preventDefault();setBusy(true);setMessage('')
    try {
      const result=await client.rpc('surstor_create_token',{label:name})
      if(result.error) throw result.error
      setSecret(result.data);setName('');setAdding(false);setMessage('Here is the key for this device. Copy it now — it is shown only once.')
      await load()
    } catch {setMessage('Could not add the device. Give it a name and keep at most 20 connected.')}
    finally {setBusy(false)}
  }
  async function revoke(id:string) {
    setBusy(true)
    try {
      const result=await client.rpc('surstor_revoke_token',{token_id:id})
      if(result.error) throw result.error
      setSecret('');await load();setMessage('Device removed.')
    } catch {setMessage('Could not remove the device. Try again.')}
    finally {setBusy(false)}
  }
  const active=tokens.filter(t=>!t.revoked_at)
  return <section className="usage-panel" id="upload-tokens">
    <h2>Connected devices</h2>
    <p>Each device — a laptop, an IDE, an agent — gets its own key to report usage. A device key can only check its connection and send usage events; it can never read your dashboard or sign in. Remove one anytime.</p>

    {secret && <div className="usage-filters usage-login"><label>Device key — copy it now<input readOnly value={secret} onFocus={e=>e.target.select()}/></label><button onClick={async()=>{try {await navigator.clipboard.writeText(secret);setMessage('Key copied.')}catch{setMessage('Select the key and copy it.')}}}>Copy</button><button type="button" onClick={()=>setSecret('')}>Done</button></div>}

    {adding
      ? <form className="usage-filters usage-login" onSubmit={create}>
          <label>Device name<input required maxLength={80} autoFocus value={name} onChange={e=>setName(e.target.value)} placeholder="Laptop — Claude Code"/></label>
          <button disabled={busy}>{busy?'Adding…':'Add device'}</button>
          <button type="button" style={linkButton} disabled={busy} onClick={()=>{setAdding(false);setName('');setMessage('')}}>Cancel</button>
        </form>
      : <p><button type="button" className="usage-filters" style={{margin:0}} onClick={()=>{setAdding(true);setMessage('')}}>{active.length?'Add a device':'Connect your first device'}</button></p>}

    <p role="status">{message}</p>

    {tokens.length>0 && <ul>{tokens.map(t=><li key={t.id} className="usage-filters"><strong>{t.name}</strong><span>{t.revoked_at?'Removed':t.last_used_at?'Last reported '+new Date(t.last_used_at).toLocaleString():'Not used yet'}</span>{!t.revoked_at&&<button disabled={busy} onClick={()=>revoke(t.id)}>Remove</button>}</li>)}</ul>}
  </section>
}
