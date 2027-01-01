import {useState} from 'react'
import {getFocusSessions} from '../api/client'

interface Summary {
  sha256:string
  node_count:number
  task_count:number
  pdf_count:number
}

export function Backup(){
  const [file,select]=useState<File>()
  const [summary,setSummary]=useState<Summary>()
  const [cleanupPending,setCleanupPending]=useState(false)
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState('')
  async function submit(){
    if(!file || busy)return
    setBusy(true)
    setError('')
    try{
      const body=new FormData()
      body.append('file',file)
      if(summary){
        if((await getFocusSessions()).active_session)throw Error('请先结束当前专注计时')
        if(!window.confirm('确认覆盖全部本机数据？请先保存所有标签页的草稿并关闭其他页面。恢复成功将重新加载，未保存内容会丢失。'))return
        body.append('sha256',summary.sha256)
        body.append('confirm','RESTORE')
      }
      const response=await fetch('/api/v1/backup/'+(summary?'restore':'validate'),{method:'POST',body})
      const result=await response.json()
      if(!response.ok)throw Error(result?.error?.message || result?.detail || '备份处理失败 HTTP '+response.status)
      if(summary && result?.sha256 !== summary.sha256)throw Error('恢复返回摘要异常，请刷新核对数据')
      if(summary && result.cleanup_pending===true){
        setCleanupPending(true)
        return
      }
      if(summary)window.location.reload()
      else if(result.sha256)setSummary(result)
      else throw Error('缺少备份摘要')
    }catch(e){
      setError(String(e))
      setSummary(undefined)
    }finally{setBusy(false)}
  }
  if(cleanupPending)return <p role="alert">恢复成功。请先重启 Winter OS 服务以完成清理，再刷新此页面。无需重复恢复。</p>
  return <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
    <h2 className="font-bold">完整备份与恢复</h2>
    <p>包含数据库及 PDF。恢复前系统自动留存本机备份。</p>
    <a className="inline-flex min-h-[44px] items-center text-sky-700 underline" href="/api/v1/backup" download>下载完整 ZIP</a>
    <input className="block max-w-full" aria-label="选择完整备份" type="file" accept=".zip" disabled={busy} onChange={e=>{
      select(e.target.files?.[0])
      setSummary(undefined)
      setError('')
    }}/>
    {summary && <p className="break-all">节点 {summary.node_count} · 任务 {summary.task_count} · PDF {summary.pdf_count} · SHA-256 {summary.sha256}</p>}
    {error && <p role="alert">{error}</p>}
    <button type="button" disabled={!file||busy} onClick={submit} className="rounded-xl bg-slate-900 text-white px-4 py-3 disabled:opacity-50">{busy?'处理中…':summary?'覆盖恢复全部数据':'校验备份'}</button>
  </section>
}
