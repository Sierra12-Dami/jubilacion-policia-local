import {regularWidths,boldWidths} from './font-metrics.js';
import {number,date,ageAt,ageMonths,yearsMonths,reduction,routeLabel,SOURCES,CONDITIONS,diagnosisText,advanceText,milestoneText,resultReason,ordinaryText,scenarioText,showScenarios} from './format.js?v=1.3';
const CP={8364:128,8218:130,402:131,8222:132,8230:133,8224:134,8225:135,710:136,8240:137,352:138,8249:139,338:140,381:142,8216:145,8217:146,8220:147,8221:148,8226:149,8211:150,8212:151,732:152,8482:153,353:154,8250:155,339:156,382:158,376:159};
const clean=s=>String(s??'').replace(/\r\n?/g,'\n').replace(/\t/g,' ');
const hex=s=>Array.from(clean(s),c=>{const n=c.codePointAt(0);return (n<256?n:CP[n]??63).toString(16).padStart(2,'0');}).join('');
const width=(s,size,bold=false)=>Array.from(s).reduce((n,c)=>n+((bold?boldWidths:regularWidths)[c.codePointAt(0)]??.556)*size,0);
function wrap(text,max,size=10,bold=false){
  const lines=[];for(const para of clean(text).split('\n')){let line='';for(const word of para.split(/\s+/)){if(!word)continue;if(width(word,max?size:10,bold)>max){if(line){lines.push(line);line='';}let piece='';for(const ch of word){if(piece&&width(piece+ch,size,bold)>max){lines.push(piece);piece='';}piece+=ch;}line=piece;}else if(line&&width(line+' '+word,size,bold)>max){lines.push(line);line=word;}else line+=(line?' ':'')+word;}lines.push(line);}return lines;
}
const colors={ink:'0.07 0.19 0.22',muted:'0.35 0.43 0.41',teal:'0.08 0.46 0.41',line:'0.85 0.90 0.86',soft:'0.94 0.96 0.93',white:'1 1 1'};
export function buildPdf(result,person={},issued=''){
  if(!result?.state)throw new Error('No hay resultado');
  const pages=[];let page,y;
  function text(t,x,yy,size=10,bold=false,color='ink'){page.ops.push(`${colors[color]} rg BT /${bold?'F2':'F1'} ${size} Tf 1 0 0 1 ${x.toFixed(2)} ${(842-yy).toFixed(2)} Tm <${hex(t)}> Tj ET`);}
  function rect(x,yy,w,h,color){page.ops.push(`${colors[color]} rg ${x} ${842-yy-h} ${w} ${h} re f`);}
  function line(yy){page.ops.push(`${colors.line} RG 0.6 w 48 ${842-yy} m 547 ${842-yy} l S`);}
  function newPage(){page={ops:[],links:[]};pages.push(page);rect(0,0,595,7,'teal');text('JUBILACIÓN PL',48,43,13,true);text('INFORME PERSONALIZADO',359,43,9,true,'muted');line(59);y=83;}
  function ensure(h){if(y+h>785)newPage();}
  function paragraph(t,size=9.5,color='muted',bold=false,gap=8){const lines=wrap(t,499,size,bold),lh=size*1.42;for(const l of lines){ensure(lh);text(l,48,y,size,bold,color);y+=lh;}y+=gap;}
  function heading(t){ensure(33);y+=8;text(t,48,y,11,true,'teal');y+=19;}
  function row(label,value){const a=wrap(label,180,9),b=wrap(value,295,9.5,true);const height=Math.max(a.length*13,b.length*14)+10;ensure(height+6);a.forEach((s,i)=>text(s,48,y+i*13,9,false,'muted'));b.forEach((s,i)=>text(s,252,y+i*14,9.5,true));y+=height-6;line(y);y+=12;}
  newPage();text('Informe de jubilación · Policía Local',48,y,20,true);y+=23;
  paragraph(`Emitido el ${issued}${person.isExample?' · EJEMPLO FICTICIO':''}`,9,'muted',false,4);
  const name=person.name||'Persona interesada sin identificar';paragraph(name,13,'ink',true,4);
  if(person.id||person.town)paragraph([person.id?'DNI / NIE: '+person.id:'',person.town?'Ayuntamiento: '+person.town:''].filter(Boolean).join(' · '),9,'muted',false,6);
  ensure(96);rect(48,y-2,499,85,'ink');text('PRIMER DÍA JUBILADO Y DE PENSIÓN',64,y+17,9,true,'white');text(date(result.pensionDay,true),64,y+46,25,false,'white');text(`Edad: ${ageAt(result.birth,result.pensionDay)}`,64,y+67,9,false,'white');y+=97;
  paragraph(advanceText(result),10,'ink',true,5);
  row('Último día trabajado y cotizado',date(result.day)+' · este día está incluido');
  paragraph('El día en que cumple los requisitos se trabaja, también si es su cumpleaños. La pensión se inicia al día siguiente, suponiendo alta, cese y solicitud en plazo.',8.5,'muted',false,5);
  paragraph('¿Por qué no puede jubilarse antes?',9,'ink',true,2);
  paragraph(resultReason(result),9,'ink',false,5);
  heading('01 · Edad ordinaria y cotización');
  row('Edad ordinaria aplicada al resultado',ageMonths(result.state.ordinaryMonths));
  row('Nacimiento / fecha de consulta',`${date(result.birth)} / ${date(result.reference)} (día incluido)`);
  row('Días globales / policiales aportados',`${number(result.input.total)} / ${number(result.input.police)}`);
  row('Días globales / policiales al cesar',`${number(result.state.total)} / ${number(result.state.police)}`);
  paragraph(result.input.project?`Se prevé cotización policial continua: se añaden ${number(result.state.elapsed)} días a cada total hasta el cese.`:'Simulación con totales fijos. Debe comprobarse el alta exigida.',8.5,'muted',false,4);
  if(person.servicePeriod)paragraph(`Cómputo policial desde el ingreso: ${date(Date.parse(person.servicePeriod.start+'T00:00:00Z')/86400000)} a ${date(result.reference)}, ambos incluidos; ${number(person.servicePeriod.excluded)} días no computables descontados. Se presupone servicio continuado.`,8.5,'muted',false,4);
  if(person.breakdown)paragraph(`Desglose policial aportado: ${number(person.breakdown.career)} días de carrera, ${number(person.breakdown.interim)} de interinidad y ${number(person.breakdown.practice)} de prácticas efectivas.`,8.5,'muted',false,4);
  paragraph(`38 años y 6 meses globales (${number(result.milestones.global2027.target)} días, regla desde 2027): ${milestoneText(result.milestones.global2027,result.reference)}`,9,'ink',false,5);
  paragraph(`Servicio policial para el límite de hasta 6 años: ${yearsMonths(result.state.rule.sixYears,result.state.rule.sixMonths)} en ${result.state.rule.year}. ${milestoneText(result.milestones.policeSix,result.reference)}`,9,'ink',false,5);

  heading('02 · Jubilación ordinaria, sin adelanto policial');
  paragraph(ordinaryText(result),9,'ink',false,5);
  paragraph(result.input.project?'Esta alternativa y las fechas de cotización posteriores al cese suponen que continúa trabajando hasta ellas.':'Esta alternativa mantiene fijos los días cotizados.',8.5,'muted',false,4);
  newPage();text('Supuestos y fundamento del cálculo',48,y,20,true);y+=23;paragraph(name,9,'muted',false,4);
  if(showScenarios(result)){
  heading('03 · Comparación de fechas según los límites legales');
  for(const key of ['five','six']){const option=scenarioText(result,key);paragraph(option.title,9.5,'ink',true,2);paragraph(option.detail+(option.available?` Último día trabajado: ${date(option.day)}. Primer día jubilado: ${date(option.pensionDay)}.`:''),9,'muted',false,6);}
  }
  heading(showScenarios(result)?'04 · Al cumplir 59 y 60 años':'03 · Al cumplir 59 y 60 años');
  for(const d of result.diagnostics)paragraph(`${d.age} años (${date(d.day)}): ${diagnosisText(d)}`,8.5,'muted',false,5);
  heading(showScenarios(result)?'05 · Condiciones y documentación':'04 · Condiciones y documentación');
  paragraph(`Años policiales completos al cesar: ${result.state.fullPoliceYears}. Reducción teórica antes del límite legal: ${reduction(result.state.coefficientDays)}. No equivale al adelanto efectivo.`,8.2,'muted',false,4);
  CONDITIONS.forEach((c,i)=>paragraph(`${i+1}. ${c}`,8.2,'muted',false,4));
  ensure(112);heading('Fuentes consultadas');
  for(const source of SOURCES){ensure(17);text(source.title,48,y,8.5,true,'teal');page.links.push({x:48,y:y-10,w:499,h:15,url:source.url});y+=17;}
  if(person.notes){heading('Observaciones aportadas');paragraph(person.notes,9,'ink');}
  // Objetos PDF sin dependencias: texto vectorial seleccionable, fuentes estándar y enlaces.
  const objects=[null,null,'<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>','<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>'];
  const kids=[];pages.forEach((p,i)=>{
    page=p;line(803);text('Idea y diseño funcional: Damián Guirado · Subinspector de la Policía Local (R)',48,816,7,false,'muted');text('Estimación orientativa · Sujeta al reconocimiento del INSS',48,829,6.8,false,'muted');text(`${i+1} / ${pages.length}`,516,829,8,false,'muted');
    const stream=p.ops.join('\n');const contentId=objects.push(`<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`);
    const annotations=p.links.map(l=>objects.push(`<< /Type /Annot /Subtype /Link /Rect [${l.x} ${842-l.y-l.h} ${l.x+l.w} ${842-l.y}] /Border [0 0 0] /A << /S /URI /URI <${hex(l.url)}> >> >>`));
    const id=objects.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${contentId} 0 R${annotations.length?' /Annots ['+annotations.map(a=>a+' 0 R').join(' ')+']':''} >>`);kids.push(id);
  });
  objects[0]='<< /Type /Catalog /Pages 2 0 R >>';objects[1]=`<< /Type /Pages /Count ${pages.length} /Kids [${kids.map(id=>id+' 0 R').join(' ')}] >>`;
  const infoId=objects.push(`<< /Title <${hex('Informe de jubilación · Policía Local')}> /Author <${hex('Damián Guirado · Subinspector de la Policía Local (R)')}> >>`);
  let pdf='%PDF-1.4\n',offsets=[0];objects.forEach((o,i)=>{offsets.push(pdf.length);pdf+=`${i+1} 0 obj\n${o}\nendobj\n`;});
  const xref=pdf.length;pdf+=`xref\n0 ${objects.length+1}\n0000000000 65535 f \n`+offsets.slice(1).map(o=>String(o).padStart(10,'0')+' 00000 n \n').join('')+`trailer\n<< /Size ${objects.length+1} /Root 1 0 R /Info ${infoId} 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return new TextEncoder().encode(pdf);
}
