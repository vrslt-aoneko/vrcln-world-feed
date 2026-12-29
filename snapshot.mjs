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

// v2 public schedule, constructed from the same anonymous today payload.
{
const BASE='https://vrcln.com/api/events';
const FORMATS={vrc:'VRChat',real:'リアル',hybrid:'ハイブリッド',stream:'配信のみ'};
const GENRES=['ポップス・J-POP','ロック','ヒップホップ','サイファー','アコースティック','アニソン・ゲーム音楽','電子音楽','ジャズ','クラシック','ダンス','パーティクルライブ','オープンマイク','ポエトリー・朗読','公開収録・配信','トークショー','その他・ジャンル不問'];
const STREAMS=['YouTube','Twitch','niconico','TwitCasting','その他'];
const clean=(s,n)=>Array.from(String(s??'').replace(/[\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/g,' ').replace(/\s+/g,' ').trim()).slice(0,n).join('');
const datePattern=/^\d{4}-\d{2}-\d{2}$/;
const timePattern=/^(?:[01]\d|2[0-3]):[0-5]\d$/;
const dayKey=now=>new Date(now.getTime()+9*3600000).toISOString().slice(0,10);
const dateOK=d=>typeof d==='string'&&datePattern.test(d)&&Number.isFinite(Date.parse(d+'T00:00:00Z'))&&new Date(d+'T00:00:00Z').toISOString().slice(0,10)===d;
const timeOK=t=>typeof t==='string'&&timePattern.test(t);
const unix=(d,t)=>Date.parse(d+'T'+t+':00+09:00')/1000;
const label=d=>{let dt=new Date(d+'T00:00:00Z');return (dt.getUTCMonth()+1)+'月'+dt.getUTCDate()+'日（'+'日月火水木金土'[dt.getUTCDay()]+'）';};
function fmtTime(d,t,key){return d===key?t:d<key?'前日'+t:'翌'+t}
function reception(s){return s==='自由参加'||s==='事前受付・当日参加可'?'当日参加可':s==='事前受付'?'要事前予約':'受付未確認'}
function entry(e){
 if(e.format==='stream')return '配信視聴';
 if(e.format==='hybrid'){const v=reception(e.entryMode),r=reception(e.realEntryMode);return v===r?v:'会場別受付';}
 return reception(e.format==='real'?e.realEntryMode:e.entryMode);
}
function reserved(e){
 return ['受付前','受付中'].includes(e.reservationStatus)&&!e.canceled&&
 ((['vrc','hybrid'].includes(e.format)&&['事前受付','事前受付・当日参加可'].includes(e.entryMode))||
 (['real','hybrid'].includes(e.format)&&['事前受付','事前受付・当日参加可'].includes(e.realEntryMode)));
}
function publicRow(e){
 return e&&e.hidden===0&&e.canEdit===false&&Object.hasOwn(FORMATS,e.format)&&!Object.hasOwn(e,'token')&&!Object.hasOwn(e,'duplicateKey');
}
function demo(e){return /^\s*(?:\[|【)\s*(?:DEMO|TEST|サンプル|テスト)(?:\s*\]|\s*】)/i.test(String(e.title??''))||/^テスト予約イベント$/.test(String(e.title??''))||String(e.id||'').startsWith('sample')}
function convert(payload,key,now,mode){
 if(payload?.role!=='visitor'||!Array.isArray(payload.events))throw new Error('Unexpected public API response');
 const list=[];
 for(const e of payload.events){
  if(!publicRow(e)||demo(e)||!dateOK(e.date)||!dateOK(e.endDate)||!timeOK(e.start)||!timeOK(e.end))continue;
  const title=clean(e.title,70);
  const start=unix(e.date,e.start),end=unix(e.endDate,e.end);
  if(!title||end<=start)continue;
  if(mode==='reservation'&&(!reserved(e)||start<=now.getTime()/1000))continue;
  const validDoor=dateOK(e.doorDate||e.date)&&timeOK(e.door)&&unix(e.doorDate||e.date,e.door)<=start;
  const door=validDoor?unix(e.doorDate||e.date,e.door):start;
  if(mode!=='reservation'&&(door>=unix(key,'00:00')+86400||end<=unix(key,'00:00')))continue;
  const p=String(e.platforms||'').split(',');
  const platforms=[...(p.includes('pcdt')||p.includes('pcvr')?['PC']:[]),...(p.includes('quest')?['Quest']:[]),...(p.includes('mobile')?['Mobile']:[])];
  const genre=GENRES.includes(e.category)?e.category:'その他・ジャンル不問';
  const detail=[genre,FORMATS[e.format],...(['vrc','hybrid'].includes(e.format)?[platforms.join(' / ')]:[]),...(e.streamStatus==='あり'?[STREAMS.includes(e.streamService)&&e.streamService!=='その他'?e.streamService:'配信']:[])].filter(Boolean).join(' ・ ');
  const ref=mode==='reservation'?e.date:key;
  list.push({date:e.date,dateLabel:label(e.date),door:validDoor?fmtTime(e.doorDate||e.date,e.door,ref):'未設定',time:fmtTime(e.date,e.start,ref)+' – '+fmtTime(e.endDate,e.end,ref),title,organizer:clean(e.artist,40),genre,detail:clean(detail,85),entry:entry(e),reservation:reserved(e)?e.reservationStatus:'',status:e.canceled===1?'中止':e.delay||e.doorDelay?'遅延':'',startUnix:start,endUnix:end});
 }
 list.sort((a,b)=>a.startUnix-b.startUnix||a.title.localeCompare(b.title));
 return {events:list.slice(0,100),truncated:list.length>100||payload.nextOffset!=null};
}
function snapshotV2(today,tomorrow,reservations,now=new Date()){
 const dateKey=dayKey(now),nextKey=dayKey(new Date(now.getTime()+86400000)),iso=new Date(now.getTime()+9*3600000).toISOString();
 const a=convert(today,dateKey,now,'day'),b=convert(tomorrow,nextKey,now,'day'),c=convert(reservations,dateKey,now,'reservation');
 return {version:'2',dateKey,dateLabel:label(dateKey),tomorrowKey:nextKey,tomorrowLabel:label(nextKey),generatedAt:iso.slice(5,16).replace('-','/').replace('T',' '),generatedUnix:Math.floor(now.getTime()/1000),today:a.events,tomorrow:b.events,reservations:c.events,todayTruncated:a.truncated,tomorrowTruncated:b.truncated,reservationsTruncated:c.truncated};
}
async function get(mode,date){
 const u=new URL(BASE);u.searchParams.set('mode',mode);if(date)u.searchParams.set('date',date);
 const r=await fetch(u,{headers:{accept:'application/json'},redirect:'error',signal:AbortSignal.timeout(20000)});
 if(!r.ok||!(r.headers.get('content-type')||'').includes('application/json'))throw new Error('Public API request failed: '+mode);
 const raw=await r.text();if(raw.length>8000000)throw new Error('Unexpectedly large public data');return JSON.parse(raw);
}
const nextKey=dayKey(new Date(now.getTime()+86400000));
const [tomorrow,reservations]=await Promise.all([get('day',nextKey),get('reservation')]);
const v2=snapshotV2(payload,tomorrow,reservations,now);
await writeFile('public/schedule-v2.json',JSON.stringify(v2));
console.log('V2 counts',v2.today.length,v2.tomorrow.length,v2.reservations.length);
}
