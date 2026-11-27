import {DAY,addMonths,stateOn} from './engine.js';
export const number=n=>new Intl.NumberFormat('es-ES').format(n);
export const date=(day,long=false)=>day===null?'No alcanzada':new Intl.DateTimeFormat('es-ES',{timeZone:'UTC',day:long?'numeric':'2-digit',month:long?'long':'2-digit',year:'numeric'}).format(new Date(day*DAY));
export function ageAt(birth,day) {
  let months=(new Date(day*DAY).getUTCFullYear()-new Date(birth*DAY).getUTCFullYear())*12+new Date(day*DAY).getUTCMonth()-new Date(birth*DAY).getUTCMonth();
  if(addMonths(birth,months)>day) months--;
  const years=Math.floor(months/12), remainder=months%12, days=day-addMonths(birth,months);
  if(!remainder&&!days)return `${years} ${years===1?'año':'años'}`;
  if(!days)return `${years} ${years===1?'año':'años'} y ${remainder} ${remainder===1?'mes':'meses'}`;
  if(!remainder)return `${years} ${years===1?'año':'años'} y ${days} ${days===1?'día':'días'}`;
  return `${years} ${years===1?'año':'años'}, ${remainder} ${remainder===1?'mes':'meses'} y ${days} ${days===1?'día':'días'}`;
}
export const yearsMonths=(y,m)=>`${y} años${m?' y '+m+' meses':''}`;
export const ageMonths=m=>yearsMonths(Math.floor(m/12),m%12);
export const reduction=d=>`${Math.floor(d/365)} años${d%365?' y '+(d%365)+' días':''}`;
export const routeLabel=r=>({five:'Límite de hasta 5 años',six:'Límite de hasta 6 años',ordinary:'Sin adelanto policial'}[r]||'Sin fecha calculable');
export const SOURCES = [
  {title:'Real Decreto 1449/2018',detail:'Artículos 1 a 6 y disposición transitoria primera.',url:'https://www.boe.es/eli/es/rd/2018/12/14/1449/con'},
  {title:'Seguridad Social · edad y cotización',detail:'Tabla de edades y conversión de días a años y meses.',url:'https://www.seg-social.es/wps/portal/wss/internet/Trabajadores/PrestacionesPensionesTrabajadores/10963/28393/28396/28472?changeLanguage=es'},
  {title:'Criterio DGOSS 11/2026 · 16 de noviembre',detail:'Documento firmado difundido por SPPLB: interinidad y prácticas.',url:'https://spplb.org/uploads/JUBILACI%C3%93N/SPPLB_COMPUTO_PARA_LA_JUBILACION.pdf'},
  {title:'Seguridad Social · inicio de la pensión',detail:'Último día trabajado y efectos económicos desde el día siguiente.',url:'https://www.seg-social.es/wps/portal/wss/internet/InformacionUtil/44539/43384/45374/45375?changeLanguage=es'}
];
export const CONDITIONS=[
  'Estimación orientativa para funcionarios de carrera de Policía Local incluidos en el Régimen General. El reconocimiento individual corresponde al INSS.',
  'Los días globales incluyen los policiales. No se suman de nuevo los periodos simultáneos ni los años de bonificación para alcanzar el umbral global.',
  'El servicio policial debe acreditarse conforme al artículo 3 del RD: se descuentan ausencias no computables, respetando sus excepciones.',
  'El criterio DGOSS 11/2026 admite interinidad con funciones policiales y prácticas con servicio efectivo equiparable al de carrera. Excluye formación exclusivamente teórica o teórico-práctica. Requiere la condición de carrera al jubilarse y la cotización adicional correspondiente.',
  'La reducción es 0,20 por año policial completo, con un mínimo de 15 años policiales y los topes de 5 o 6 años. Los 37 años policiales cumplidos habilitan el tope de 6 desde 2027; en 2026 se exigen 36 años y 6 meses.',
  'Se verifican edad y cotización para cada día y con las reglas del año de esa fecha. Conversión de cotización: año de 365 días y mes de 30,41666 días, sin completar fracciones. Los años enteros de reducción se restan como años civiles; la fracción, como días.',
  'Debe comprobarse la carencia específica de 2 años dentro de los últimos 15, el alta y los requisitos del artículo 5. Los totales introducidos no permiten verificar toda la vida laboral.',
  'La fecha principal es el primer día jubilado y de efectos de la pensión, suponiendo cese el día anterior, alta y solicitud en plazo. El último día trabajado cuenta en la cotización, también si es el cumpleaños. No se calcula la cuantía ni se sustituye la resolución del INSS.'
];
// Diferencia real entre las fechas de efectos de las dos pensiones, no el límite legal.
export function effectiveAdvance(result,day=result.day) {
  const ordinary=result.routes.ordinary;
  if(ordinary===null||day===null)return null;
  return ordinary<=day?'0 días':ageAt(day+1,ordinary+1);
}
export function advanceText(result) {
  const actual=effectiveAdvance(result);
  if(actual===null)return 'No se ha podido calcular el adelanto respecto a la jubilación ordinaria.';
  if(actual==='0 días')return 'Con los datos introducidos, no se adelanta la jubilación ordinaria.';
  return `Adelanto efectivo de la jubilación: ${actual}.`;
}
export function showScenarios(result) {
  const {five,six,ordinary}=result.routes;
  return five!==null&&six!==null&&five!==six&&Math.min(five,six)<(ordinary??Infinity);
}
export function milestoneText(m,reference) {
  if(m.already)return `Ya acreditados a ${date(reference)}.`;
  if(m.day===null)return `Faltan ${number(m.remaining)} días. No se alcanzan manteniendo fija la cotización.`;
  return `Faltan ${number(m.remaining)} días desde la consulta. Los alcanza el ${date(m.day)} si continúa cotizando.`;
}
export function resultReason(r) {
  const s=r.state;if(!s)return '';
  if(r.day===r.reference)return `En la fecha de consulta (${date(r.day)}) ya reúne los requisitos numéricos. No se calculan fechas anteriores a la consulta.`;
  const previous=stateOn(r.input,r.day-1),period=yearsMonths(s.rule.globalYears,s.rule.globalMonths),when=date(r.day);
  if(s.total>=s.rule.global&&previous.total<s.rule.global)return `El ${when} completa ${period} de cotización global y reúne los demás requisitos para jubilarse.`;
  if(r.route==='six'&&previous.police<s.rule.sixService&&s.police>=s.rule.sixService)return `El ${when} completa ${yearsMonths(s.rule.sixYears,s.rule.sixMonths)} de servicio policial y reúne los demás requisitos para jubilarse.`;
  if(r.route!=='ordinary'&&previous.police<15*365&&s.police>=15*365)return `El ${when} alcanza los 15 años de servicio policial exigidos y reúne los demás requisitos para jubilarse.`;
  if(r.route!=='ordinary'&&s.fullPoliceYears>previous.fullPoliceYears)return `El ${when} completa ${s.fullPoliceYears} años de servicio policial y reúne todos los requisitos para jubilarse.`;
  if(r.route==='ordinary'&&previous.total<15*365&&s.total>=15*365)return `El ${when} completa los 15 años de cotización y reúne los requisitos de edad para la jubilación ordinaria.`;
  return `El ${when} cumple la edad de acceso y ya reúne la cotización necesaria para jubilarse.`;
}
export function ordinaryText(r) {
  if(r.routes.ordinary===null)return 'No se alcanza la jubilación ordinaria con los datos y las hipótesis introducidos.';
  const d=r.routes.ordinary,s=r.ordinaryState;
  let reason='';
  if(s.rule.year>=2027&&d>addMonths(r.birth,65*12)&&d<addMonths(r.birth,67*12))reason=' Al completar 38 años y 6 meses con los 65 ya cumplidos, no necesita esperar a los 67.';
  return `Sin aplicar el adelanto policial, cumple los requisitos el ${date(d)}, con ${ageAt(r.birth,d)}. Primer día jubilado: ${date(d+1)}.${reason}`;
}
export function scenarioText(r,key) {
  const day=r.routes[key];
  if(day===null)return {title:routeLabel(key),available:false,detail:'No permite jubilarse antes de la fecha ordinaria con estos datos.'};
  return {title:routeLabel(key),available:true,day,pensionDay:day+1,
    detail:`Adelanto efectivo: ${effectiveAdvance(r,day)??'no calculable'}.`};
}
export function diagnosisText(d) {
  if(d.historical) return 'Este cumpleaños es anterior a la consulta. El total aportado no permite conocer lo cotizado entonces.';
  if(d.eligible) return `Puede trabajar hasta ese cumpleaños, incluido, e iniciar la pensión el ${date(d.day+1)}.`;
  const parts=[];
  if(d.missingGlobal) parts.push(`Faltan ${number(d.missingGlobal)} días globales para aplicar la edad ordinaria de 65 años`);
  if(d.age===59&&d.missingSix) parts.push(`faltan ${number(d.missingSix)} días policiales para el tope de seis años`);
  if(!parts.length) parts.push('La reducción obtenida o el mínimo policial todavía no permiten jubilarse en esta fecha');
  return parts.join('; ')+'. La calculadora busca el primer día en que reúne todos los requisitos.';
}
export function traceRows(result) {
  const s=result.state;if(!s)return [];
  return [
    ['Año de la fecha calculada',String(s.rule.year)],
    ['Umbral global para edad ordinaria de 65',`${yearsMonths(s.rule.globalYears,s.rule.globalMonths)} · ${number(s.rule.global)} días`],
    ['Edad ordinaria con los datos de consulta',ageMonths(result.referenceState.ordinaryMonths)],
    ['Edad ordinaria aplicada al resultado',ageMonths(s.ordinaryMonths)],
    ['Cotización policial para el tope de 6',`${yearsMonths(s.rule.sixYears,s.rule.sixMonths)} · ${number(s.rule.sixService)} días`],
    ['Años policiales completos',String(s.fullPoliceYears)],
    ['Reducción antes de aplicar el tope',reduction(s.coefficientDays)],
    ['Reducción aplicada al cálculo de la edad (no es el adelanto efectivo)',result.route==='ordinary'?'Sin reducción':reduction(result.route==='six'?s.reduction6:s.reduction5)],
    ['Adelanto efectivo respecto a la jubilación ordinaria prevista',effectiveAdvance(result)??'No calculable'],
    ['Días futuros añadidos a cada total',number(s.elapsed)]
  ];
}
