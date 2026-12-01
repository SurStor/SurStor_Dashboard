import ModelUsageChart, { type ModelCost } from '@/components/ModelUsageChart'
import UploadTokens from '@/components/UploadTokens'
import RecentUsage from '@/components/RecentUsage'
import { useEffect, useState } from 'react'
import { createClient, type Session, type SupabaseClient } from '@supabase/supabase-js'
import { Link } from 'react-router'
import './usage-dashboard.css'
import UsageConnectionGuide from '@/components/UsageConnectionGuide'
import VaultBridge, { VAULT_URL } from '@/components/VaultBridge'
type Group = {model:string;provider:string;tool:string;requests:number;input:number|null;output:number|null}
type Summary = {groups:Group[];model_costs?:ModelCost[];costs:{currency:string;kind:string;amount:string}[];unpriced:number}

// Secondary text link rendered as a button so we keep behaviour without new CSS.
const linkButton:React.CSSProperties={background:'none',border:'none',padding:0,color:'#8be5bd',textDecoration:'underline',textUnderlineOffset:'4px',cursor:'pointer',font:'inherit'}

function Workspace({client}:{client:SupabaseClient}) {
  const [days,setDays]=useState(30), [refresh,setRefresh]=useState(0)
  const [data,setData]=useState<Summary|null>(null), [error,setError]=useState('')
  useEffect(()=>{ let current=true;setData(null);setError('')
    async function load(){
      try {
        let result=await client.rpc('surstor_summary',{days})
        if(result.error?.code==='42501'){
          const opened=await client.rpc('surstor_open_workspace')
          if(opened.error) throw opened.error
          result=await client.rpc('surstor_summary',{days})
        }
        if(result.error) throw result.error
        if(current)setData(result.data as Summary)
      } catch { if(current)setError('Could not open your workspace. Refresh to try again, or contact contact@surstor.net.') }
    }
    void load()
    return ()=>{current=false}
  },[client,days,refresh])
  return <><section className="usage-filters"><label>Reporting period<select value={days} onChange={e=>setDays(+e.target.value)}><option value={7}>Last 7 days</option><option value={30}>Last 30 days</option></select></label><button onClick={()=>setRefresh(v=>v+1)}>Refresh usage</button></section>
    <div role="status">{error || (!data?'Loading your workspace…':data.groups.length?'':'No requests reported for this period. Connect a device under “Connected devices”.')}</div>
    {data && <><ModelUsageChart groups={data.groups} costs={data.model_costs??[]} unpriced={data.unpriced}/><section className="usage-panel"><h2>Usage by model and tool</h2><div className="usage-scroll"><table><thead><tr>{['Provider / model','Tool','Requests','Known input tokens','Known output tokens'].map(s=><th key={s}>{s}</th>)}</tr></thead><tbody>{data.groups.map(g=><tr key={JSON.stringify([g.provider,g.model,g.tool])}><td>{g.provider} / {g.model}</td><td>{g.tool}</td><td>{g.requests}</td><td>{g.input?.toLocaleString()??'—'}</td><td>{g.output?.toLocaleString()??'—'}</td></tr>)}</tbody></table></div><p>A dash means no count was reported.</p></section>
    <section className="usage-panel"><h2>Reported costs and estimates</h2><p>{data.unpriced} unpriced requests.</p>{data.costs.map(c=><p key={c.currency+c.kind}>{c.currency} {c.amount} · {c.kind==='estimated'?'Estimated':'Provider-reported'}</p>)}</section>
    <VaultBridge requests={data.groups.reduce((n,g)=>n+(g.requests||0),0)}/>
    <RecentUsage client={client} refresh={refresh} onDelete={()=>setRefresh(v=>v+1)}/>
    </>}
  </>
}
export default function PersonalUsage(){
  const [client,setClient]=useState<SupabaseClient|null>(null),[session,setSession]=useState<Session|null>(null),[ready,setReady]=useState(false),[message,setMessage]=useState(''),[busy,setBusy]=useState(false)
  useEffect(()=>{let current=true;let stop:(()=>void)|undefined
    const old=document.title;document.title='My usage | SurStor'
    async function init(){try {const r=await fetch('/api/dashboard-config',{cache:'no-store'});if(!r.ok)throw Error();const cfg=await r.json();if(!current)return
      const params = [new URLSearchParams(location.search), new URLSearchParams(location.hash.slice(1))]
      const failed = params.some(p => p.has('error') || p.has('error_code'))
      const returning = params.some(p => p.has('code'))
      if (failed) history.replaceState(history.state, '', location.pathname)
      const c=createClient(cfg.url,cfg.key,{auth:{flowType:'pkce',storageKey:'surstor-pilot-auth'}})
      const {data}=c.auth.onAuthStateChange((event,s)=>{
        if (!current) return
        if (returning && event === 'INITIAL_SESSION') {
          history.replaceState(history.state, '', location.pathname)
        }
        setSession(s)
        setReady(true)
      })
      stop=()=>data.subscription.unsubscribe();setClient(c)
    }catch{if(current){setReady(true);setMessage('Personal usage is not available on this deployment yet.')}}}
    void init();return ()=>{current=false;stop?.();document.title=old}
  },[])
  const [register,setRegister]=useState(false)
  const [email,setEmail]=useState('')
  const [password,setPassword]=useState('')
  // After sign-in the default view is usage. Device keys live on their own tab,
  // so a first-time visitor is not shown token machinery next to the dashboard.
  const [view,setView]=useState<'usage'|'devices'>('usage')
  const guest=Boolean(session?.user.is_anonymous)
  const creating=register || guest
  async function authenticate(e:React.FormEvent) {
    e.preventDefault()
    if (!client || busy) return
    setBusy(true)
    setMessage('')
    try {
      const credentials={email:email.trim(),password}
      if (guest) {
        const change=await client.auth.updateUser(credentials)
        if(change.error) throw change.error
        const login=await client.auth.signInWithPassword(credentials)
        if(login.error) throw login.error
      } else if (creating) {
        const result=await client.auth.signUp(credentials)
        if(result.error) throw result.error
        if(!result.data.session) throw Error('Could not open your account. Try signing in.')
      } else {
        const result=await client.auth.signInWithPassword(credentials)
        if(result.error) throw result.error
      }
      setPassword('')
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Could not complete sign-in. Please try again.')
    } finally { setBusy(false) }
  }
  return <div className="usage-page">
    <header><Link to="/">SurStor</Link><nav className="usage-filters" style={{margin:0,gap:18}}><a href={VAULT_URL} target="_blank" rel="noopener noreferrer">Vault</a><Link to="/dashboard">Sample data</Link></nav></header>
    <main><p className="usage-kicker">SURSTOR / PERSONAL WORKSPACE</p><h1>My usage</h1>
      {!ready && <p>Loading your workspace…</p>}
      {ready && client && (!session || guest) && <section className="usage-panel" style={{maxWidth:440}}>
        <h2>{guest ? 'Keep this workspace' : creating ? 'Create your SurStor account' : 'Sign in to SurStor'}</h2>
        <p>{guest
          ? 'Add an email and password so your usage follows you to your next device.'
          : creating
            ? 'Your private usage workspace, in one SurStor account. The same account will open your Vault.'
            : 'Sign in to your SurStor account.'}</p>
        <form className="usage-filters usage-login" onSubmit={authenticate}>
          <label>Email<input required type="email" autoComplete="username" value={email} onChange={e=>setEmail(e.target.value)}/></label>
          <label>Password<input required type="password" minLength={creating ? 8 : undefined} autoComplete={creating ? 'new-password' : 'current-password'} value={password} onChange={e=>setPassword(e.target.value)}/></label>
          <button disabled={busy}>{busy ? 'Please wait…' : guest ? 'Save login' : creating ? 'Create account' : 'Sign in'}</button>
        </form>
        {!guest && <p>{creating ? 'Already have an account? ' : 'New here? '}
          <button type="button" style={linkButton} disabled={busy} onClick={()=>{setRegister(!register);setMessage('')}}>{creating ? 'Sign in' : 'Create an account'}</button>
        </p>}
      </section>}
      {client && session && !guest && <>
        <nav className="usage-filters" aria-label="Workspace sections" style={{justifyContent:'space-between'}}>
          <span className="usage-filters" style={{margin:0,gap:8}}>
            <button aria-current={view==='usage'} onClick={()=>setView('usage')} style={view==='usage'?{borderColor:'#8be5bd'}:undefined}>Usage</button>
            <button aria-current={view==='devices'} onClick={()=>setView('devices')} style={view==='devices'?{borderColor:'#8be5bd'}:undefined}>Connected devices</button>
          </span>
          <span className="usage-filters" style={{margin:0,gap:8}}>
            <span>{session.user.email}</span>
            <button onClick={async()=>{const result=await client.auth.signOut({scope:'local'});setMessage(result.error?'Could not sign out.':'')}}>Sign out</button>
          </span>
        </nav>
        {view==='usage'
          ? <Workspace key={session.user.id} client={client}/>
          : <><UploadTokens client={client}/><UsageConnectionGuide/></>}
      </>}
      <p role="status">{message}</p>
    </main></div>
}
