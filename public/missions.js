export const catalog=[
 {name:'Flash sale',level:'Operations',brief:'Scale up for the checkout rush. Release spare servers when the sale ends.',budget:170,target:99,waves:[[0,6400],[10,11500],[23,17800],[38,9000],[49,4600]],faults:[]},
 {name:'Blackout',level:'Recovery',brief:'Two servers will trip at different times. Restore the selected unit or replace its capacity.',budget:160,target:98,waves:[[0,8200],[16,13200],[39,9700],[51,6200]],faults:[10,32]},
 {name:'Double peak',level:'Resilience',brief:'Handle two demand peaks and a fault during the second rush. Trim idle capacity between waves.',budget:158,target:99.5,waves:[[0,4700],[8,14300],[22,4400],[33,19000],[49,8400]],faults:[37]}
]
export const demand=(spec,t)=>spec.waves.filter(([at])=>at<=t).at(-1)[1]
export function record(run,n){
 const load=demand(run.spec,run.t),lost=Math.max(0,load-5000*n)
 run.total+=load;run.lost+=lost;run.cost+=n
 run.samples.push({load,lost,n});run.t++
}
export function result(r){
 const pct=r.total?100*(r.total-r.lost)/r.total:100
 const pass=pct>=r.spec.target&&r.cost<=r.spec.budget
 const score=Math.max(0,Math.round(1000-50*(100-pct)-2*r.cost-8*Math.max(0,r.cost-r.spec.budget)))
 return {pct,pass,score}
}
