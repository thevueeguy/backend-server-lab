export const $=id=>document.getElementById(id),fmt=n=>n.toLocaleString('en-US'),num=i=>String(i+1).padStart(2,'0')
export function header(active){
 $('head').innerHTML='<div class="shell"><a class="brand" href="./"><svg width="34" height="32" viewBox="0 0 36 33" fill="currentColor"><path d="M0 29 15 3l3 5-12 21zm10 0L23 6l13 23H21l-3-5h9l-4-7-7 12z"/></svg>Architect</a><nav>'+['Home','Learning path','Server room','Reports'].map((n,i)=>'<a '+(i===active?'aria-current="page"':'')+' href="'+['./','path.html','studio.html','reports.html'][i]+'">'+n+'</a>').join('')+'</nav><div id="extra"><a class="navlink" href="server.html#systems">Incident drills →</a></div></div>'
}
export function progressBar(done){
 return '<div class="progress" aria-label="'+done.size+' of 15 completed">'+Array.from({length:15},(_,i)=>'<i class="'+(done.has(i)?'passed':'')+'"></i>').join('')+'</div>'
}
