const $=s=>document.querySelector(s), panel=$('#panel'),content=$('#content'),modal=$('dialog')
const esc=x=>String(x??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;').replaceAll("'","&#39;")
const icon=n=>'<svg viewBox="0 0 24 24" aria-hidden="true"><use href="icons.svg#'+n+'"/></svg>'
const btn=(t,fn,c='')=>'<button class="'+c+'" onclick="'+fn+'">'+t+'</button>'
const date=(n=0,start=new Date())=>{let d=new Date(start);if(typeof start!='string')d.setMinutes(d.getMinutes()-d.getTimezoneOffset());d.setUTCDate(d.getUTCDate()+Number(n));return d.toISOString().slice(0,10)}
const fmt=d=>d?new Date(d).toLocaleDateString('en-GB',{weekday:'short',day:'numeric',month:'short',timeZone:'UTC'}):'Choose date'
const iso=new Intl.DisplayNames('en',{type:'region'}),country=c=>{try{return iso.of(c)}catch{return c}}
const initial={from:'TRD',to:'',trip:'Round trip',start:date(30),end:date(37),ages:[30],cabin:'economy',mode:'Exact',flex:2,min:5,max:9,currency:'NOK',filters:{}}
let db={q:initial,fav:[],recent:[],saved:[],watch:[],flights:[],history:[],presets:[],graphics:'Adaptive',...JSON.parse(localStorage.aerion||'{}')},q=db.q,air={},fares=[],compare=[],active=0,controller,query,sort='Recommended',stopMap,watching=false
const save=()=>localStorage.aerion=JSON.stringify(db)
const cities={LON:'London',NYC:'New York',TYO:'Tokyo',PAR:'Paris',ROM:'Rome',MIL:'Milan'}
const nameOf=k=>k==='anywhere'?'Anywhere':cities[k]||air[k]?.[1]||k
const label=k=>k.includes(',')?k:k?nameOf(k):'Anywhere'
const titles=['Flights','Explore','Saved','Settings'],icons=['plane','compass','heart','settings-2']
const cabins=['economy','premium_economy','business','first'],pretty=s=>s[0].toUpperCase()+s.slice(1).replaceAll('_',' ')
const select=(k,t,values,v=q[k])=>'<label>'+t+'<select name="'+k+'">'+values.map(x=>'<option value="'+esc(x)+'" '+(v==x?'selected':'')+'>'+esc(pretty(String(x)))+'</option>').join('')+'</select></label>'
const input=(k,t,v='',type='text',attrs='')=>'<label>'+t+'<input name="'+k+'" type="'+type+'" value="'+esc(v)+'" '+attrs+'></label>'
const val=k=>modal.querySelector('[name="'+k+'"]').value
function openBox(title,body,action='',caption='Apply'){
 modal.className='';modal.innerHTML='<div class=between><h2>'+title+'</h2>'+btn(icon('x'),'modal.close()','circle')+'</div>'+body+(action?btn(caption,action,'primary'):'')
 if(!modal.open)modal.showModal();modal.scrollTop=0
}
modal.onclick=e=>{if(e.target===modal&&e.clientY<modal.getBoundingClientRect().top)modal.close()}
modal.onclose=()=>{stopMap?.();stopMap=null}
function apply(){modal.close();render()}
function render(){
 save();document.body.className=db.graphics==='Low power'?'low':''
 $('nav').innerHTML=titles.map((t,i)=>btn(icon(icons[i])+t,'go('+i+')',active===i?'active':'')).join('')
 $('#tools').innerHTML=btn('🇳🇴 &nbsp;'+esc(q.currency)+icon('chevron-down'),'settings()')+btn(icon('bookmark'),'go(2)','circle')
 $('#tools button:last-child').ariaLabel='Saved trips'
 $('#globe').innerHTML=icon('globe-2')+'Globe view'
 const drop=(i,t,fn,c)=>btn(icon(i)+esc(t)+icon('chevron-down'),fn,c)
 const field=(i,t,v,fn)=>btn(icon(i)+'<span><small>'+t+'</small>'+esc(v)+'</span>',fn,'field')
 panel.innerHTML='<div class=controls>'+drop('arrow-right-left',q.trip,'trip()')+drop('users',q.ages.length+' traveler'+(q.ages.length>1?'s':''),'people()')+drop('armchair',pretty(q.cabin),'people()')+btn(icon('sliders-horizontal')+'Filters'+(Object.keys(q.filters).length?' •':''),'filters()','right')+'</div><div class=fields><div class=pair>'+field('plane-takeoff','From',label(q.from),'place(0)')+btn(icon('arrow-right-left'),'swap()','swap')+field('plane-landing','To',label(q.to),'place(1)')+'</div><div class=pair>'+field('calendar-days','Departure',fmt(q.start),'calendar(0)')+(q.trip==='One way'&&q.mode==='Exact'?'':field('calendar-days',q.mode==='Window'?'Latest': 'Return',fmt(q.end),'calendar(1)'))+'</div>'+btn(icon('search')+'Search flights','search()','primary')+'</div><div class="between sub">'+btn(icon('sparkles')+'Smart search','smart()')+btn(icon('calendar-range')+(q.mode==='Exact'?'Flexible dates':esc(q.mode)),'dates()')+'</div>'
 $('.swap').ariaLabel='Swap airports';$('.controls .right').ariaLabel='Filters'
}
function go(i){if(i===3)return settings();active=i;controller?.abort();render();if(!i)discover();if(i===1){q.to='anywhere';render();explore()}if(i===2)saved();window.scrollTo(0,0)}
function home(){go(0)}
const featured=['LHR','HND','DXB','CPH']
function discover(){content.innerHTML='<div class=between><h2>Explore destinations</h2>'+btn('Explore all '+icon('arrow-right'),'go(1)','link')+'</div><div class=cards>'+featured.map((k,i)=>'<div class=card>'+btn('<img src="'+k+'.webp" alt=""><span>'+nameOf(k)+'<small>'+country(air[k][3])+'</small></span>','choose('+i+')','photo')+btn(icon('heart'),'favorite('+i+')','heart '+(db.fav.includes(k)?'liked':''))+'</div>').join('')+'</div>';document.querySelectorAll('.heart').forEach(b=>b.ariaLabel='Favorite destination')}
function choose(i){q.to=featured[i];render();calendar(0)}
function favorite(i){let k=featured[i];db.fav=db.fav.includes(k)?db.fav.filter(x=>x!==k):[...db.fav,k];save();discover()}
function swap(){if(!q.to||q.to==='anywhere'||q.to.includes(','))return place(1);[q.from,q.to]=[q.to,q.from];render()}
function trip(){openBox('Journey type','<div class=list>'+['Round trip','One way'].map((t,i)=>btn(t,'q.trip=this.textContent;apply()')).join('')+btn('Flexible destination','q.to=\'anywhere\';apply()')+'</div><p>For multi-city and open-jaw trips, save and search each leg as a separate one-way ticket. Connections are not protected.</p>')}
let side,chosen,timer
function place(i){side=i?'to':'from';chosen=q[side]&&q[side]!=='anywhere'?q[side].split(','):[]
openBox(i?'Flying to':'Flying from','<input placeholder="City, country or airport code" oninput="clearTimeout(timer);timer=setTimeout(()=>suggest(this.value),120)"><div id=chosen></div><div id=options class=list></div>','setPlace(chosen)','Use selected airports')
suggest('');$('dialog input').focus()}
const norm=x=>x.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replaceAll('æ','ae').replaceAll('ø','o')
function matches(x){let s=norm(x.trim());return Object.keys(air).filter(k=>air[k][6].includes(s)).sort((a,b)=>rank(b)-rank(a));function rank(k){return (k.toLowerCase()===s?100:0)+(norm(nameOf(k))===s?20:0)+(norm(nameOf(k)).startsWith(s)?10:0)+('TRD OSL CPH HND LHR JFK DXB BKK ALC CDG AMS BCN MAD FCO'.includes(k)?5:0)}}
function suggest(x){
 $('#chosen').innerHTML=chosen.map((k,i)=>btn(esc(k)+' ×','chosen.splice('+i+',1);suggest(modal.querySelector(\'input\').value)','pill')).join('')
 let list=x?matches(x).slice(0,12):[...new Set([...db.fav,'TRD','OSL',...featured])]
 $('#options').innerHTML=(!x&&side==='to'?btn(icon('globe')+'Anywhere','setPlace([\'anywhere\'])'):'')+Object.keys(cities).filter(k=>x&&(cities[k]+k).toLowerCase().includes(x.toLowerCase())).map(k=>btn(cities[k]+' · All airports ('+k+')',"setPlace(['"+k+"'])")).join('')+list.filter(k=>air[k]).map(k=>'<div class=between>'+btn('<span>'+esc(nameOf(k))+' · '+esc(k)+'<small>'+esc(air[k][2])+' · '+country(air[k][3])+'</small></span>',"setPlace(['"+k+"'])",'airport')+btn(icon('plus'),"if(!chosen.includes('"+k+"'))chosen.push('"+k+"');suggest('')")+'</div>').join('')+(list.length?'':'<p>No matching airport</p>')
}
function setPlace(a){if(!a.length||a.length>(side==='to'?8:4))return alert('Select 1–'+(side==='to'?8:4)+' airports');q[side]=a.join(',');apply()}
function people(ages=q.ages,cabin=q.cabin){
openBox('Travelers & cabin',select('cabin','Cabin',cabins,cabin)+'<p>Adults and teens 12+ · Children 2–11 · Infants under 2</p><div class=grid>'+ages.map((a,i)=>input('age','Traveler '+(i+1)+' · age',a,'number','min=0 max=120')).join('')+'</div><div class=row>'+btn('− Remove','resizeParty(-1)','pill')+btn('+ Traveler','resizeParty(1)','pill')+'</div>','setPeople()')}
const ages=()=>[...modal.querySelectorAll('[name=age]')].map(e=>e.value===''?-1:+e.value)
function resizeParty(i){let a=ages();if(i>0&&a.length<9)a.push(30);if(i<0&&a.length>1)a.pop();people(a,val('cabin'))}
function setPeople(){let a=ages(),n=a.filter(x=>x>=12).length;if(!n||a.some(x=>x<0||x>120||!Number.isInteger(x))||a.filter(x=>x<2).length>n)return alert('Check ages. Include at least one adult and at most one infant per adult.');q.ages=a;q.cabin=val('cabin');apply()}
function dates(){openBox('Flexible dates',select('mode','Date matching',['Exact','± days','Window','Weekend','Entire month'])+'<div class=grid>'+input('start','First departure',q.start,'date')+input('end','Return / window end',q.end,'date')+select('flex','Days either side',[1,2,3,4,5,6,7])+input('min','Minimum nights between dates',q.min,'number')+input('max','Maximum nights between dates',q.max,'number')+'</div><p>Month uses the departure month. Window and month include the return date. Weekend searches Friday to Sunday in the window.</p>','setDates()')}
function setDates(){if(!val('start')||!val('end')||+val('min')<1||+val('max')<+val('min'))return alert('Check dates and duration');for(let k of ['start','end','mode','flex','min','max'])q[k]=val(k);apply()}
function calendar(i,m=(i?q.end:q.start).slice(0,7)){
 let first=m+'-01',d=new Date(first),next=date(32,first).slice(0,7),last=+date(-1,next+'-01').slice(-2),prices={}
 for(let r of db.history.filter(r=>r.key===key(q))) {let day=i?r.back:r.day;if(day?.startsWith(m)&&(!i||r.day===q.start))prices[day]=Math.min(prices[day]??Infinity,r.price)}
 let p=Object.values(prices),lo=Math.min(...p),hi=Math.max(...p)
 openBox(i?'Return date':'Departure date','<div class=between>'+btn(icon('chevron-left'),"calendar("+i+",'"+date(-1,first).slice(0,7)+"')")+'<h3>'+d.toLocaleDateString('en-GB',{month:'long',year:'numeric',timeZone:'UTC'})+'</h3>'+btn(icon('chevron-right'),"calendar("+i+",'"+next+"')")+'</div><div class=days>'+[...'MTWTFSS'].map(x=>'<small>'+x+'</small>').join('')+'<span></span>'.repeat((d.getUTCDay()+6)%7)+Array.from({length:last},(_,j)=>{let day=date(j,first),price=prices[day],v=(price-lo)/(hi-lo||1);return '<button '+(day<(i?q.start:date())?'disabled':'')+' class="'+(day===(i?q.end:q.start)?'selected':'')+'" onclick="pick('+i+',\''+day+'\')">'+(j+1)+'<small style="color:'+(v<.34?'#72e8ae':v<.67?'#ffc971':'#ff9090')+'">'+(price??'')+'</small></button>'}).join('')+'</div><p>Lowest locally observed '+esc(q.currency)+' per adult. Blank days have no observations.</p>'+btn('Flexible dates','dates()','pill'))
}
function pick(i,d){q[i?'end':'start']=d;q.mode='Exact';if(q.end<=q.start&&!i)q.end=date(7,d);render();if(!i&&q.trip!=='One way')calendar(1);else modal.close()}
const fields={minimum:'Minimum per adult',budget:'Total budget',cap:'Maximum per adult',stops:'Maximum stops per leg',airlines:'Only airlines (IATA)',exclude:'Exclude airlines (IATA)',preferred:'Prefer airlines (IATA)',via:'Require connection at',avoid:'Avoid connecting at',duration:'Max hours per leg',layMin:'Minimum layover (min)',layMax:'Maximum layover (min)',cabin_bags:'Cabin bags · party',checked_bags:'Suitcases · party',country:'Destination country (ES, FR) · Anywhere',...Object.fromEntries(['outbound','return'].flatMap(l=>['departure','arrival'].flatMap(a=>['after','before'].map(b=>[l+'_'+a+'_'+b,pretty(l)+' '+a+' '+b]))))}
const checks={direct:'Nonstop only',self:'Exclude self-transfers',night:'Exclude overnight connections',change:'Exclude airport changes',same:'Avoid overnight journeys'}
function filters(f=q.filters){openBox('Flight filters','<p>Required filters exclude unverified matches. Separate codes with commas. Times are local.</p><div class=grid>'+Object.keys(checks).map(k=>input(k,'',1,'checkbox',f[k]?'checked':'').replace('</label>',checks[k]+'</label>')).join('')+Object.entries(fields).map(([k,t])=>input(k,t,f[k],k.includes('_a')||k.includes('_before')?'time':['airlines','exclude','preferred','via','avoid','country'].includes(k)?'text':'number','min=0')).join('')+'</div><h3>Recommendation priorities</h3>'+['Price','Duration','Stops','Airline','Departure','Arrival'].map(k=>input(k,k,f[k]??(k==='Price'?75:25),'range','max=100')).join('')+'<p>Time scores favor departures near 10:00 and arrivals near 17:00. Unavailable from this feed: bag weights, equipment, comfort, aircraft, operating carrier, alliances, fare rules and guaranteed direct booking. These cannot be required.</p><div class=row>'+btn('Clear','filters({})','pill')+btn('Save preset','preset()','pill')+'</div>'+db.presets.map((p,i)=>btn(esc(p.title),'filters(db.presets['+i+'].f)')).join(''),'q.filters=readFilters();apply()')}
function readFilters(){return Object.fromEntries([...modal.querySelectorAll('input')].filter(e=>e.type==='checkbox'?e.checked:e.value!=='').map(e=>[e.name,e.value.trim()]))}
function preset(){let title=prompt('Preset name');if(title){let f=readFilters();db.presets.push({title,f});save();filters(f)}}
function explore(){content.innerHTML='<div class=box><h2>Explore from '+esc(label(q.from))+'</h2><p>Search Anywhere for observed fares. Set a budget and country in Filters, or a stay length in Flexible dates.</p>'+btn('Find destinations','search()','primary')+'</div>'}
function smart(){openBox('Smart search','<input placeholder="From Oslo to Dubai in July for two adults"><p>Local parser recognizes English cities, month, cabin, direct, adult count, duration, departure after and budget. Review every requirement before searching.</p>','parseText(modal.querySelector(\'input\').value)','Review search')}
function parseText(x){
 let s=x.toLowerCase(),m=s.match(/\bto (.+?)(?= in | for | under | after | on | with |$)/),a=s.match(/from (.+?) to/),f={},to=m?.[1],n=s.match(/(one|two|three|four|[1-9]) adults?/),month=Array.from({length:12},(_,i)=>new Date(2026,i,1).toLocaleString('en',{month:'long'}).toLowerCase()).findIndex(t=>s.includes(t)),days=s.match(/(\d+) days/),budget=s.match(/under ([\d, ]+)/),after=s.match(/after (\d\d:\d\d)/)
 if(!to)return alert('Include “to” and a destination')
 let c=Object.values(air).find(r=>country(r[3]).toLowerCase()===to)?.[3],find=t=>Object.keys(cities).find(k=>cities[k].toLowerCase()===t)||matches(t)[0]
 let dest=c?'anywhere':find(to),from=a?find(a[1]):q.from
 if(!dest||!from)return alert('Check the airport or city')
 if(c)f.country=c;if(budget)f.budget=budget[1].replace(/\D/g,'');if(after)f.outbound_departure_after=after[1];if(s.includes('direct'))f.direct=1
 let draft={...q,to:dest,from,filters:f,cabin:cabins.slice().reverse().find(k=>s.includes(k.replace('_',' ')))||'economy',ages:Array(+n?.[1]||['','one','two','three','four'].indexOf(n?.[1])>0&&['','one','two','three','four'].indexOf(n[1])||1).fill(30)}
 if(month>=0){let y=new Date().getFullYear()+(month<new Date().getMonth()?1:0);draft.start=date(0,new Date(y,month,1));draft.end=date(0,new Date(y,month+1,0));draft.mode='Entire month';draft.min=draft.max=days?.[1]||7}
 if(s.includes('friday')){draft.start=date((12-new Date().getDay())%7||7);draft.end=date(2,draft.start);draft.mode='Exact';if(s.includes('sunday evening'))f.return_departure_after='18:00'}
 if(/kg|luggage|bag/.test(s))return alert('Baggage weight cannot be verified. Select bag counts manually in Filters.')
 if(confirm('Only these settings will apply. Review for missing requirements.\n'+JSON.stringify(draft,null,2))){db.q=q=draft;apply()}
}
const key=o=>[o.from,o.to||'anywhere',o.currency,o.cabin,o.ages.join(','),o.trip,JSON.stringify(o.filters)].join('|')
function params(o,verify=false){
 let {start,end,mode,from,to,currency,cabin,ages,filters:f}=o,one=o.trip==='One way',days=Math.round((new Date(end)-new Date(start))/86400000),wide=['Window','Entire month','Weekend'].includes(mode),delta=mode==='± days'?+o.flex:0
 if(mode==='Entire month'){start=start.slice(0,7)+'-01';end=date(-1,date(32,start).slice(0,7)+'-01')}
 let earliest=date(-delta,start),latest=date(delta,one&&!wide?start:end)
 if(earliest<date()&&(delta||mode==='Entire month'))earliest=date()
 if(earliest<date()||latest<earliest||(!one&&!wide&&days<1))throw Error('Select valid future travel dates.')
 let p={from,to:to||'anywhere',earliest,latest,currency,cabin,ch:'out-aerion',top_n:50,adults:ages.filter(a=>a>=12).length,children:ages.filter(a=>a>=2&&a<12).length,infants:ages.filter(a=>a<2).length}
 if(one)p.one_way=true;else{p.min_days=wide?mode==='Weekend'?2:o.min:Math.max(1,days-2*delta);p.max_days=wide?mode==='Weekend'?2:o.max:days+2*delta}
 if(f.direct||f.stops)p.max_transfers=f.direct?0:f.stops
 if(f.self)p.self_transfer=false
 if(f.country){if(p.to!=='anywhere')throw Error('Country filters require Anywhere.');p.to_country=f.country.toUpperCase().replaceAll(' ','')}
 if(p.to==='anywhere')p.fallback=false
 if(verify&&p.to!=='anywhere')p.verify=true
 for(let k of ['checked_bags','cabin_bags'])if(+f[k]){if(p.to==='anywhere'||(from+to).includes(','))throw Error('Bag counts need one specific route.');p[k]=f[k]}
 return p
}
const codes=x=>x?.toUpperCase().split(/[ ,]+/).filter(Boolean)||[]
function normalize(r,o,cached){
 let f=o.filters,day=r.departure_date||r.depart_date,back=r.return_date,price=r.price?.amount??r.price,cur=r.price?.currency||r.currency,amount=o.ages.length===1?price:r.party_total_estimate?.amount
 if(!day||r.outside_requested_window||r.relaxed?.length||cur!==o.currency||!Number.isFinite(price)||r.cabin!==o.cabin||!/^https:\/\//.test(r.book_url))return
 if(o.mode==='Weekend'&&new Date(day).getUTCDay()!==5)return
 if(o.mode==='± days'&&[day,back].some((d,i)=>d&&Math.abs(new Date(d)-new Date(i?o.end:o.start))>o.flex*86400000))return
 if(f.budget&&(!amount||amount>+f.budget)||price<+f.minimum||price>+f.cap||f.airlines&&!codes(f.airlines).includes(r.airline)||f.exclude&&(!r.airline||codes(f.exclude).includes(r.airline)))return
 if((+f.checked_bags||+f.cabin_bags)&&r.price_basis!=='fare_plus_requested_baggage')return
 let duration=0,stops=0,via=[],legs=back?['outbound','return']:['outbound']
 for(let l of legs){
 let prefix=l==='return'?'return_':'',n=r[prefix+'transfers'],cs=r[prefix+'connections']||[],dep=r[l+'_departure_local'],arr=r[l+'_arrival_local'],minutes=(new Date(arr)-new Date(dep))/60000
 if(f.duration&&(!minutes||minutes>f.duration*60)||f.same&&(!dep||!arr||dep.slice(0,10)!==arr.slice(0,10)))return
 if((f.direct||f.stops)&&(n==null||n>+(f.direct?0:f.stops)))return
 if((f.avoid||f.night||f.change||f.layMin||f.layMax)&&cs.length!==n)return
 for(let c of cs){via.push(c.airport);if(f.night&&c.overnight!==false||f.change&&c.next_airport&&c.next_airport!==c.airport||codes(f.avoid).includes(c.airport)||(f.layMin||f.layMax)&&(c.minutes==null||c.minutes<+f.layMin||c.minutes>+f.layMax))return}
 for(let t of ['departure','arrival']){let k=l+'_'+t,time=r[k+'_local']?.slice(11,16);if(f[k+'_after']&&(!time||time<f[k+'_after'])||f[k+'_before']&&(!time||time>f[k+'_before']))return}
 duration+=minutes;stops+=n??NaN
 }
 if(f.via&&!codes(f.via).some(k=>via.includes(k)))return
 return {...r,day,back,price,cur,amount,duration,stops,cached,from:r.origin_airport||r.origin,to:r.destination_airport||r.destination,options:[],observed:Date.now()}
}
async function request(o,signal,verify=false){
 let url='https://whentofly.io/search?'+new URLSearchParams(params(o,verify))
 for(let i=0;i<2;i++){
 let res=await fetch(url,{signal,cache:'no-store'})
 if(res.status===503&&!i&&+res.headers.get('Retry-After')<=15){await new Promise(done=>setTimeout(done,1000*Math.max(2,+res.headers.get('Retry-After'))));continue}
 if(!res.ok)throw Error('WhenToFly '+res.status+' · '+(res.status===422?'Check dates, passenger and baggage combinations.':'Try again later.'))
 let {results,metadata}=await res.json(),rows=[]
 for(let r of results){let x=normalize(r,o,metadata.cached);if(!x)continue
 let same=rows.find(y=>x.flight_numbers?.length&&['day','back','from','to','flight_numbers','return_flight_numbers','outbound_departure_local','return_departure_local','price_basis','cabin'].every(k=>JSON.stringify(x[k])===JSON.stringify(y[k])))
 if(same){if(![same,...same.options].some(z=>z.book_url===x.book_url))same.options.push(x)}else rows.push(x)
 }
 for(let r of rows)db.history.unshift({key:key(o),day:r.day,back:r.back,price:r.price,time:r.observed,to:r.to})
 db.history=db.history.slice(0,600);save()
 return {rows,metadata,count:results.length}
 }
}
async function search(verify=false){
 controller?.abort();controller=new AbortController();let {signal}=controller
 query=structuredClone(q);fares=[];compare=[];active=0;render()
 content.innerHTML='<div class=box><h2>Searching WhenToFly…</h2><progress></progress>'+btn('Cancel','controller.abort();discover()')+'</div>'
 content.scrollIntoView({behavior:'smooth',block:'nearest'})
 try{
 let {rows,metadata,count}=await request(query,signal,verify);if(signal.aborted)return
 db.recent=[query,...db.recent.filter(o=>JSON.stringify(o)!==JSON.stringify(query))].slice(0,12);save()
 fares=rows;query.notice=metadata.completeness?.message||metadata.failed_months?.length&&'Some months could not be searched.'||(!rows.length?(count?'No returned fares meet the verified requirements.':'No offers returned. This does not establish that flights are sold out.'):'')
 results()
 }catch(e){if(!signal.aborted)content.innerHTML='<div class=box><h3>Search unavailable</h3><p>'+esc(e.message)+'</p>'+btn('Retry','search()','pill')+btn('Save search',"storeQuery('saved')")+'</div>'}
}
