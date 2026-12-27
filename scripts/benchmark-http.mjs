// Local-only benchmark against the isolated Compose test stack.
// Never target a hosted service, never send personal financial data.
import assert from 'node:assert/strict';
import { performance } from 'node:perf_hooks';
import { mkdir, writeFile } from 'node:fs/promises';

const base = 'http://127.0.0.1:5173';
const payload = {assetType:'Flat',todayPrice:8500000,years:5,downPaymentPercent:20,interestRate:8.5,tenureYears:20,currentMonthlyIncome:150000,salaryGrowthRate:7.5};
async function sample() {
  const start = performance.now();
  try {
    const response = await fetch(base+'/api/plan/calculate', {
      method:'POST', headers:{'Content-Type':'application/json',Origin:base}, body:JSON.stringify(payload),
      signal:AbortSignal.timeout(12000)
    });
    const body = await response.json();
    const plan = body?.data?.plan;
    return {ms:performance.now()-start,status:response.status,valid:response.ok && body.success===true && Number.isFinite(plan?.futurePrice) && plan.futurePrice>payload.todayPrice,
      rateSource:plan?.appreciationRateSource ?? null};
  } catch (error) { return {ms:performance.now()-start,status:null,valid:false,error:error.name}; }
}
const forbidden = await fetch(base+'/api/plan/calculate', {method:'POST',headers:{'Content-Type':'application/json',Origin:'https://untrusted.example'},body:JSON.stringify(payload)});
assert.equal(forbidden.status,403,'Untrusted browser origin must remain blocked');
const warmup = await sample();
assert.equal(warmup.valid,true, 'Warmup failed');
const total=48, concurrency=4, rows=[];
const start=performance.now();
for(let i=0;i<total;i+=concurrency) rows.push(...await Promise.all(Array.from({length:concurrency},sample)));
const elapsed=performance.now()-start;
const sorted=rows.map(r=>r.ms).sort((a,b)=>a-b);
const percentile=p=>Number(sorted[Math.ceil(p*sorted.length)-1].toFixed(2));
const counts=Object.fromEntries([...new Set(rows.map(r=>r.rateSource??'unavailable'))].map(k=>[k,rows.filter(r=>(r.rateSource??'unavailable')===k).length]));
const report={scope:'isolated Docker Compose loopback; synthetic fixed payload; warmup excluded; not a production capacity claim',total,concurrency,valid:rows.filter(r=>r.valid).length,p50_ms:percentile(.5),p95_ms:percentile(.95),max_ms:percentile(1),requests_per_second:Number((total/(elapsed/1000)).toFixed(2)),rate_sources:counts,rows};
await mkdir('benchmark-results',{recursive:true});
await writeFile('benchmark-results/http.json',JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({...report,rows:undefined},null,2));
assert.equal(report.valid,total,'All benchmark responses must contain a valid plan');
assert.ok(report.p95_ms<10000,'Local smoke budget p95 <10 seconds');
