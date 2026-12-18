export function measure(rows,rps){
 const n=rows.filter(r=>r.on).length,capacity=n*5000
 const u=n?Math.min(1,rps/capacity):0
 const grade=!n?3:u>=.95?2:u>=.8?1:0
 const served=Math.min(capacity,rps)
 return {n,u,grade,served,load:Math.round(100*u),error:rps?(1-served/rps)*100:0,latency:served?Math.round(18+23/(1.025-u)):0}
}
