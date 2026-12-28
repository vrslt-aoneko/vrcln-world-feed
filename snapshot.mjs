// Only display fields are published; original API payload is not retained.
import { mkdir, writeFile } from 'node:fs/promises';
const FORMATS={vrc:'VRChat',real:'リアル',hybrid:'ハイブリッド'};
const STREAMS=['YouTube','Twitch','niconico','TwitCasting','その他'];
const clean=(s,n)=>Array.from(String(s??'').replace(/[\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/g,' ').replace(/\s+/g,' ').trim()).slice(0,n).join('');
const datePattern=/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/;
const timePattern=/^(?:[01][0-9]|2[0-3]):[0-5][0-9]$/;
function formatTime(d,t,today){return d===today?t:(d<today?'前日':'翌')+t;}
const now=new Date(),local=new Date(now.getTime()+9*3600000),iso=local.toISOString(),dateKey=iso.slice(0,10);
const dateLabel=String(local.getUTCMonth()+1)+'月'+local.getUTCDate()+'日（'+'日月火水木金土'[local.getUTCDay()]+'） / JST';
const url=new URL('https://vrcln.com/api/events');url.searchParams.set('mode','day');url.searchParams.set('date',dateKey);
const response=await fetch(url,{headers:{accept:'application/json'},redirect:'error',signal:AbortSignal.timeout(20000)});
if(!response.ok||!(response.headers.get('content-type')||'').includes('application/json'))throw new Error('Invalid public response');
const raw=await response.text();if(raw.length>8000000)throw new Error('Unexpected data size');
const payload=JSON.parse(raw);if(payload?.role!=='visitor'||!Array.isArray(payload.events))throw new Error('Unexpected public API response');
const events=[];
for(const e of payload.events){
 if(e.hidden!==0||e.canEdit!==false||!Object.hasOwn(FORMATS,e.format)||Object.hasOwn(e,'token')||Object.hasOwn(e,'duplicateKey'))continue;
 const title=clean(e.title,52);if(!title||/^\s*(?:\[|【)\s*(?:DEMO|TEST|サンプル)(?:\s*\]|\s*】)/i.test(title)||String(e.id||'').startsWith('sample'))continue;
 if(!datePattern.test(e.date)||!datePattern.test(e.endDate)||!timePattern.test(e.start)||!timePattern.test(e.end))continue;
 const p=String(e.platforms||'').split(',');
 const platforms=[...(p.includes('pcdt')||p.includes('pcvr')?['PC']:[]),...(p.includes('quest')?['Quest']:[]),...(p.includes('mobile')?['Mobile']:[])];
 const detail=[clean(e.category,24),FORMATS[e.format],...(e.format!=='real'?[platforms.join(' / ')]:[]),...(e.streamStatus==='あり'?[STREAMS.includes(e.streamService)&&e.streamService!=='その他'?e.streamService:'配信']:[])].filter(Boolean).join(' ・ ');
 events.push({sort:e.date+'T'+e.start,time:formatTime(e.date,e.start,dateKey)+' – '+formatTime(e.endDate,e.end,dateKey),title,detail:clean(detail,75),status:e.canceled===1?'中止':e.delay||e.doorDelay?'遅延':''});
}
events.sort((a,b)=>a.sort.localeCompare(b.sort));
const data={version:'1',dateKey,dateLabel,generatedAt:iso.slice(5,16).replace('-','/').replace('T',' '),generatedUnix:Math.floor(now.getTime()/1000),events:events.slice(0,100).map(({sort,...e})=>e),truncated:events.length>100||payload.nextOffset!=null};
await mkdir('public',{recursive:true});
await writeFile('public/schedule.json',JSON.stringify(data));
await writeFile('public/index.html','<!doctype html><meta charset="utf-8"><title>VRC LIVE NAVI World Feed</title><h1>VRC LIVE NAVI</h1><p>VRChat掲示板用の公開スケジュールです。</p><a href="https://vrcln.com/">VRC LIVE NAVI</a>');
await writeFile('public/.nojekyll','');console.log('Published event count:',data.events.length);
