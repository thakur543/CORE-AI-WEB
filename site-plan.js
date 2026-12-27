// Turn a short brief or an edit into data. Never accept markup or executable code.
(() => {
  'use strict';
  const catalog = {
    phones: ['Signal', 'Mobile phones', 'Find your next phone.', 'Browse phones by model, storage and price. Compare everyday essentials and flagship features.', 'Shop phones', 'Nova S|128 GB · 6.3 inch OLED · Midnight|19999','Arc Pro|256 GB · Triple camera · Graphite|34999','Air Mini|128 GB · Compact display · Glacier|14999','blue','products'],
    gold: ['Aurum', 'Fine gold · Collection 01', 'Gold, in its purest forms.', 'Explore gold coins, bangles and rings by weight and purity. The prices in this demo are illustrations only.', 'The gold collection', 'Sun coin|24K gold · 1 gram · Sunburst relief|9500', 'Orbit bangle|22K gold · 8 grams · Polished finish|72000', 'Halo ring|18K gold · 3 grams · Sculpted band|23500', 'gold', 'products'],
    goods: ['Market', 'Shop', 'Explore the collection.', 'Browse the collection and choose your favourites.', 'The collection', 'Original|Signature series.|899', 'Classic|Everyday collection.|1199', 'Limited|Special edition.|1599', 'teal', 'products'],
    studio: ['Fieldwork', 'Design studio', 'Good ideas take shape.', 'Identity, digital design and art direction for people building something of their own.', 'Selected work', 'Brand identity|A distinctive mark, a palette and a guide for putting them to work.', 'Digital design|Websites that read clearly on a laptop or a phone.', 'Art direction|A visual language for your next launch, from concept to campaign.', 'violet', 'work'],
    portfolio: ['Aria Sen', 'Independent designer', 'Hello, I’m', 'I design identities and digital experiences. Here are a few of the projects behind my practice.', 'Selected projects', 'Orbit|A flexible identity built around a single repeating shape.', 'Northbound|A field journal and a map of quiet places.', 'Index|An editorial system for stories about technology.', 'orange', 'work'],
    developer: ['Sam Rao', 'Software developer', 'Hello, I’m', 'I turn complex workflows into fast, accessible websites and useful software.', 'Projects', 'Pulse|A live dashboard for small software teams.', 'Trailhead|A trip planner with maps that work offline.', 'Loop|A visual library for reusable UI components.', 'cyan', 'work'],
    photo: ['Studio Vale', 'Photography', 'Light, held still.', 'A collection of landscapes, portrait studies and moments in between. Available for editorial work and private commissions.', 'Selected series', 'Afterlight|Landscapes in the last hour of the day.', 'Passage|A travel notebook in pictures.', 'Still forms|Studies in texture, colour and shadow.', 'gold', 'gallery'],
    cafe: ['Daybreak', 'Coffee house', 'Take it slow.', 'Espresso pulled to order, seasonal brews and a sunny corner for an unhurried morning.', 'On the menu', 'Flat white|Double espresso, silky steamed milk.|180', 'Cold brew|Slow-steeped coffee poured over ice.|210', 'Cardamom latte|Espresso with toasted cardamom and milk.|240', 'terracotta', 'menu'],
    bakery: ['Golden Crumb', 'Neighbourhood bakery', 'Warm from the oven.', 'Slow-fermented loaves, flaky pastries and small-batch cakes. Baked for the table you share.', 'Fresh today', 'Butter croissant|Layered dough with a crisp golden shell.|140', 'Country loaf|Naturally leavened with a dark, crackly crust.|280', 'Lemon tart|Lemon curd in a delicate butter shell.|190', 'pink', 'menu'],
    food: ['Lime & Salt', 'Kitchen & table', 'Around one table.', 'Seasonal plates and fresh ingredients. Browse the menu and plan your next meal with us.', 'Our menu', 'Garden bowl|Grilled vegetables, greens and a citrus dressing.|290', 'House flatbread|Fire-roasted tomatoes, fresh herbs and olive oil.|370', 'Chocolate tart|Dark chocolate, a pinch of sea salt and cream.|220', 'red', 'menu'],
    store: ['Object Club', 'Independent store', 'Everyday essentials.', 'A small collection of thoughtfully designed pieces, chosen for the way they look, feel and last.', 'Shop the collection', 'Market tote|Heavy canvas with a generous shoulder strap.|890', 'Day pack|A roomy bag for work, travel and everyday carry.|2190', 'Mini tote|The compact version of our classic canvas bag.|690', 'blue', 'products'],
    books: ['Dog Ear', 'Bookshop', 'Find your next read.', 'Browse a shelf of handpicked fiction, travel writing and design titles. Search for a favourite or try something new.', 'On the shelf', 'The Quiet River|A novel about family and leaving home.|399', 'Small Roads|An illustrated travel diary.|560', 'In Good Type|A practical guide to typography.|790', 'gold', 'products'],
    shoes: ['Stride', 'Footwear', 'Move your way.', 'Explore our latest silhouettes, from everyday trainers to bold streetwear staples.', 'Shop sneakers', 'Pace 01|Lightweight everyday trainers.|3299', 'Relay 02|Cushioned soles and breathable uppers.|4199', 'Drift 03|A low profile for city walks.|2899', 'lime', 'products'],
    clothing: ['Threadline', 'Independent clothing', 'Cut for real life.', 'Soft cotton, clean lines and everyday layers. Explore the latest drop.', 'New arrivals', 'Classic tee|Relaxed fit in heavyweight cotton.|899', 'Studio tee|Soft cotton jersey and a neat ribbed collar.|1199', 'Weekend tee|A wide, boxy silhouette with dropped shoulders.|999', 'pink', 'products'],
    app: ['Tempo', 'Productivity software', 'Make room for real work.', 'Plan your week, share progress and track the details of each project in one workspace.', 'Features', 'Plan|Give each project a timeline and an owner.', 'Focus|See today’s priorities without opening five different tools.', 'Review|Compare progress with the plan and move deadlines together.', 'purple', 'features'],
    travel: ['Roam', 'Travel studio', 'Take the scenic route.', 'Small-group adventures with time for slow mornings, long trails and the occasional detour.', 'Featured journeys', 'Into the hills|A three-day escape through pine forests and mountain villages.', 'By the water|A quiet weekend on the lake with a sunrise paddle.', 'The high trail|Five days trekking between scenic camps.', 'teal', 'trips'],
    fitness: ['Form Club', 'Fitness studio', 'Stronger, together.', 'Train at your own pace with guided classes and programmes for every level.', 'Find your class', 'Strength|Build confidence with guided resistance training.', 'Conditioning|Short, focused intervals that get you moving.', 'Mobility|Make space to stretch, recover and move freely.', 'lime', 'classes'],
    education: ['Open Desk', 'Learning studio', 'Learn by making.', 'Small classes, guided exercises and thoughtful feedback on the things you build.', 'Explore courses', 'Foundations|Build a working vocabulary with practical examples.', 'Studio|Learn the craft with weekly projects and feedback.', 'Capstone|Create a final piece and present it to your peers.', 'blue', 'courses'],
    blog: ['Margin', 'Independent journal', 'Notes from the field.', 'Short reads on design, places and the everyday details that change how we see things.', 'Latest stories', 'A slower kind of travel|A train window is a surprisingly good frame. Instead of a list of sights, I came home with a notebook of small details. The colour of a kiosk, a bridge at dusk, the names of unfamiliar trees.', 'The shape of a day|I started with a blank page and a single question. What would change if I protected the first hour for one piece of work? After a week, I had the beginnings of a book.', 'Working in colour|A palette can start with a walk. Photograph three surfaces in your neighbourhood, sample the colours and let the quietest one fill the largest space.', 'green', 'posts'],
    event: ['Assembly', 'Event series', 'Meet, share, create.', 'A gathering for curious people. Explore the programme and get in touch to plan your visit.', 'Programme', 'Welcome|Meet your hosts and fellow guests.', 'Main session|Hear new perspectives from invited speakers.', 'After hours|Stay for informal conversations and refreshments.', 'rose', 'schedule'],
    business: ['Northline', 'Local business', 'Here to help.', 'Tell us what you have in mind. We’ll help you plan the next step and see it through.', 'Our services', 'Consultation|Discuss your goals and get a clear outline of your options.', 'Planning|Agree on scope, timing and a suitable budget.', 'Delivery|Work directly with our team through each step.', 'blue', 'services']
  };
  const types = [
    ['shoes',/sneakers?|shoes?|footwear/], ['clothing',/fashion|clothing|apparel|t-?shirts?|hoodies/],
    ['bakery',/bakery|cakes?|cupcakes?|bakery shop|bakeshop|pastries/],
    ['cafe',/café|cafe|coffee(?: shop|house)?|tea shop/], ['food',/restaurant|pizza|kitchen|food|bistro|diner|catering/],
    ['books',/books?|bookstore|bookshop/],
    ['store',/store|e-?commerce|shopping|shop|marketplace|boutique/],
    ['photo',/photograph(?:er|y)|photographer's|photo gallery/], ['developer',/developer|programmer|software engineer|coder/],
    ['portfolio',/personal|portfolio|resume|résumé|cv|designer|artist|freelancer/],
    ['fitness',/fitness|training gym|gym|yoga|workout/], ['travel',/travel|tours?|tourism|adventure|trekking|hiking/],
    ['education',/classroom|tutor(?:ing)?|education(?:al)?|learning|courses?|school|college|academy/],
    ['blog',/blog|news|magazine|journal/], ['event',/event|festival|conference|wedding|concert/],
    ['app',/saas|software|tech|technology|app|startup|platform|ai(?: tool)?/],
    ['studio',/agency|studio|design|creative/], ['business',/business|company|services?|consulting|salon|barber|clinic|hotel|real estate|plumbing|lawyer|dentist|hospital|electrician|construction|interior|furniture|car wash|spa/]
  ];
  const colors = {blue:'#507cff',navy:'#243785',indigo:'#6766ed',purple:'#9255e9',violet:'#aa91ff',lavender:'#c6adff',lilac:'#c3a7ff',pink:'#fb84b2',rose:'#ef557e',magenta:'#e22c9a',red:'#f23f39',terracotta:'#d95632',brown:'#a46241',orange:'#ff682c',peach:'#ffae86',yellow:'#ffc938',gold:'#edb348',green:'#2caa6a',emerald:'#17b580',lime:'#c8f459',teal:'#0e958b',turquoise:'#31d9c3',cyan:'#49d5ee',aqua:'#48dcd5',mint:'#7fe2bc',beige:'#ddc6a3',cream:'#fff0c9',silver:'#b4bac7'};
  const sectionWords = {work:'work|projects?',services:'services?',features:'features?',products:'products?|shop section|catalog(?:ue)?',menu:'menu',pricing:'pric(?:ing|e plans?)|plans',gallery:'gallery|photos?',about:'about(?: us| me)?|bio',faq:'faqs?|questions',contact:'contact(?: us| form| me)?|get in touch|enquiry|booking|reservations?',reviews:'reviews?|testimonials?',skills:'skills?',newsletter:'newsletter|subscribe',posts:'blog|posts?|articles?',schedule:'schedule|timetable',team:'team',classes:'classes',courses:'courses',trips:'trips'};
  const word = p=>new RegExp('(?:^|[^a-z0-9])(?:'+p+')(?![a-z0-9])','i');
  const target=/\b(?:web\s*-?\s*site|web\s*page|site|landing\s*page|home\s*page|html\s*(?:page|site)|one[- ]pager|online\s+(?:store|shop)|portfolio|e-?commerce\s*(?:shop|store)|blog\s*page)\b/i;
  const start=/\b(?:make|create|build|develop|prepare|design|generate|code|craft|write|give|need|want|looking for|set up|launch|gimme|banao|bana do)\b/i;
  const edit=/^(?:(?:can (?:u|you)|please|now|also|and|then|bro)[, ]+)*(?:add|use|remove|delete|drop|replace|change|edit|switch|update|turn|set|rename|rebuild|include|put|give (?:it|the site)|make (?:it|that|the|this|my)|call it|i want|without|with|try|another version|show (?:me )?(?:the )?(?:code|preview|website)|download)\b/i;
  const cut = s=>s?.split(/\s+(?:with|for|using|and (?:a|an|the|add|make|use|include|give|put|show|it|its|i|change|remove|delete|drop|update|set)|in (?:a|an|the|dark|light|blue|green|pink|red|black|white|orange|purple|yellow)|that|which|where|to (?:show|sell|promote|be|display)|website|web ?page|landing page|theme|called|named|featuring|including)\b|[,.!?;\n#]/i)[0].trim();
  function quoted(text,key){
    const m=text.match(new RegExp('(?:^|\\s)(?:'+key+')\\s*(?:(?:is|to|says?|reads?)\\s+|[:=]\\s*)?(?:["“]([^"”\\n]{1,150})["”]|[‘\\x27]([^’\\x27\\n]{1,150})[’\\x27])','i'));
    return (m?.[1]||m?.[2])?.trim();
  }
  function readName(text) {
    const key='called|named|entitled|brand(?: name)?|(?:web ?site |company |business |my )?name(?: it)?|call it|rename (?:it|the (?:web)?site)|title';
    const direct=quoted(text.replace(/hero title/ig,'headline'),key) || quoted(text,'website|web page|landing page|portfolio|for') || cut(text.match(/\b(?:called|named|entitled|(?:brand|website|company|business|my) name(?: is)?|name it|call it|rename (?:it|the (?:web)?site)(?: to)?|(?:the )?name (?:is|to)|title[:=])\s*[:=]?\s+(.+)/i)?.[1]);
    if(direct)return direct.slice(0,52);
    const value=cut(text.match(/\bfor\s+([^,.;!\n]+)/i)?.[1])?.replace(/^["“]|["”]$/g,'');
    if(!value || /^(?:shoes?|books?|clothes|clothing|coffee|education|food|travel|online shopping|myself|a business|students|photography|fitness|ecommerce|kids|baking|school|shopping)$/i.test(value) || /^(?:me|us|a|an|my|our|the|your|selling|showcasing|displaying|users|free|this|[0-9])\b/i.test(value))return '';
    return value.slice(0,52);
  }
  function readItems(text){
    const groups=[];
    const fields='items|products|services|projects|menu|courses|skills|dishes|features|prices|pricing|plans|team|schedule|classes|trips';
    const headings=new RegExp('(?:^|[\\s;])('+fields+')(?: are| include)?\\s*[:=]\\s*','gi');
    const matches=[...text.matchAll(headings)];
    for(const [i,m] of matches.entries()){
      const value=text.slice(m.index+m[0].length,matches[i+1]?.index??text.length).split(/[;\n!?]|\.(?=\s|$)/)[0].trim();
      const items=value.replace(/(\d),(?=\d{3}\b)/g,'$1').split(/,|\||\s+and\s+/i).slice(0,12).map(item=>{
        const [head,...about]=item.split(/\s+(?:—|::)\s+/);
        const price=head.trim().match(/^(.+?)\s*(?:[-–:]\s*)?(?:(?:₹|\$|€|£|rs\.?|inr)\s*)?(\d{1,7}(?:\.\d{1,2})?)$/i);
        const priceSection=/^(?:products|menu|items|courses|prices|pricing|plans|dishes|trips)$/i.test(m[1]);
        return [String(priceSection&&price?price[1]:head).trim().slice(0,65),about.join(' ').trim().slice(0,170),priceSection&&price?Number(price[2]):0];
      }).filter(row=>row[0]);
      const key=m[1].toLowerCase();
      if(items.length)groups.push({id:({items:'',projects:'work',dishes:'menu',plans:'pricing',prices:'pricing'})[key]??key,items});
    }
    return groups;
  }
  function readFAQ(text){
    const pairs=[];
    for(const m of text.matchAll(/(?:^|[;\s])(?:FAQ|Q)\s*[:=]\s*([^?\n]{2,140}\?)\s*(?:A(?:nswer)?\s*[:=]\s*)?([^;\n]{1,300})/gi)){
      pairs.push([m[1].trim(),m[2].trim()]);if(pairs.length===8)break;
    }
    return pairs;
  }
  function parse(input,previous=null,intent=null){
    const text=input.normalize('NFKC').replace(/[\u0000-\u0009\u000b-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g,' ').trim();
    const q=text.toLowerCase();
    const question=/^(?:please )?(?:tell me how|explain|what (?:is|are|does)|how (?:do|to|can i|would|does)|teach me|why|define|describe how|give me ideas)\b/i.test(q);
    const retailBuild=/\b(?:build|create|make|generate|launch|design|develop|set up|give me|want|need|write)\b.{0,90}\b(?:shop|store|storefront|webshop|e-?commerce|marketplace)\b/.test(q)&&!/\b(?:database|function|script|class|schema|table|program|shopping list|app store|play store)\b/.test(q);
    const newBuild=(target.test(q)||retailBuild||/\b(?:build|create|make|design|generate|write)\b.*\b(?:html (?:and )?css|e-?commerce|blog|web app|webshop|shopping page|html5 website|online shop)\b/.test(q)) && (start.test(q) || /^(?:(?:a|an|my|simple|personal|portfolio|business|ecommerce|responsive|modern|dark|new|store|restaurant|coffee|bakery|shopping|fashion|static|html|one.page) )*(?:website|site|web ?page|landing page|portfolio|online (?:store|shop))\b/.test(q));
    const ownerEdit=/\b(?:add|edit|manage|enter|upload|change|update|set|remove|list|adjust|modify|maintain|adding|uploading|editing|manag(?:ing|e)|manual(?:ly)?|seller|admin)\b.{0,90}\b(?:products?|items?|(?:my |the )?inventory|prices?|pricing|catalog(?:ue)?|listings?|stock|product photos?)\b|\b(?:product|price|catalog(?:ue)?|inventory|stock)\s+(?:management|editor|manager|upload|entry)|\b(?:items?|products?|prices?|inventory)\b.{0,65}\b(?:manually|myself|editable)\b/s.test(q);
    const update=previous && edit.test(q) && !/\b(?:new|another|different|second) (?:\w+ )?(?:website|site|landing page|portfolio|web page)\b/.test(q) &&
      (word(Object.keys(colors).join('|')+'|dark|light|black|white|theme|mode|font|colou?r|logo|align|hero|brand|title|background|name|headline|tagline|text|copy|button|cta|card|section|website|site|cart|basket|search|email|form|banner|footer|nav|toggle|headline|rounded|minimal|modern|elegant|bold|'+Object.values(sectionWords).join('|')).test(q) || ownerEdit || /(?:#\w{3,6}\b|call it|rename it|make it (?:a|an)|show (?:the )?code|download it)/i.test(q));
    if (/^(?:remember|forget|teach|save) (?:that|this|my|the|an?|how)\b/.test(q)|| question || (!newBuild && !update) || /\b(?:don['’]?t|do not|never)\s+(?:make|build|generate|create)|\b(?:scrape|crawl|regex|open a website|unit test|python (?:script|function)|javascript function|function (?:to|that)|url validator)\b/.test(q))return null;
    const reuse=Boolean(update && (!newBuild || /\b(?:this|the|my|that|same|existing) (?:web ?site|site|page)|\bit\b/.test(q)));
    const old=reuse?previous:null;
    const kindText=q.replace(/["“][^"”]*["”]/g,'').replace(/\b(?:add|include|with|including|featuring)\b.*$/s,'');
    const pick=s=>types.find(([,re])=>word(re.source).test(s))?.[0];
    // A colour is not a product. Recognise selling verbs and preserve the item
    // even when there is no dedicated catalogue for it.
    const seller=kindText.match(/\b(?:sell(?:s|ing)?|retail|sale of|buy(?:ing)?|marketplace for|shop for|store for|purchase)\s+(?:(?:my|our|some|the|a|an)\s+)?([^,;.!?\n]{1,65})/i)?.[1]?.split(/\s+(?:named|called|using|in|and (?:add|include)|on|online|that|which|where|at|to)\b/)[0]?.trim();
    const retail=kindText.match(/\b(?:for |my |our |an? )((?:[\p{L}\d'-]+ ){1,3})(?:store|shop|boutique)\b/u)?.[1]?.trim()?.replace(/^(?:(?:an?|my|our|online|new|modern|simple|ecommerce|beautiful|luxury) )+/,'');
    const merchandise=seller||((retail||'').split(' ').every(w=>colors[w]||['black','white','dark','online','new','simple','local','a','an','the','store','shop'].includes(w))?'':(!/^(?:online|new|ecommerce|shopping|local|simple|web|my|our|a|an|retail|the|e-commerce)$/.test(retail)?retail:''));
    const learned=intent?.confidence>.78?intent.kind:'';
    const precious=/\b(?:jewel(?:lery|ry|ery)|jewell?ers?|gold (?:e-?commerce|boutique|marketplace|storefront)|(?:store|shop|site|website) for gold)\b/.test(kindText)&&!/\b(?:silver|costume|diamond only|imitation|photography|blog|portfolio)\b/.test(kindText)||
      /\b(?:bullion|goldsmith|gold (?:coins?|bars?|rings?|chains?|bangles?|jewel(?:lery|ry|ery))|(?:22|24|18)k gold|gold shop|gold store|gold dealership)\b/.test(kindText) ||
      (/\bgold\b/.test(merchandise||'')&&!/\b(?:black and gold|gold (?:theme|colou?r))\b/.test(merchandise))||
      (learned==='gold'&&/\b(?:jewell?er\w*|sone|sona|golden rings|bangles?|ornaments?)\b/.test(kindText));
    const devices=/\b(?:(?:smart|cell|mobile|android|flip|feature|camera|used)[ -]?phones?|cellular phones?|smartphones?|mobiles?|iphones?|handsets?|phones?)\b/.test(q);
    const commercial=/\b(?:sell(?:ing)?|sales?|retail|shop|market(?:place)?|store(?:front)?|dealership|deals?|catalog(?:ue)?|e-?commerce|stock|showroom|purchase|buy|trade|trading|order|resell(?:ing)?|outlet|prices?|products?|inventory|listings?|bechne|dukan|dukaan)\b/.test(q);
    const phone=devices&&(commercial||learned==='phones'||/\b(?:for|about) (?:mobile phones?|smart ?phones?|iphones?)\b/.test(q))&&
      !/\b(?:phone (?:numbers?|repair|cases?|covers?|accessories|photography|comparison|reviews? blog)|mobile (?:app|responsive|friendly|repair|accessories)|mobile-friendly|contact phone|android app|screen repair)\b/.test(q);
    const specific=pick(kindText);
    const customSeller=merchandise&&!['clothing','shoes','books','food','cafe','bakery'].includes(specific);
    const next=phone?'phones':precious?'gold':customSeller?'goods':specific||pick(q)||(retailBuild?'store':'')||(learned==='retail'&&/\b(?:cart|order|purchase|buy|shop|sell|basket|checkout|sales)\b/.test(q)?'store':'');
    const kind=(old && !/\b(?:turn (?:it|this) into|make it (?:a|an) |change (?:it|this) to (?:a|an) )/.test(q)?old.kind:next) || old?.kind || 'studio';
    let [name,label,headline,description,heading,a,b,c,color,main]=catalog[kind];
    const item=kind==='goods'?(old?.item||merchandise||'Products').slice(0,52):'';
    if(item){
      name=item[0].toUpperCase()+item.slice(1);
      label='Shop · '+name;headline='Discover '+item+'.';
      description='Explore our selection of '+item+' and choose your favourites.';
      heading='Shop '+item;
    }
    const base=old?.kind===kind?old:null;
    const editor=(main==='products'||ownerEdit&&/\b(?:products?|listings?|inventory)\b/.test(q))&&
      !/\b(?:no|without|remove|disable) (?:the |any )?(?:product editor|editor|admin|manual entry|product management)\b/.test(q)&&
      (kind==='phones'||ownerEdit||base?.editor||/\b(?:editable|manage) (?:shop|store|products?|inventory|prices?)\b/.test(q));
    const sections=base?[...base.sections]:[main,...(kind==='developer'?['skills']:[]),'about','contact'];
    const custom=readItems(text),questions=readFAQ(text);
    const clean=q.replace(/["“][^"”]*["”]/g,'').replace(/\b(?:products|services|menu|items|courses|projects|skills)\s*:[^;\n.]+/g,'');
    const denied=pattern=>new RegExp('\\b(?:without|no|remove|hide|delete|drop|exclude|don[’\\x27]?t (?:include|add|want))\\s+(?:(?:an?|the|any)\\s+)?(?:'+pattern+')(?![a-z0-9])','i').test(clean);
    for(const [id,words] of Object.entries(sectionWords)){
      if(editor&&id==='gallery'&&!/\bgallery\b/.test(clean))continue;
      if(denied(words)){if(sections.includes(id))sections.splice(sections.indexOf(id),1);continue;}
      if((!word(words).test(clean)&&!custom.some(group=>group.id===id)&&!(id==='faq'&&questions.length))||sections.includes(id))continue;
      if((id==='posts'&&kind==='blog') || (id==='work'&&/\bfor (?:work|a project)\b/.test(clean)))continue;
      const pos=sections.indexOf('contact');
      sections.splice(pos===-1?sections.length:pos,0,id);
    }
    const contrast=/\b(?:black (?:and|&) white|monochrome)\b/.test(clean);
    const hex=clean.match(/#([0-9a-f]{6}|[0-9a-f]{3})\b/i)?.[1];
    const accentName=clean.match(word(Object.keys(colors).join('|')))?.[0].trim().replace(/^[^a-z]/,'');
    const accent=hex?'#'+(hex.length===3?hex.split('').map(x=>x+x).join(''):hex):contrast?'#9c9c9c':colors[accentName]||old?.accent||colors[color];
    const dark=/\b(?:light (?:mode|theme|background)|white background|light|white)\b/.test(clean)&&!/\b(?:dark|black)\b/.test(clean)?false:
      /\b(?:dark|black|midnight|night mode)\b/.test(clean)?true:old?.dark??['gold','developer','fitness','shoes','photo','app','event'].includes(kind);
    const flag=(words,defaultValue)=>!denied(words)&&(word(words).test(clean)||Boolean(defaultValue));
    const named=readName(text);
    const brand=(['goods','gold','phones'].includes(kind)&&!/\b(?:name|call|named|called|rename|brand)\b|["“]/i.test(text)?'':named)||base?.name||name;
    const title=quoted(text,'headline|heading|hero title|h1|slogan|main text')||base?.headline||headline;
    const cart=!denied('products|menu') && flag('cart|basket|checkout|shopping bag|ordering|online orders?|order online|place (?:an )?order|order (?:now|food|system|button|form)',base?.cart??main==='products');
    if(cart&&!sections.some(k=>['menu','products'].includes(k)))sections.unshift('products');
    const email=text.match(/\b[a-z0-9][a-z0-9._+-]{0,60}@[a-z0-9.-]{1,90}\.[a-z]{2,16}\b/i)?.[0]||old?.email||'';
    const shop=sections.some(k=>['menu','products'].includes(k));
    const own=base?.custom?{...old.custom}:{};
    for(const group of custom)own[group.id||main]=group.items;
    const order=text.match(/(?:section order|sections in order|sections in this order|order of sections)\s*[:=]\s*([^;\n.]+)/i)?.[1];
    if(order){
      const ids=order.split(/,|→|>|\|/).map(k=>Object.keys(sectionWords).find(id=>word(sectionWords[id]).test(k.trim()))).filter(id=>id&&sections.includes(id));
      const arranged=[...new Set([...ids,...sections])];
      sections.splice(0,sections.length,...arranged);
    }
    const topic=cut(text.match(/\bfor\s+(?:my |our |an? |the )([^,;.!?\n]+)/i)?.[1]);
    const subject=!base && topic && !/^(?:portfolio|business|company|personal|website|project|brand|own|shop|store|work|product|self|family|website design)$/i.test(topic) && topic.length<=55 ? topic : '';
    const intro=quoted(text,'tagline|subtitle|description|intro|subheading')||base?.description||description;
    return Object.freeze({
      navy:/\b(?:navy|dark blue)\b/i.test(clean)||(!/\bbackground\b/i.test(clean)&&!!old?.navy),
      smallLogo:/\blogo (?:a (?:bit|little) )?smaller|smaller logo|shrink (?:the )?logo/i.test(clean)||(!/\b(?:larger|bigger)\b/i.test(clean)&&!!old?.smallLogo),
      name:brand,item,kind,main,heading,accent,dark,sections,editor:!!editor&&sections.includes('products'),cart:cart&&shop,email,
      label:quoted(text,'eyebrow|label')||base?.label||(kind==='phones'?label:subject||label),
      headline:title,description:intro,cta:quoted(text,'button(?: text)?|cta')||base?.cta||'',
      serif:/\b(?:sans|bold|modern|tech)\b/.test(clean)?false:/\b(?:serif|elegant|classic|luxury)\b/.test(clean)?true:base?.serif??['gold','cafe','bakery','food','travel','photo','blog'].includes(kind),
      center:/\b(?:left|split)\b/.test(clean)?false:flag('cent(?:er|re)(?:ed)?|central',base?.center),
      switcher:flag('(?:(?:dark|light) (?:mode )?)?(?:toggle|switcher)|theme switch',base?.switcher),
      search:flag('search(?: bar)?|filters?',base?.search??['gold','phones'].includes(kind)),
      about:quoted(text,'about(?: us| me)?(?: text)?|our story')||base?.about||(kind==='gold'?'Every piece in this collection shows its weight and karat rating. For current availability, pricing and making charges, contact us before placing an order.':''),
      questions:questions.length?questions:base?.questions,
      custom:own,skills:own.skills?.map(row=>row[0]),
      items:[a,b,c].map(x=>{const [n,d,v]=x.split('|');return [item?item+' · '+n:n,d,Number(v)||0];}),
      currency:/\$|\busd\b|dollars?/.test(text)?'$':/€|\beuro/.test(text)?'€':/£|\bgbp/.test(text)?'£':/₹|\binr|rupees/.test(text)?'₹':base?.currency||'₹',
      notes:[...new Set([...(['goods','gold','phones'].includes(kind)?['Example inventory and prices only. Confirm your own catalogue before publishing.']:[]),...(base?.notes||[]),...(/\b(?:payments?|stripe|razorpay|checkout|sign[- ]?in|login|user accounts?|database|backend|back-end|hosting|publish|server|wordpress|react|next\.?js|live chat|api|multiple pages|multi[- ]?page)\b/.test(q)?['This is a one-page HTML prototype. Hosting, frameworks, accounts, payments and server features are outside this build.']:[])])],
      revision:old?old.revision+1:1
    });
  }
  window.SitePlan=Object.freeze({parse});
})();
