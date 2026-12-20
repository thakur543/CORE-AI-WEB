// Public place information is separate from the user's browser geolocation.
(() => {
  'use strict';
  const lookup=window.CoreLookup;
  const zones={
    utc:'UTC',gmt:'UTC',india:'Asia/Kolkata',ist:'Asia/Kolkata','indian standard time':'Asia/Kolkata','new delhi':'Asia/Kolkata',delhi:'Asia/Kolkata',mumbai:'Asia/Kolkata',bombay:'Asia/Kolkata',bengaluru:'Asia/Kolkata',bangalore:'Asia/Kolkata',jaipur:'Asia/Kolkata',chennai:'Asia/Kolkata',pune:'Asia/Kolkata',hyderabad:'Asia/Kolkata',kolkata:'Asia/Kolkata',ahmedabad:'Asia/Kolkata',lucknow:'Asia/Kolkata',patna:'Asia/Kolkata',kanpur:'Asia/Kolkata',chandigarh:'Asia/Kolkata',
    london:'Europe/London',uk:'Europe/London','united kingdom':'Europe/London',england:'Europe/London',paris:'Europe/Paris',france:'Europe/Paris',germany:'Europe/Berlin',italy:'Europe/Rome',
    dubai:'Asia/Dubai',uae:'Asia/Dubai',tokyo:'Asia/Tokyo',japan:'Asia/Tokyo',china:'Asia/Shanghai',beijing:'Asia/Shanghai',
    singapore:'Asia/Singapore',pakistan:'Asia/Karachi',nepal:'Asia/Kathmandu','sri lanka':'Asia/Colombo','south korea':'Asia/Seoul',seoul:'Asia/Seoul',bangladesh:'Asia/Dhaka',
    'new york':'America/New_York','new york city':'America/New_York',nyc:'America/New_York','los angeles':'America/Los_Angeles','san francisco':'America/Los_Angeles',california:'America/Los_Angeles',seattle:'America/Los_Angeles',chicago:'America/Chicago',sydney:'Australia/Sydney'
  };
  const byCity=new Map((Intl.supportedValuesOf?.('timeZone')||[]).map(z=>[z.split('/').pop().replace(/_/g,' ').toLowerCase(),z]));
  const normalized=s=>s.normalize('NFKC').replace(/’/g,"'").trim().replace(/[.!?]+$/,'').replace(/\s+/g,' ');
  const clean=s=>normalized(s).replace(/^(?:(?:hii*|hey|hello|bro|core(?: ai)?|please|plz|kindly|now|can (?:u|you)|could you|will you|i (?:want|need) to know|tell me|tell|show me|give me|check|find|what(?:'s|s| is| are)|the|what|is|it's)[, ]+)+/i,'')
    .replace(/(?: (?:please|plz|bro|right now|now|currently|at the moment|at present|today))+$/i,'').trim();
  const shortName=s=>s.replace(/[_ ]+/g,' ').replace(/\b\w/g,t=>t.toUpperCase());
  function zone(place){
    if(!place)return Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC';
    const key=place.toLowerCase();
    if(key.endsWith(', india'))return zones.india;
    if(Object.hasOwn(zones,key))return zones[key];
    if(byCity.has(key))return byCity.get(key);
    if(/^[a-z_]+\/[a-z_]+(?:\/[a-z_]+)?$/i.test(place)){
      try{return Intl.DateTimeFormat('en',{timeZone:place}).resolvedOptions().timeZone;}catch{}
    }
    return '';
  }
  function clock(place='',timeZone=zone(place),date=new Date(),shift=0){
    const fmt=(opt,d=date)=>new Intl.DateTimeFormat('en-IN',{timeZone,...opt}).format(d);
    const dateOptions={weekday:'long',day:'numeric',month:'long',year:'numeric'};
    let day=fmt(dateOptions);
    if(shift){
      const parts=Object.fromEntries(new Intl.DateTimeFormat('en-US',{timeZone,year:'numeric',month:'numeric',day:'numeric'}).formatToParts(date).map(p=>[p.type,Number(p.value)]));
      day=new Intl.DateTimeFormat('en-IN',{timeZone:'UTC',...dateOptions}).format(new Date(Date.UTC(parts.year,parts.month-1,parts.day+shift)));
    }
    const t=fmt({hour:'numeric',minute:'2-digit',second:'2-digit',hour12:true}).toUpperCase().replace(/\s+/g,' ');
    const label=place?(place.length<=3?place.toUpperCase():shortName(place)):'Your local time';
    return {mode:'Device clock · '+timeZone,text:shift?(shift>0?'Tomorrow':'Yesterday')+(place?' in '+label:'')+' · '+day:
      label+' · '+t+'\n'+day+' · '+timeZone.replaceAll('_',' ')};
  }
  const coordinates=(lat,lon)=>'Latitude '+Math.abs(lat).toFixed(5)+'° '+(lat<0?'S':'N')+' · Longitude '+Math.abs(lon).toFixed(5)+'° '+(lon<0?'W':'E');
  const valid=(lat,lon)=>Number.isFinite(lat)&&Number.isFinite(lon)&&Math.abs(lat)<=90&&Math.abs(lon)<=180;
  const geoRefs=[{title:'Open-Meteo · GeoNames',url:'https://open-meteo.com/en/docs/geocoding-api'},{title:'CC BY 4.0',url:'https://creativecommons.org/licenses/by/4.0/'}];
  const weatherRef={title:'Weather data by Open-Meteo',url:'https://open-meteo.com/en/docs'};
  async function placeInfo(s,signal){
    const [name,...region]=s.split(',').map(x=>x.trim()).filter(Boolean);
    if(!name)return null;
    const data=await lookup.get('places',{name,count:region.length?24:5,language:'en',format:'json'},signal);
    const matches=(data.results||[]).filter(p=>valid(p.latitude,p.longitude)&&typeof p.name==='string'&&p.name.length<=110);
    const key=name.toLowerCase();
    const shortlist=matches.filter(v=>region.every(word=>{
      const tag=word.toLowerCase().replace(/^(?:usa|united states of america)$/,'us').replace(/^uk$/,'gb');
      return [v.admin1,v.admin2,v.country,v.country_code].some(x=>x?.toLowerCase()===tag);
    }));
    const found=shortlist.find(v=>v.name.toLowerCase()===key)||shortlist[0];
    if(!found)return null;
    const label=[...new Set([found.name,found.admin1,found.country].filter(x=>typeof x==='string'&&x))].join(', ');
    return {...found,label};
  }
  function type(raw){
    const q=clean(raw).replace(/\blongitude\s*(?:and|&|,|\/)\s*latitude\b/ig,'latitude and longitude').replace(/\blat\s*(?:&|and|,|\/| )\s*long\b/ig,'lat and lon');
    if(/^(?:date of (?:birth|death|the |a )|time of (?:the |a )|(?:weather|temperature) (?:on|of) (?:the )?(?:sun|moon|mars|earth|water|space)|(?:weather|temperature) (?:forecast )?(?:this week|tonight|next |on |yesterday)|(?:explain |define )(?:the )?(?:weather|temperature)|weather (?:vs|and|or|meaning)|temperature (?:conversion|scale|in celsius|in fahrenheit))/i.test(q))return null;
    if(/^(?:lat(?:itude)?(?: (?:and |& )?(?:lon(?:gitude)?|long|lng))?|longitude|coordinates?|gps location|location) (?:now|right now|here)$/i.test(normalized(raw).replace(/^(?:what (?:is|are) (?:the )?|tell me )/i,'')))return {kind:'location'};
    if(/^(?:explain |define )?(?:an? |the )?(?:latitude(?:\s*(?:and|&|,|\/)\s*longitude)?|longitude|geographic coordinates|gps coordinates|lat and lon)$/i.test(q))
      return {kind:'definition'};
    if(/^(?:(?:where am i|where i am|where am i located)(?: right now)?|(?:my|our|my current|current|my exact|my device|my present|this device's) (?:gps |current |exact )?(?:location|position|lat(?:itude)?(?:\s*(?:and|&|,|\/| )\s*(?:lon(?:gitude)?|lng))?|long(?:itude)?|coordinates?)(?: here)?|(?:lat(?:itude)? and long(?:itude)?|coordinates?) (?:of|for|at) (?:me|my (?:current )?location))$/i.test(q))return {kind:'location'};
    if(/^(?:how late is it(?: right now| now| here)?|what does (?:the|my) (?:local )?clock (?:say|show)|what day is it|(?:what|which) (?:day|date) (?:is )?(?:it )?today|what is today(?:'s date)?|what date is it|what day of the week is it|what's today|today|tomorrow|yesterday|date|time|aaj ki (?:date|tarikh)|abhi (?:kitne baje (?:hai|hain)|kya time hai)|time kya hai|kitne baje (?:hai|hain))[?!.]*$/i.test(normalized(raw)))return {kind:'time',shift:/tomorrow/i.test(raw)?1:/yesterday/i.test(raw)?-1:0};
    const time=q.match(/^(?:(?:my|the|current|present|exact|local|today(?:'?s)?|right|real|tomorrow'?s|yesterday'?s) )*(?:time(?: ?zone)?|date|day|date and time|time and date|day and date)(?: is it| is| now| right now| today| here| for me| on my (?:device|phone|computer)| in my (?:location|city|time ?zone))*(?: (?:in|at|of|for) (.+))?$/i);
    if(time)return {kind:'time',place:/^(?:(?:my|our) (?:city|country|(?:current )?location|region|area|time ?zone)|me|here)$/i.test(time[1])?'':(time[1]||'').replace(/^the /i,''),shift:/\btomorrow/i.test(q)?1:/\byesterday/i.test(q)?-1:0};
    const alt=q.match(/^(.{2,52}?) (?:local |current )?(?:time|date|time ?zone)$/i);
    if(alt&&zone(alt[1]))return {kind:'time',place:alt[1]};
    const pair=q.match(/^(?:(?:straight.line |air )?distance (?:from|between)|how far (?:is it )?from|how many (?:km|kilometers|kilometres|miles) from) ([\p{L}\p{M} .,'’-]{2,54}?) (?:to|and) ([\p{L}\p{M} .,'’-]{2,54})$/iu);
    if(pair&&!/\b(?:drive|driving|road|train|flight|by car|car|route|walking)\b/i.test(q))return {kind:'distance',place:pair[1],other:pair[2]};
    const ask=q.match(/^(?:the )?(?:gps |geographic |geo )?(?:lat(?:itude)?(?:\s*(?:and|&|,|\/| )\s*(?:lon(?:gitude)?|lng|long))?|longitude(?: and latitude)?|coordinates?|gps location|location)(?: (?:in|of|for|at))?\s+(.+)$/i) ||
      q.match(/^(.+?) (?:gps )?(?:coordinates|latitude and longitude|latitude|longitude|lat lon)$/i);
    if(ask&&!/^(?:and )?(?:latitude|longitude|long|lat|lon)$/i.test(ask[1]))return {kind:'coordinates',place:ask[1]};
    const weather=q.match(/^(?:how(?:'s| is) (?:the )?)?(?:(?:today'?s|tomorrow'?s|current|live|the|expected) )*(weather(?: forecast| like)?|temperature|forecast|humidity|sunrise(?: and sunset)?|sunset|wind speed|chance of rain|rain forecast)(?: (?:today|tomorrow|now|right now))?(?: (?:at|in|for|of|near))?(?: (.+))?$/i)||
      q.match(/^(?:will it rain|is it raining|when (?:is|does) (?:the )?sun (?:rise|set)) (in|at) (.+)$/i);
    const reverse=q.match(/^(.+?) (weather|temperature|forecast|sunset|sunrise|humidity)$/i);
    if(weather||reverse){
      const place=(weather?weather[2]||'':reverse[1]).replace(/ (?:tomorrow|today|right now|now)$/i,'');
      return {kind:'weather',place:/^(?:here|me|near me|today|tomorrow|my (?:location|city|area))$/i.test(place)?'':place,tomorrow:/\btomorrow/i.test(raw)};
    }
    return null;
  }
  const currentWeather=code=>({0:'Clear sky',1:'Mainly clear',2:'Partly cloudy',3:'Overcast',45:'Fog',48:'Freezing fog',51:'Light drizzle',53:'Drizzle',55:'Heavy drizzle',56:'Freezing drizzle',57:'Freezing drizzle',61:'Light rain',63:'Rain',65:'Heavy rain',66:'Freezing rain',67:'Freezing rain',71:'Light snow',73:'Snow',75:'Heavy snow',77:'Snow grains',80:'Light showers',81:'Showers',82:'Heavy showers',85:'Snow showers',86:'Heavy snow showers',95:'Thunderstorm',96:'Thunderstorm with hail',99:'Thunderstorm with hail'})[code]||'';
  async function weather(p,tomorrow,signal){
    const req={latitude:p.latitude,longitude:p.longitude,timezone:'auto',forecast_days:2,
      current:'temperature_2m,relative_humidity_2m,wind_speed_10m,weather_code',
      daily:'temperature_2m_max,temperature_2m_min,precipitation_probability_max,sunrise,sunset,weather_code'};
    const w=await lookup.get('forecast',req,signal);
    const i=tomorrow?1:0,c=w.current||{},d=w.daily||{},pick=k=>d[k]?.[i],n=Number.isFinite;
    const data=[];
    if(!tomorrow&&n(c.temperature_2m)){
      data.push([currentWeather(c.weather_code),c.temperature_2m+'°C',n(c.relative_humidity_2m)?'Humidity '+c.relative_humidity_2m+'%':'',n(c.wind_speed_10m)?'Wind '+c.wind_speed_10m+' km/h':''].filter(Boolean).join(' · '));
    }
    if(n(pick('temperature_2m_min'))&&n(pick('temperature_2m_max'))){
      data.push([tomorrow?'Tomorrow':'Today',tomorrow?currentWeather(pick('weather_code')):'',pick('temperature_2m_min')+'–'+pick('temperature_2m_max')+'°C',n(pick('precipitation_probability_max'))?'Rain or snow chance up to '+pick('precipitation_probability_max')+'%':''].filter(Boolean).join(' · '));
    }
    if(!data.length)throw Error('No forecast.');
    if(pick('sunrise')&&pick('sunset'))data.push('Sunrise '+pick('sunrise').split('T')[1]+' · Sunset '+pick('sunset').split('T')[1]);
    return {text:p.label+'\n'+data.join('\n'),mode:'Weather · Open-Meteo',notice:'Model estimate · '+String(tomorrow?pick('time')||'':c.time||pick('time')||'').replace('T',' ')+' '+(w.timezone||p.timezone||'local time'),sources:[weatherRef,...geoRefs]};
  }
  const missing=()=>({mode:'Place lookup',askCity:true,text:'Which city should I look up? Include the country or state if there are several matches.'});
  const paused=()=>({mode:'Web off',text:'Web search is off. Enable online sources in Runtime settings to look this up. The device clock and local tools still work offline.'});
  function distance(a,b){
    const radians=x=>x*Math.PI/180;
    const dy=radians(b.latitude-a.latitude),dx=radians(b.longitude-a.longitude);
    const h=Math.sin(dy/2)**2+Math.cos(radians(a.latitude))*Math.cos(radians(b.latitude))*Math.sin(dx/2)**2;
    return 2*6371.0088*Math.asin(Math.sqrt(Math.min(1,Math.max(0,h))));
  }
  async function run(job,enabled,signal){
    const s=job.place||'';
    if(job.kind==='definition')return {mode:'Geography',text:'Latitude measures how far north or south a place is from the equator, from 0° to 90°. Longitude measures how far east or west it is from the prime meridian, from 0° to 180°. Coordinates list latitude first.'};
    if(job.kind==='location')return {mode:'Device location',location:true,text:'Use your browser’s location permission to show your latitude and longitude in this chat. CORE AI keeps these coordinates on this device.'};
    if(job.kind==='time'&&zone(s))return clock(s,zone(s),new Date(),job.shift);
    if(!s||!lookup.publicText(s)||s.length>70||!/^(\p{L}[\p{L}\p{M} ,.’'-]*)$/u.test(s))return missing();
    if(job.kind==='time'&&/^(?:us|usa|united states(?: of america)?|canada|russia|australia|brazil|indonesia)$/i.test(s))return {mode:'Time zones',askCity:true,text:s+' spans multiple time zones. Which city do you mean?'};
    if(!enabled)return paused();
    if(job.kind==='distance'){
      if(!job.other||!lookup.publicText(job.other))return missing();
      const [a,b]=await Promise.all([s,job.other].map(city=>placeInfo(city,signal).catch(()=>null)));
      if(!a||!b)return {mode:'Place unavailable',text:'I couldn’t locate both cities. Include a state or country for each city and try again.'};
      const km=distance(a,b);
      return {mode:'Great-circle distance',text:a.label+' to '+b.label+'\nAbout '+Math.round(km)+' km ('+Math.round(km/1.609344)+' miles) in a straight line.',
        notice:'Estimated from the city coordinates. Road distances will differ.',sources:geoRefs};
    }
    const p=await placeInfo(s,signal).catch(()=>null);
    if(p){
      if(job.kind==='weather'){
        try{return await weather(p,job.tomorrow,signal);}catch{return {mode:'Weather unavailable',text:'I found '+p.label+', but couldn’t retrieve a current forecast. Try again shortly.',sources:[weatherRef]};}
      }
      if(job.kind==='time'&&p.timezone){
        try{return {...clock(p.label,p.timezone,new Date(),job.shift),sources:geoRefs};}catch{}
      }
      if(job.kind==='coordinates')return {mode:'Place coordinates · GeoNames',text:p.label+'\n'+coordinates(p.latitude,p.longitude)+(p.timezone?'\nTime zone · '+p.timezone:''),
        notice:'Representative point for this place. Include the country or state to narrow a match.',sources:geoRefs};
    }
    if(job.kind==='coordinates'){
      const [article]=await lookup.encyclopedia(s,signal,true).catch(()=>[]);
      const c=article?.coords;
      if(c&&valid(c.lat,c.lon))return {mode:'Place coordinates · Wikipedia',text:article.title+'\n'+coordinates(c.lat,c.lon),sources:[article]};
    }
    return {mode:'Place unavailable',text:'I couldn’t verify a location for “'+s+'”. Try a city and country or check your connection.'};
  }
  window.CoreLive=Object.freeze({run,type,clock,zone,valid,coordinates,paused});
})();
