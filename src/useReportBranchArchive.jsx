import {useEffect,useState} from 'react'
import {readArchiveBranchEvidence,reportOperationBranches} from './report-branch-archive.mjs'

export function useReportBranchArchive(db, branches, tab, period, revision=0, localEvidence=[]) {
  const archived=branches.filter(b=>b.is_active===false)
  const archivedKey=JSON.stringify(archived.map(b=>b.id))
  const {from='',to=''}=period
  const key=JSON.stringify([archivedKey,tab,from,to,revision])
  const [state,setState]=useState(null)
  const local=tab==='sales'
  const resolved=!archived.length||tab==='import'||local||state?.key===key
  useEffect(()=>{
    if(!archived.length||tab==='import'||local) return
    const controller=new AbortController()
    void readArchiveBranchEvidence(db,archived,tab,{from,to},controller.signal).then(ids=>{
      if(!controller.signal.aborted)setState({key,ids})
    }).catch(()=>{if(!controller.signal.aborted)setState({key,ids:[]})})
    return ()=>controller.abort()
  },[db,key])
  return {
    resolved,
    branches:reportOperationBranches(branches,local?localEvidence:state?.key===key?state.ids:[]),
  }
}
