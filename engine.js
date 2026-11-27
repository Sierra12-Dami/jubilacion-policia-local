// Motor de fechas. Días civiles UTC: el día de referencia está incluido en los datos.
export const DAY = 86400000;
export function dateDay(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value ?? '')) return NaN;
  const n = Date.parse(value + 'T00:00:00Z') / DAY;
  return Number.isFinite(n) && iso(n) === value ? n : NaN;
}
export const iso = day => new Date(day * DAY).toISOString().slice(0, 10);
export function addMonths(day, months) {
  const d = new Date(day * DAY), y = d.getUTCFullYear(), m = d.getUTCMonth();
  const last = new Date(Date.UTC(y, m + months + 1, 0)).getUTCDate();
  return Date.UTC(y, m + months, Math.min(d.getUTCDate(), last)) / DAY;
}
export const yearOf = day => new Date(day * DAY).getUTCFullYear();
export const contributionDays = (years, months = 0) => Math.ceil(years * 365 + months * 30.41666);
const TABLE = {
  2019:[36,9,65,8,35,6], 2020:[37,0,65,10,36,0], 2021:[37,3,66,0,36,0],
  2022:[37,6,66,2,36,0], 2023:[37,9,66,4,36,6], 2024:[38,0,66,6,36,6],
  2025:[38,3,66,8,36,6], 2026:[38,3,66,10,36,6], 2027:[38,6,67,0,37,0]
};
export function rules(year) {
  const [gy,gm,ay,am,py,pm] = TABLE[Math.min(2027,Math.max(2019,year))];
  return {year,global:contributionDays(gy,gm),globalYears:gy,globalMonths:gm,
    highAge:ay*12+am,sixService:contributionDays(py,pm),sixYears:py,sixMonths:pm};
}
export function reducedDate(birth, ordinaryMonths, reductionDays) {
  // La parte entera de la reducción se resta en años civiles; el resto, en días.
  const whole = Math.floor(reductionDays / 365), remainder = reductionDays % 365;
  return addMonths(birth, ordinaryMonths - whole*12) - remainder;
}
export function stateOn(input, day) {
  const birth = typeof input.birth === 'number' ? input.birth : dateDay(input.birth);
  const reference = typeof input.reference === 'number' ? input.reference : dateDay(input.reference);
  const elapsed = input.project ? Math.max(0,day-reference) : 0;
  const total = Number(input.total)+elapsed, police = Number(input.police)+elapsed;
  const rule = rules(yearOf(day));
  const ordinaryMonths = total >= rule.global ? 65*12 : rule.highAge;
  const fullPoliceYears = Math.floor(police/365), coefficientDays = fullPoliceYears*73;
  const reduction5 = Math.min(5*365,coefficientDays), reduction6 = Math.min(6*365,coefficientDays);
  const date5 = reducedDate(birth,ordinaryMonths,reduction5), date6 = reducedDate(birth,ordinaryMonths,reduction6);
  const minGlobal = total >= 15*365, minPolice = police >= 15*365;
  return {day,total,police,elapsed,rule,ordinaryMonths,fullPoliceYears,coefficientDays,reduction5,reduction6,date5,date6,
    eligible5:minGlobal&&minPolice&&day>=date5,
    eligible6:minGlobal&&minPolice&&police>=rule.sixService&&day>=date6,
    ordinary:minGlobal&&day>=addMonths(birth,ordinaryMonths)};
}
export function validate(input) {
  const errors = [], birth = dateDay(input.birth), reference = dateDay(input.reference);
  if (!Number.isFinite(birth)) errors.push('Introduce una fecha de nacimiento válida.');
  if (!Number.isFinite(reference)) errors.push('Introduce una fecha de referencia válida.');
  if (Number.isFinite(reference)&&reference<dateDay('2019-01-02')) errors.push('El RD se aplica desde el 2 de enero de 2019.');
  if (Number.isFinite(birth)&&Number.isFinite(reference)&&reference<addMonths(birth,16*12)) errors.push('La fecha de referencia debe ser posterior al 16.º cumpleaños.');
  for (const [key,label] of [['total','cotización global'],['police','servicio policial']]) {
    if (input[key]==='' || input[key]===null || input[key]===undefined || !Number.isSafeInteger(Number(input[key])) || Number(input[key])<0) errors.push('Los días de '+label+' deben ser un número entero igual o mayor que cero.');
  }
  if (Number(input.police)>Number(input.total)) errors.push('Los días policiales no pueden superar los días cotizados globales. Están incluidos en ellos.');
  if (Number.isFinite(reference)&&Number.isFinite(birth)&&Number(input.total)>reference-birth+1) errors.push('Revisa los días globales: superan los días transcurridos desde el nacimiento.');
  if (Number.isFinite(reference)&&yearOf(reference)>2200) errors.push('Utiliza una fecha de referencia anterior a 2201.');
  return errors;
}
export function milestone(input, field, target) {
  const reference=typeof input.reference==='number'?input.reference:dateDay(input.reference);
  const remaining=Math.max(0,target-Number(input[field]));
  // Un total ya alcanzado no permite reconstruir el día histórico de cumplimiento.
  return {target,remaining,already:remaining===0,day:remaining===0?reference:input.project?reference+remaining:null};
}
export function policeDaysBetween(start, reference, excluded=0) {
  const first=dateDay(start),last=dateDay(reference),deduct=Number(excluded),errors=[];
  if(!Number.isFinite(first))errors.push('Introduzca una fecha de ingreso válida.');
  if(!Number.isFinite(last))errors.push('Introduzca una fecha de consulta válida.');
  if(Number.isFinite(first)&&Number.isFinite(last)&&first>last)errors.push('La fecha de ingreso no puede ser posterior a la consulta.');
  if(!Number.isSafeInteger(deduct)||deduct<0)errors.push('Los días a descontar deben ser un número entero igual o mayor que cero.');
  const span=last-first+1;
  if(Number.isFinite(span)&&span>=1&&deduct>span)errors.push('No puede descontar más días que los comprendidos entre ambas fechas.');
  return {errors,days:errors.length?null:span-deduct,span:errors.length?null:span,excluded:deduct};
}
export function calculate(input) {
  const errors = validate(input); if (errors.length) return {errors};
  const data = {...input,total:Number(input.total),police:Number(input.police),project:!!input.project};
  const birth=dateDay(data.birth), reference=dateDay(data.reference);
  const start=Math.max(reference,addMonths(birth,59*12),dateDay('2019-01-02'));
  const end=Math.max(addMonths(birth,85*12),reference+2*366);
  const routes = {five:null,six:null,ordinary:null};
  // Se comprueba cada día: los umbrales pueden cambiar al comenzar un año.
  for (let day=start;day<=end;day++) {
    const s=stateOn(data,day);
    if (routes.five===null&&s.eligible5) routes.five=day;
    if (routes.six===null&&s.eligible6) routes.six=day;
    if (s.ordinary) {routes.ordinary=day;break;}
  }
  const candidates=Object.entries(routes).filter(([,d])=>d!==null).sort((a,b)=>a[1]-b[1] || (a[0]==='six'?-1:b[0]==='six'?1:0));
  const [route,day]=candidates[0] ?? [null,null];
  const diagnostics = [59,60].map(age=>{
    const birthday=addMonths(birth,age*12);
    if (birthday<reference) return {age,day:birthday,historical:true};
    const s=stateOn(data,birthday);
    return {age,day:birthday,historical:false,eligible:s.eligible5||s.eligible6||s.ordinary,
      missingGlobal:Math.max(0,s.rule.global-s.total),missingSix:Math.max(0,s.rule.sixService-s.police),state:s};
  });
  const state=day===null?null:stateOn(data,day);
  const activeRule=state?.rule??rules(yearOf(reference));
  return {errors:[],input:data,birth,reference,routes,route,day,pensionDay:day===null?null:day+1,
    state,referenceState:stateOn(data,reference),
    ordinaryState:routes.ordinary===null?null:stateOn(data,routes.ordinary),
    milestones:{global2027:milestone(data,'total',rules(2027).global),
      globalApplied:milestone(data,'total',activeRule.global),
      policeSix:milestone(data,'police',activeRule.sixService),
      policeMinimum:milestone(data,'police',15*365)},diagnostics};
}
