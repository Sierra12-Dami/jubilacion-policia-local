import {calculate, dateDay, policeDaysBetween} from './engine.js';
import {number,date,ageAt,ageMonths,yearsMonths,routeLabel,SOURCES,CONDITIONS,diagnosisText,traceRows,advanceText,milestoneText,resultReason,ordinaryText,scenarioText,showScenarios} from './format.js?v=1.8';
import {buildPdf} from './pdf.js?v=1.8';
const $=id=>document.getElementById(id), escape=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const arrow='<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 15 15 5M6 5h9v9"/></svg>';
const download='<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 3v10m-4-4 4 4 4-4M4 14v3h12v-3"/></svg>';
const placeholder=$('result').innerHTML;
let current=null,stale=false,isExample=false,breakdown=null;
const today=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Madrid',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
$('reference').value=today();
$('conditions').innerHTML=CONDITIONS.map(c=>'<p>'+escape(c)+'</p>').join('')+'<p>Si desmarcas la continuidad, se conservan los totales. Esa simulación no acredita el alta necesaria para aplicar la reducción.</p>';
$('sources').innerHTML=SOURCES.map(s=>`<a class="source" href="${escape(s.url)}" target="_blank" rel="noopener noreferrer">${arrow}<span>${escape(s.title)}</span><small>${escape(s.detail)}</small></a>`).join('');
// Admite enteros sin separador o con agrupaciones de millar españolas.
// No se aceptan decimales, notación científica ni agrupaciones incorrectas.
export function parseDays(value, optional=false){
  const raw=String(value??'').trim();
  if(!raw)return optional?0:'';
  if(!/^(?:[0-9]+|[0-9]{1,3}(?:\.[0-9]{3})+)$/.test(raw))return NaN;
  const n=Number(raw.replace(/\./g,''));
  return Number.isSafeInteger(n)?n:NaN;
}
function read(){return {birth:$('birth').value,reference:$('reference').value,total:parseDays($('total').value),police:parseDays($('police').value),project:$('project').checked};}
function servicePeriod(){return $('police-by-date').checked?{start:$('police-start').value,end:$('reference').value,excluded:parseDays($('police-excluded').value,true)}:null;}
function identity(){return {servicePeriod:servicePeriod(),name:$('person-name').value.trim(),id:$('person-id').value.trim(),town:$('town').value.trim(),notes:$('notes').value.trim(),breakdown:breakdown?{...breakdown}:null,isExample};}
function showErrors(errors){$('form-errors').hidden=!errors.length;$('form-errors').innerHTML=errors.length?'<ul>'+errors.map(e=>'<li>'+escape(e)+'</li>').join('')+'</ul>':'';}
function markStale(){isExample=false;if(current){stale=true;const banner=$('stale-banner');if(banner)banner.hidden=false;const button=$('prepare-pdf');if(button)button.disabled=true;$('top-report').disabled=true;}}
['birth','reference','total','police','project'].forEach(id=>$(id).addEventListener('input',()=>{markStale();if(id==='police')breakdown=null;if(id==='reference'&&$('police-by-date').checked)updateServiceDays();}));
function updateServiceDays(){
  if(!$('police-by-date').checked)return [];
  const result=policeDaysBetween($('police-start').value,$('reference').value,parseDays($('police-excluded').value,true));
  breakdown=null;$('police').value=result.days===null?'':result.days;
  $('service-status').textContent=result.errors.length?result.errors.join(' '):`${number(result.span)} días entre las fechas − ${number(result.excluded)} días descontados = ${number(result.days)} días policiales.`;
  $('service-status').classList.toggle('invalid',!!result.errors.length);return result.errors;
}
function updateServiceMode(touch=true){
  const auto=$('police-by-date').checked;$('service-calculator').hidden=!auto;$('police').readOnly=auto;
  if(touch)markStale();if(auto)updateServiceDays();
}
['police-by-days','police-by-date'].forEach(id=>$(id).addEventListener('change',()=>updateServiceMode()));
['police-start','police-excluded'].forEach(id=>$(id).addEventListener('input',()=>{markStale();updateServiceDays();}));
['career','interim','practice'].forEach(id=>$(id).addEventListener('input',()=>{breakdown=null;$('breakdown-message').textContent='Pulsa «Aplicar suma» para actualizar el total policial.';}));
$('apply-breakdown').addEventListener('click',()=>{
  const values=['career','interim','practice'].map(id=>parseDays($(id).value,true));
  if(values.some(v=>!Number.isSafeInteger(v)||v<0)){$('breakdown-message').textContent='Utiliza días enteros iguales o mayores que cero, con o sin punto de millar.';return;}
  $('police-by-days').checked=true;updateServiceMode(false);markStale();breakdown={career:values[0],interim:values[1],practice:values[2]};$('police').value=values.reduce((a,b)=>a+b,0);
  $('breakdown-message').textContent=`Total policial: ${number(Number($('police').value))} días. El total global no se ha modificado.`;
});
function render(result){
  if(result.day===null){$('result').innerHTML='<article class="card empty-result"><span class="step">02 / TU RESULTADO</span><h2>No hay una fecha calculable</h2><p>Con los datos introducidos no se alcanzan los requisitos en el periodo simulado. Revisa los días cotizados y si has marcado que seguirás cotizando.</p></article>';$('top-report').disabled=true;return;}
  const s=result.state;
  const global=result.milestones.global2027,police=result.milestones.policeSix;
  const scenarios=['five','six'].map(key=>{
    const option=scenarioText(result,key);
    return `<div class="scenario-option"><h4>${option.title}</h4><p>${escape(option.detail)}</p>${option.available?`<dl><div><dt>Último día trabajado</dt><dd>${date(option.day)}</dd></div><div><dt>Primer día jubilado</dt><dd>${date(option.pensionDay)}</dd></div></dl>`:''}</div>`;
  }).join('');
  const ordinaryExplanation=s.total>=s.rule.global
    ?`En el último día trabajado tendrá ${number(s.total)} días cotizados, suficientes para aplicar la edad ordinaria de 65 años.`
    :`En el último día trabajado tendrá ${number(s.total)} días cotizados. No alcanza los ${number(s.rule.global)} días exigidos ese año para aplicar la edad ordinaria de 65 años.`;
  $('result').innerHTML=`<article class="card result-card">
    <div class="stale-banner" id="stale-banner" hidden>Ha cambiado los datos. Vuelva a calcular para actualizar la fecha y el informe.</div>
    ${!result.input.project?'<div class="fixed-banner">Simulación sin más cotizaciones. Para aplicar el RD debe comprobarse también el alta exigida.</div>':''}
    <div class="result-hero"><div class="result-meta"><span class="step">02 / FECHA PREVISTA DE JUBILACIÓN</span><span class="pill">${isExample?'Ejemplo ficticio':'Fecha orientativa'}</span></div>
      <h2>${date(result.pensionDay,true)}</h2><p class="age">Tendrá ${ageAt(result.birth,result.pensionDay)}.</p>
      <p class="plain-outcome">${escape(advanceText(result))}</p>
    </div>
    <div class="result-body">
      <div class="key-dates"><div><span>Último día trabajado</span><strong>${date(result.day)}</strong></div><div><span>Primer día jubilado y de pensión*</span><strong>${date(result.pensionDay)}</strong></div></div>
      <p class="help">El ${date(result.day)} se incluye como día trabajado y cotizado, también si coincide con su cumpleaños.</p>
      <div class="reason-box"><h3>¿Por qué no puede jubilarse antes?</h3><p>${escape(resultReason(result))}</p></div>
      <div class="ordinary-box"><div class="ordinary-heading"><h3>Edad ordinaria aplicada</h3><strong>${ageMonths(s.ordinaryMonths)}</strong></div><p>${ordinaryExplanation}</p><p class="help">Con los datos de consulta y las reglas de ${result.referenceState.rule.year}: ${ageMonths(result.referenceState.ordinaryMonths)}. La edad de referencia se actualiza en cada fecha simulada.</p></div>
      <div class="milestones"><div><h3>38 años y 6 meses cotizados</h3><p>${escape(milestoneText(global,result.reference))}</p><small>Regla desde 2027: ${number(global.target)} días globales para aplicar la edad ordinaria de 65 años.</small></div><div><h3>Tiempo policial para el límite de hasta 6 años</h3><p>${escape(milestoneText(police,result.reference))}</p><small>Se exigen ${yearsMonths(s.rule.sixYears,s.rule.sixMonths)} como Policía Local (${number(police.target)} días) en ${s.rule.year}.</small></div></div>
      ${global.day!==null&&global.day>result.day||police.day!==null&&police.day>result.day?'<p class="help">Las fechas de cotización posteriores al resultado suponen que continúa trabajando hasta alcanzarlas.</p>':''}
      <div class="stats"><div class="stat"><small>DÍAS GLOBALES AL CESAR</small><strong>${number(s.total)}</strong><span>incluyen los días policiales</span></div><div class="stat"><small>DÍAS POLICIALES AL CESAR</small><strong>${number(s.police)}</strong><span>${s.fullPoliceYears} años completos</span></div></div>
      <div class="ordinary-forecast"><h3>Si no aplicara el adelanto policial</h3><p>${escape(ordinaryText(result))}</p><small>${result.input.project?'Esta alternativa supone que continúa cotizando hasta esa fecha.':'Esta alternativa mantiene fijos los días cotizados.'}</small></div>
      ${showScenarios(result)?`<details class="trace"><summary>Comparar las fechas según los límites legales</summary>${scenarios}</details>`:''}
      <details class="trace"><summary>Ver qué ocurre al cumplir 59 y 60 años</summary><div class="diagnosis">${result.diagnostics.map(d=>`<div class="diagnosis-row"><div class="age-badge">${d.age}<small>AÑOS</small></div><div><strong>${date(d.day)} · ${d.historical?'Fecha anterior a la consulta':d.eligible?'Reúne los requisitos':'Aún no reúne los requisitos'}</strong><p>${escape(diagnosisText(d))}</p></div></div>`).join('')}</div></details>
      <details class="trace"><summary>Ver el detalle del cálculo</summary><dl>${traceRows(result).map(([a,b])=>`<div><dt>${escape(a)}</dt><dd>${escape(b)}</dd></div>`).join('')}</dl></details>
      <button class="primary" id="prepare-pdf">Descargar informe personalizado ${download}</button>
      <p class="help">* Suponiendo cese en la fecha indicada, alta y solicitud en plazo. El INSS confirma el derecho y los efectos de la pensión. No se calcula su importe.</p>
    </div></article>`;
  $('prepare-pdf').addEventListener('click',openReport);$('top-report').disabled=false;
}
function run(){const periodErrors=updateServiceDays()||[];if(periodErrors.length){showErrors(periodErrors);markStale();return;}const data=read();const malformed=[['total','Días cotizados globales'],['police','Días efectivos como Policía Local']].filter(([key])=>Number.isNaN(data[key])).map(([,label])=>label+': introduce días enteros, por ejemplo 14000 o 14.000.');if(malformed.length){showErrors(malformed);markStale();return;}const result=calculate(data);showErrors(result.errors);if(result.errors.length){markStale();$('form-errors').scrollIntoView({block:'nearest',behavior:'smooth'});return;}current=result;stale=false;render(result);}
$('form').addEventListener('submit',e=>{e.preventDefault();run();});
$('example').addEventListener('click',()=>{for(const [id,value] of Object.entries({birth:'1968-01-01',reference:'2027-01-01',total:'14000',police:'13505'}))$(id).value=value;$('project').checked=true;$('police-by-days').checked=true;updateServiceMode(false);$('police-excluded').value='0';['police-start','person-name','person-id','town','notes','career','interim','practice'].forEach(id=>$(id).value='');breakdown=null;$('breakdown-message').textContent='';isExample=true;run();});
$('clear').addEventListener('click',()=>{$('form').reset();$('reference').value=today();$('project').checked=true;updateServiceMode(false);current=null;stale=false;isExample=false;breakdown=null;$('result').innerHTML=placeholder;$('top-report').disabled=true;$('breakdown-message').textContent='';showErrors([]);});
function openReport(){if(!current||stale||current.day===null)return;const p=identity();$('report-person').textContent=p.name||'Informe sin datos identificativos. Puede escribir el nombre en el primer campo del formulario.';$('report-date').textContent=date(current.pensionDay,true);$('report-route').textContent=advanceText(current)+' Último día trabajado: '+date(current.day)+'.';$('download-status').textContent='';$('report-dialog').showModal();}
$('top-report').addEventListener('click',openReport);
$('close-dialog').addEventListener('click',()=>$('report-dialog').close());
$('report-dialog').addEventListener('click',e=>{if(e.target===$('report-dialog')){const r=e.target.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)e.target.close();}});
$('download-pdf').addEventListener('click',()=>{
  if(!current||stale)return;
  try{const p=identity();const bytes=buildPdf(current,p,date(dateDay(today())));const url=URL.createObjectURL(new Blob([bytes],{type:'application/pdf'}));const link=document.createElement('a');link.href=url;const name=(p.name||'informe').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-zA-Z0-9_-]+/g,'_').slice(0,65);link.download=`Jubilacion_PL_${name}.pdf`;document.body.appendChild(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);$('download-status').textContent='PDF generado. Revisa las descargas de tu navegador.';}
  catch{$('download-status').textContent='No se ha podido generar el PDF. Vuelve a calcular e inténtalo de nuevo.';}
});
