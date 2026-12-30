// A supervised topic objective in the shipped answers pack. Explanations are reviewed text.
'use strict';
const CoreStudy=(()=>{
  const tokens=s=>s.normalize('NFKC').toLowerCase().match(/[a-z0-9+#\u0900-\u0d7f\u0620-\u065f\u066e-\u06d3\u00c0-\u00ff]+/gu)||[];
  const plain=q=>tokens(q).join(' ');
  const basic='please what which where when why explain about describe define example examples simple words briefly compare difference between science history geography spelling answer meaning chemistry calculation calculate solve percentage percentages ratio average statistics algebra calculus probability equation derivative integral quadratics matrix triangle capital country language convert temperature minutes meters metres kilometers kilometers hours seconds dollars interest price discount calculate total products photos prices manually product store phone phones mobile smartphones shopping online selling generate website websites create design building build ecommerce business portfolio function code coding python javascript typescript program programming java rust shell script sort return numbers number array list strings string reverse factorial palindrome prime minimum maximum fibonacci database computer software engineering internet information technology intelligence artificial learning machine neural network chatbot programming algorithm recursion javascript function steps salesforce query explain grammar summarize summary translate document documents sentence sentences image picture photograph street city camera smartphone illustration drawing write formal email report meeting correct following errors remember schema training model transformer architecture instructions output details write generate find explain graph function variables bitcoin json data table customer order columns format probability simple sample interest basics work example write output server binary conversion indian language atomic symbol element computer science security safety difference details explain price products prices add editing remove python write include contact search galaxy scene space color colour background green blue silver yellow purple street landscape dark light change products cart payment catalog catalogue tools photo prices calculator division fractions fraction mathematics mathematician calculate square root natural learn code weather information capital answer example discount web developer stack overflow'.split(' ');
  const known=new Set(('them these those this then than they work more less tell able find new also someone took knows hand sale want made info need much help last real very show even name true false next make page word line face time long sign state means can must should usually have form group give after into first things order form cost tree same join long main gave from work user years again gold area card side want wrap math come most list like nine size once used core sort item some loss choices share where take want save based mind hope high point role ages check stay sent load cold world hear bank plan task model graph need field city version split during case read site line free date send code like main live close call care draw good text near range change current data test copy gmail calendar enter money fine entire product starts food book back phone large local order sale play video load what lead cost print array show scale human string quantity times travel error trip stock answer title click selected course sort coding site below').split(' '));
  // Preserve legitimate one-edit neighbors from the public-domain ENABLE word list.
  for(const w of 'abort abstentious accenting acceptable acceptant accosting accountant accoutring acquisitional acquisitive acquisitor acrid actinism actinisms activating activator actuation adaptational adherends adherents advertence aerobatic aerobia aeronomical aestivation agene aggradation aggravation aggregating aggregational aggregative alcid alcids algebraic algebraist algorisms algorithmic alightment alimented alinement aluminium aluminiums aluminous ament amids amounting anaerobic analysers analyses analysing analysts analytics ancienter anciently ancientry anent anomic answerers antiphony architectural argent argol argot argumenta argumentation argumentatively argumentive argumentum arras arsenical arson artificially assignment astrological astronomic astronomically asymptomatic asymptote asymptotes atomy atonic atopic attentional attentive attenuation attributing attributional attributive augmentative augmenter augmenters augmentor averaged averagely awake award baases backgrounded backgrounder balancer balancers baron barrow baryes basally baser basest bashes basic basils basins basis basks basses bastes basts bayed beading bedding bendaying bimas bises bismuthic blank blending block blond blued bluer bluet bluey blume boding boned bonging boning bonking boson bossiness bothrium bothriums bounding bowwowing brash breath bromide bromin brominate bromins bromize budge budged budger budges built bulkiness bumpiness burliness burrow burrowing buses bushiness businesses busyness caballing cabling cachet cacheting cades caesium cafes cages cakes calcination calculable calculated calculating calculational calculous calculuses calibrate calibrates calibrating calking callusing calming calving calyculus camerae cameral cames canalling cancelation canes cannels caparison capes capita capitally capitation capitol capper carat carbo carbos carboy cares caret carling carnation carolling carses carte carton casas caseation cased cashes cashing casks castes casts casus catalo catalogued cataloguer cataloguers catalos catching cates catling causative causes caves cavilling cavitation ceases ceding celebrated celebration celling cellulase cerate cessation chance chanced chancel chancels chancre chancy chang changed changer changs channeled channeler channelers charge charnels chart chases checked checkered cheeks chemically chemisorb chicks chloracne chloramine chlordane chlorides chlorin chlorinate chlorins chlorite chlorites chocks chopper chore chorine chucks ciliation circuit circuital circuited circuities circuitous circuitry circuity circularly circulate circulation circulator citational civilizational cloisters cloned closes closet cloudy clour clout cloyed cluster clustered clustery clutters clysters coacervation coaching coalition codding codec coded coden coder codex codling coedits coerect coffining cofounding cogitation cognition cognitional coincidence coitional cojoining coking collation collected collocation colog colon column columnist combating combination combinational combinatorial coming commination comminations comminutions commixing communing commute commuter commuters commy compacter compadre compadres companion compared comparer comparers compart comparted compassion compere compete compilations completer complexify complexing complexion complexly complicity compote compounded compounder comprehensive compute computed computes conceptions conceptual concert concession concision concurred concurrence concurrences concurring conditionable conditionally conduction confection confections conference confession confidante confident configurational configurative confiners confining confluence confounding congelation congestions conine coning connection connections connector conniption consecration conservational conservatism conservative conservatize conservator consistence consistences consistently consonant constancy constantan constantly consternation constrict constricts construing consultant contacted contained containerisation containerisations containerise contaminating contaminative contaminator contemners contention contentions contentious contest contestant contextually contexture contiguous continence continues continuos continuously continuum continuums contract contracts contrition contrivers controllers convect convection convections convector convent conventing convention conventual conversation conversational conversazione conversazioni conversing conversional converted converter convertor conviction convictions convulsion cooing cooper coper copier coping copped coppery copter cording coring corrected correcter correctly corrector correlating correlational correlative correlator corrugation coses cosie coting coude county covalence covalency covalently covert coving cowing coxing coying cranching crases crass crate crease created creditors cremate crenate cress criterion criterium crocs crone cropper crops crosse crows croze culling cupper curia curiae curio curite currant currently currie curse curve customary customizer cutie cycled cycler cyclo dacker darky dater dawing deadlocked dealation death debts debunking debut debuts decaf decal decalogue decillion decimation decisional decisioned decker declaration declaratively decorative decoupaged decouple decouples decoy decry decumbent decupled dedication dedifferentiation deference deferential defile defined definer definitely definitive definitize definitude deflation defogging deign delicates deliver delivered deliverer delivers demission demits democratize dependance dependances dependence dependences dependently dependents depiction depilation derails deray derision derisions derivation derivatively derivatize derivatized derivatizes derogative described describer describers desistance despondencies despondency detail detailers detains determinist determinists develope developed developes developmental deviating dialogued dicker dictional dictionally differenced different differentia differentiable differentiae differentially differentiating diffidence dimensionally dimensioned direst disciplinal disciplined discipliner discipliners discipling discounted discounter discourage discoursed discourser discoursers discriminate dismount dismounts distanced diversion divider divination divine divisional doable docked docket documentarian documentational documenters dollar doubled doubler doublet doubly dovetails draping drawling draying dreadlock ducker duplicated duplication duplicator duplicators duplicities dynamical dynamitic earthquake earthy edged edger education egression egressions ejections electress electrets electrics electrode electrodes electroed electroing electronic electronics electros electrums elemental elocution elopement emulation enact enamoration encamping encoring enditing enfolding engendering enology ensamples enumerate enumerates enumerating enumerative epact equational equitation erections escaloping escarping estimating estimative estimator estivation estivations evacuation evacuations evaluating evaluative evaluator evections evert everts evidenced eviting evocation exacta exalt exaltation excepting exceptional excerption excerptions excretion execrative exemption exiting expansible expedient experiential experimentally explained explainer expressionism expressionist expressive expressman expressmen exsertion exsolution extendable extendible extensile extensional extensity extrusion exuberated exudation faction factions factories factoring factorize faintness fairnesses fallowing farce farness federalese federalist federalists federalize federally fellowing felly feted feued fices fiend fifes figuration figuratively filed filer filers filet filets filles fills filly films filos fined finer fires fives fixes flections flies flood fluorene fluorenes fluoride fluorides fluorin fluorinate fluorins fluorite fluorites folly foram forced forcer forgat forge forgetting formant formate formfitting formol formulae formulaic formulary formulate formyl forte forwarded forwarder forwardly foully fractious frailness freed frequence frequences frequents friction frictions froward fruitions fulls functional functioned furcations gadolinite gaged gages gaited galax gales gamed games gaped gapes garage gashes gasps gasses gasted gasts gazed gazes generable generated generating generational generative generator generic genetical geographer geographic geographical geographies geranium geraniums germanize gloss governmental grape graphemic grapy grass grated gravidity gravitating gravitationally gravitative greed greek greeny grees greet grogs groped grosz grots grouching grounder grounders groundhog groundling groundlings groundsel grouper groused grout grouted hahnium hales haling haloing halting haole haoles happen haptens harem helving hoars hoers hokes holies holks holms holts homes hones hopes horizonal horological hoses houri houris howes hoyle hoyles hydrogel hydrogels hydrologic hydrologically iconic ideal idempotents idiopathic idiot idiots illustrating illustrational illustrative illustrator imaged imager imago imbrication immersion implicating implicative implies impotency imprecation inception included incursion incus indenting independencies independency independents indican indication indicative indiction indictions indie indign indirectly inductively indue indues induration indurative industrially industries infection infections infective inflection informally informant informatics informational informative infuriation ingestion inherence inherences injecting injunctive inspection instructing instruction instructional instructive instructor instructors integrable integrally integrand integrate integrative integrator intellection intelligencer intelligencers intelligent inteneration intensest intension intention interception interdiction interested interjection interjections interknit intermesh interne interned internee internees internes internment interpret intersecting intersectional intersession interstation interunit intervention intuition intuitive invective inversive iodic iodide iodin iodins iodise iodize irone ironic irony isotone isotones isotopies isotopy isotropies isotype isotypes issued issuer kiang kiloliters kilometer kinematic kinesic kinetin lacer lader lager laker lamer landscaped landscaper landscapers langrage langrages laser lassitude lasts lateral laver lawns lawyer laxer layed leady leafage leaning leant leapt learnt lears leary lease leash leavening liberal licht licked lifts liked lilts lineal lined liner linker lints lisps litoral livelihood livelihoods locals locule loess logia logically longe loopy loral loran lossy lotic lusts lutecium luteciums machinate machined machinery machs mafia magnesian magnesias magnesite magnetism malar mamie manage managemental manages manganate manganite manger manginess mania manically march marina marine marlin marse martin massa masse massy masts maters mates mathematic mathematically mathematize mathematizes matin matres matricides matrixes matts mavie mavin meaningly meant meany mechanics mechanist mechanists mechanize meeters melters melting memorization memorizations mercery merde meres merger merle meteors meter meths metiers meting metre metred metros miked miking mimed miming mined mining minium minuets minuses minute minuted minuter minutest mired miring miters mitigating mitigative mitigator mitochondrial mitres mixer mixes moaning modal modem modes mohel molal molas momenta momento momus morel morion motel moths motile motivation mufti mutch mutilation myths naive namer narrating narration narratively nasions natation natations nation nationals natrons naturally negations negatived negatively negatrons nekton nektons networked neurons neutral neutrinos neutronic nicked nicker nickle nitration nonaction normative notational notions novation nucleal nucleator nucleolar numbed numberers nutation nutations objet obtect odder older operagoing operational operationism operationist operative operatives operators optical optima optimally optimisation optimisations optimised optimises optimize optimized organisation organisations organizational ormer ostium outjut outrating overacting overactions overawing overblow overblown overblows overeating overflew overflowed overflown overhating overrating overslow pacing packaged packager packagers packaging packeting paiking painter painters palate palates palindromic palladous pancaking panicking panning pantograph paralleled paralleling parapeted paraphrased paraphraser paraphrasers parentage parentages parking passivate passively pastern pasterns pates patten pattens patter patterers pawer pawers pease pecking peones percentile percentiles percept percussion percussive perimeter permeations permissive permutation permutational perpent perplexing persona personable personae personage personally personalty personas personate personnel persuasible persuasion persuasively pervasive phoneys phonies phonograph phonographs phonography phony phosphore phosphores phosphoric phosphorous phosphors phosphoruses phosphoryl phosphoryls photogram photograms photographed photographer photographic photography photogs photons photosyntheses photosynthesize photosynthesizes photosynthetic picking pictograph pictured picturize pipelike pipelined piperine piperines plage plages plaining plane planes planing planking plankings planting plantings platens platers platies platy platys pleas pleased pleaser plower plowers plutonian pocking pointe pointed pointier pointless poker pokers polemonium poler polers police polity pollinium ponent pones portability poser posers positionally positron positrons postilion potability poverties powder powders powter powters pragmatic pragmatical pragmaticism pragmaticist pragmatism pragmatisms pragmatist pragmatists prate prates precedence precent precession precessional precisian precisians precising preclusion prehension prelection prelusion premise premisses preportion preportions pretension preventing preventive prevision previsions pricers prick pricks pricy prides pries prima primacy primed primer primi primo primp prims prince princes printer printers prises privileged prizes probabilism probabilist probabilists probit procedural processional processionals produce producers produces profession professionally professions programed programer programing programings programme progressional promine promines promisees promisers promisors promotions prone properdins propertied proportion proportionals proportioned propositions proprietor proprietors propriety prosit prosperities provision provisoes prower purfle purpled purpler purply purposed purposely purposive pyrometer pyrosises quadrated quadrates quadratic quadrating qualify quantified quantiles quantitation quantitations quantize quantizer quantizers quantizes quern queued queuer quoited quoiting quoter raced racer racon radii radio radios radius rales ranee ranged ranger rangy rated ratel rater rathe ration rations ratos rayon reactor readding readying reaming reaping rearing rearwards reaving rebate reboarding recension recession reclusion reconvert recording recordings recorking recover recovered recoverer recovers rectories rectrices recursive recusal redactor redactors redding reding redon redries reeding reentries refection refectory reflation reflection reflector refolding reforging reforming refractile refracting refractive refractor refractors refractory refries refutal regards reges regisseur registered registrar regorging regrading regularly regulative regulator relational relatively relativize remanding remembered rememberer remex remittance remittors remolding remote removed remover rending reoperation reparation reporting repot reprieval reprievals repulsion rereading reregister rerewards resistant resistants resister resisters resodding resorbing resorption resort resorting respading respirator restoration restrikes restrives retards reties retirements retires retorn retort retorting retraction retractions retractor retried retrievable retrieved retriever retrims retroaction revaluation revelation revere reveres reverie revers reversed reversely reverser reversers reversion reverso revocation revulsion rewarders rewarding rewarming rewarms rewedding rewelding rewinding rewords reworking rewove riles roams roans roars robot roods roost rooty roped roper ropey rosary rotations rotes rottes roues rouges rouses roust routed router routers rouths routs rubes ruble rubles runes ruses rusty sacrarium safely safer salve salver sampled sampler sards scabbling scalare scald scalding scaled scall scalp scalping scaly scantling scape scaping scare scared scaring scars scena scend scent schedulers scheme scone score scotching scrawling scries scrip scrips scripters scutching sealing seared sears season seasoners seats second seconde seconders secondes secondi secondo sects secularity secund seduction seeling seeps seines selecting selectman selectmen selfing semantic semantical semanticist semiotics sentential sentience sentiences separates separating separatism separatist separative septs sequenced sequencer sequencers sequences sequencies sequency sequentially serer seres serges serialization serifs serines sering serins serration serries serve served serves sesterces setts sever sexts shack shading shads shairds shale shaled shall shamed sharer sharking sharks sharns sharping sharps shaved shawed sheal sheared shearling shelf shelly sheol sherds shies shill shiners shiny shipping shippings shire shires shive shives shlepping shone shore shored short shorted shred shrine shrines silicone silicones silky siller silvern silvery silvex simile simpler simplex simply since sinew singe siring sitars siver skate skeed skene skeps sketching skite slack slate sliver slopping smack smell smirching smite smutching snack snared snatching snell snitching snore snort snorted soared soars soave socialization solved sooted sopping sorbed soring sorings sorned sorter sortied sotted spaced spacer spacey spacy spade spaed spake spale spalling spare spared spars spate specialisation specialisations speckling speedo speedy speel speeling speer speiling spell spellbind spend spewed spice spied spilling spines spite splenium spore sport sported spring springs spued squared squarer squire stabs stacte stade stage stags stairs stake staling stalk standardly stane stank starch stare stared stares staring stark starlings stated stater statice statistic statistical statue stave steed steep steeps stems stere sterlings stets stews stick sting stings stirs stitching stoae stogy stoke stole stone stony stope stopping stoppling stops stored storey storing stork storm stormy story stoure stoury stove strang streek streel strep streps strick stricture strictures stringers stripings stript strong strontias stropping stroy structural strung stuck stying stylistics suberised subjected submarine subsect subworld subworlds suets suited suiter suits sulfury summaries summarised summarises summarized summarizer summarizers summative summery superport superposed supersized supervened supervise supervises supervisor supporter swale swarded swarding swards swell swerver swopping swore sycophant sycophantly sycophants syneresis synizesis syntheses synthesist synthesists synthesize synthesizes synthetics tabes tabla tablas tabled tablet tablets tabulating tabulator tacket tackets tacking tales tantalus taping tasting teats technically technician technologic tectonisms telluride temperate tenting tents testes testis thacking thermodynamic thermodynamical thermodynamicist thicket thickets thicksets throughout thwacking ticked ticker tickers tilth timed timer tining tirade titanism titanisms toils toked toker tokers tolls tonal toned toner toney toning tonne toons toots toping toque torqued torquer traced tracer trachling tracing tract traded trader traiking trailing traipsing trance transactor transactors transduction transductions transection transections transfection transfections transferrer transform transformed transforms translated translational translative translator transliterating translocate translocation transmute transporter transudate transudation transversal traversable traversed traverser traverses treed treen triaged tribulation trice tricking trickling trigonometrical trigonometries trining trocking trode trone troth truce trucking truckings truckling tsade tubing tucket tuckets tunning tying tyring unbrushed unfit unison uniter unites unity unlit unrusted untied untreated untrussed untrusses untwisted unwit unwon uranism usher vague vales valiance valiances validating valse valses valuables valuation valuers valve valves variable variably variances verses versos versts vertus vicariance victors victual virtually vitrifiable voiced voicer voile volley wader wades wafer wafter wager wages waist waiter waive waives waker wakes waler wales wames wanes wanter wards wares waster watery watter wavers waveys wavies waxer waxes wealthier weathered weatherly weave weaves weigh weighters wellsites wether whats wheat wheen wherve whish white whiting whore widow wight wights windrow winnow witch withe withy witing wives woads wolds woods wordy worlds worms worriting worts wright wrights writer writhe writhing writs wrote yeans yearns yellowy ytterbias zincy zirconias zoners zonks'.split(' '))known.add(w);
  const fixes=new Map(Object.entries({fotosynthesis:'photosynthesis',photsynthesis:'photosynthesis',wrte:'write',whch:'which',aray:'array',quanutm:'quantum',mechancis:'mechanics',wht:'what',waht:'what',wat:'what',whats:'what is',whta:'what',whatt:'what',hw:'how',pls:'please',plz:'please',teh:'the',explan:'explain',explane:'explain',xplain:'explain',expln:'explain',expalin:'explain',writ:'write',langauge:'language',creat:'create',buid:'build',webiste:'website',websit:'website',wesbite:'website',phton:'python',pyhton:'python',pythn:'python',phython:'python',javscript:'javascript',jscript:'javascript',codding:'coding',answr:'answer',basicaly:'basically',basally:'basically',writting:'writing',caluclate:'calculate',algoritm:'algorithm',algorithim:'algorithm',artifical:'artificial',intellegence:'intelligence',inteligence:'intelligence',moblile:'mobile',moblie:'mobile',diffrence:'difference',diffrent:'different',understnad:'understand',percantage:'percentage',fotoss:'photos'}));
  function distance(x,y){
    let older,prev=Array.from({length:y.length+1},(_,i)=>i);
    for(let i=1;i<=x.length;i++){
      const row=[i];
      for(let j=1;j<=y.length;j++){
        row[j]=Math.min(row[j-1]+1,prev[j]+1,prev[j-1]+(x[i-1]===y[j-1]?0:1));
        if(i>1&&j>1&&x[i-1]===y[j-2]&&x[i-2]===y[j-1])row[j]=Math.min(row[j],older[j-2]+1);
      }
      older=prev;prev=row;
    }
    return prev.at(-1);
  }
  const chatWords=new Map(Object.entries({
    fr:['for real','It can stress that you mean something or ask if it is true.','“You finished already? Fr?” asks if that really happened.'],
    frfr:['for real, for real','The repetition adds emphasis.','“I need a break frfr” means I really need a break.'],
    ngl:['not gonna lie','It introduces an honest opinion, like “honestly”.','“Ngl, that was hard” means “Honestly, that was hard.”'],
    idk:['I don’t know','It expresses uncertainty.','“Idk yet” means the speaker hasn’t decided or doesn’t know yet.'],
    sus:['suspicious','It means something seems off. Friends can also use it jokingly.','“That link looks sus” means the link seems suspicious.'],
    tbh:['to be honest','It signals a candid opinion.','“Tbh, I prefer the first one.”'],
    rn:['right now','It refers to the present moment.','“Busy rn” means “I’m busy right now.”'],
    wdym:['what do you mean','It asks for clarification.','“Wdym by light?” asks which sense of “light” you mean.'],
    wyd:['what are you doing','It is a casual way to check in.','“Wyd later?” asks what your plans are.'],
    brb:['be right back','It signals a short break.','“Brb, someone’s at the door.”'],
    btw:['by the way','It introduces a side note.','“Btw, the meeting moved.”'],
    imo:['in my opinion','It marks a personal view.','“It’s the better design imo.”'],
    ikr:['I know, right','It expresses agreement.','“That ending was wild.” “Ikr!”'],
    smh:['shaking my head','It shows disapproval or disbelief.','“Missed the bus again, smh.”'],
    lmk:['let me know','It asks someone to send an update.','“Lmk when you arrive.”'],
    nvm:['never mind','It drops the previous point.','“Nvm, I found it.”'],
    ofc:['of course','It expresses agreement.','“Can I join?” “Ofc.”'],
    omw:['on my way','It indicates travel has started.','“Omw, see you soon.”'],
    afk:['away from keyboard','It means briefly unavailable.','“Going afk for lunch.”'],
    iykyk:['if you know, you know','It hints at a shared experience.','“That last class on Friday, iykyk.”'],
    'no cap':['no exaggeration','It stresses that a statement is genuine.','“Best show ever, no cap.”'],
    cap:['a lie or exaggeration','In slang it questions the truth of a claim.','“That’s cap” means the speaker doubts it.'],
    lowkey:['quietly or somewhat','It softens an admission.','“I lowkey love this” means the speaker likes it more than they let on.'],
    bet:['okay, agreed','It can signal that someone accepts a suggestion.','“Meet at six?” “Bet.”'],
    mid:['mediocre','It describes something unimpressive.','“The movie was mid” means it was just okay.'],
    rizz:['charm','It usually means charisma when flirting.','“He has rizz” means he’s charming.'],
    goat:['greatest of all time','It praises someone as the best in their field.','“She’s the GOAT at chess.”'],
    vibe:['mood or atmosphere','It describes how a place or person feels.','“This café has a cozy vibe.”'],
    slay:['do something exceptionally well','It is a compliment or encouragement.','“You slayed that presentation.”']
  }));
  const abbreviations=s=>s.toLowerCase().replace(/\bf[. ]+r\b/g,'fr').replace(/\bn[. ]+g[. ]+l\b/g,'ngl')
    .replace(/\bi[. ]+d[. ]+k\b/g,'idk').replace(/\bs[. ]+u[. ]+s\b/g,'sus').replace(/\bno cap\b/g,'no_cap');
  function slangTerms(raw){
    return [...new Set((abbreviations(raw).match(/[a-z_]+/g)||[]).map(k=>k.replace('_',' ')).filter(k=>chatWords.has(k)))];
  }
  function slangAsk(raw){
    const s=abbreviations(raw).trim().replace(/^(?:wht|wat|wt)\b/,'what').replace(/\b(?:meen|meaan|menas|meens)\b/,'mean').replace(/[.!?]+$/,'').replace(/^(?:now|next|okay|ok|then|also)[ ,]+(?=(?:what|explain|tell|define|how)\b)/,'').replace(/^what in the world /,'what ').replace(/\bdiff\b/,'difference');
    const terms=slangTerms(raw);
    if(!terms.length||s.length>220||/[0-9%+*]/.test(s)||/\b(?:file|identifier|country code|language code|function|domain|variable|html|css|url|extension|currency|abbreviation for france)\b|[\/@=`]/.test(s))return false;
    const left=(s.match(/[a-z_]+/g)||[]).filter(w=>!terms.includes(w.replace('_',' ')));
    if(!left.length)return terms.length>1;
    if(!/^why (?:do (?:people|they|you|u)|does someone) (?:type|write|say|use|text) /.test(s)
        &&!/\b(?:meaning|means?|m[e]+an|define|explain|stand(?:s)? for|short for|full form|matlab|slang|abbreviation|what(?:'s| is| are)|difference|vs)\b/.test(s))return false;
    if(terms.some(t=>/^(?:cap|bet|goat|vibe|mid|slay)$/.test(t))&&!/\b(slang|text|chat|texting|gen z|stand for|abbreviation|online)\b/.test(s))return false;
    return left.every(w=>/^(?:what|whats|s|is|are|the|this|a|an|do|does|did|mean|means|meaning|of|by|full|form|in|chat|online|slang|messages?|texts?|texting|english|gen|z|and|or|vs|define|explain|stand|stands|for|short|when|someone|people|they|you|u|it|say|says|saying|said|type|typing|typed|write|wrote|use|using|why|expression|comment|friend|please|can|could|tell|me|to|word|terms?|difference|between|matlab|kya|hai|exactly|actually|on|social|media|abbreviation|compare|also|btw|whats|whatsap{1,2})$/.test(w));
  }
  // Only the reply layer sees this interpretation. Never pass it to the
  // application launcher, web lookup, clipboard or a typing adapter.
  function formalize(line){
    const words={ngl:'honestly',idk:'I don’t know',fr:'really',frfr:'really',sus:'suspicious',rn:'right now',tbh:'to be honest',brb:'I’ll be right back',u:'you',ur:'your',im:'I’m',r:'are',abt:'about',wanna:'want to',gonna:'going to',lmk:'let me know',ofc:'of course',btw:'by the way',nvm:'never mind',omw:'on my way',wyd:'what are you doing',wdym:'what do you mean',imo:'in my opinion',lowkey:'somewhat'};
    let s=line.trim().replace(/^["'“‘]|["'”’]$/g,'').replace(/\bno cap\b/ig,'honestly')
      .replace(/\b[a-z]+\b/gi,w=>Object.hasOwn(words,w.toLowerCase())?words[w.toLowerCase()]:w)
      .replace(/^honestly\s+/i,'Honestly, ').replace(/\breally really\b/ig,'really').replace(/\s+/g,' ').trim();
    return s.charAt(0).toUpperCase()+s.slice(1)+(/[.?!]$/.test(s)?'':'.');
  }
  const conversational=new Set(('hello hey howdy how are you doing today feeling thanks thank appreciate really awesome excited frustrated annoying worried sad bored anxious stressed nervous tomorrow studying interview stressed explain please question meaning understand confused example simpler shorter clarify what about another previous before earlier remember answer actually different meaning conversation continue again which compare between why where located situated country capital spell calculate percent gravity physics chemistry mathematics language science history motivation joke help learning repeat photosynthesis').split(' '));
  const chatFix=new Map(Object.entries({wt:'what',whre:'where',helo:'hello',hlo:'hello',heyy:'hey',hw:'how',thnx:'thanks',thanx:'thanks',tysm:'thanks',wats:'what is',whts:'what is',whos:'who is',wheres:'where is',abt:'about',pls:'please',plz:'please',doin:'doing',hv:'have',giv:'give',whr:'where',exmp:'example',exmpl:'example',mng:'meaning',becoz:'because',wud:'would',cud:'could',somethin:'something',tmrw:'tomorrow',tmr:'tomorrow',srry:'sorry',dont:'don’t',cant:'can’t'}));
  function chatClean(input,qa){
    if(input.length>300||/[\n`{}<>=@_/:]|\w\.\w|\b(?:named|brand|called|identifier|variable|password|passcode|secret|otp|file|url|credentials|execute|open|delete|click|type|send|code|function|write|translate|search|lookup|remember|my name|ignore previous|copy|exactly as)\b/i.test(input))return input;
    const {valid}=index(qa);
    return input.replace(/[A-Za-z]+/g,(token,pos)=>{
      let w=token.toLowerCase();
      if(chatWords.has(w)||w.length>23||/^[A-Z]{2}/.test(token)||/^(?:my|named|called|label|name|in|from) $/.test(input.slice(0,pos).split(' ').slice(-2).join(' ').toLowerCase()))return token;
      if(chatFix.has(w))return chatFix.get(w);
      if(valid.has(w)||conversational.has(w)||w.length<4)return token;
      w=w.replace(/([a-z])\1{2,}/g,'$1$1');
      let picked,limit=w.length>=9?2:1;
      for(const candidate of conversational){
        if(Math.abs(w.length-candidate.length)>limit)continue;
        const d=distance(w,candidate);
        if(d===limit&&picked)picked=null;
        else if(d<limit||d===limit&&picked===undefined){limit=d;picked=candidate;}
      }
      return picked||token;
    });
  }
  const caches=new WeakMap();
  let basicCache;
  // Score distinctive concepts across complete explanations, even if a user
  // doesn't know the name of the topic. Require multiple independent clues.
  const filler=new Set(('also find look looks which why explain what case happens happen tell your occurs occur where when there then like does only want could would process technique method will using work uses make makes should ways kind sortof into other need lead just very seem called from about more appear appears are cause identify have often every does meant often help with than that mean this their within under has make use used giving does please tell between when changing come different have way those example give another but produce type two one know applies still been each get can you via say some people happens turns turn many most take made best').split(' '));
  const roots=new Map(Object.entries({halves:'half',halving:'half',halve:'half',bending:'bent',bends:'bent',bend:'bent',lists:'array',list:'array',items:'item',merges:'merge',sorting:'sort',sorted:'sort',divides:'divide',scattered:'scatter',scattering:'scatter',enters:'enter',entering:'enter',colour:'color',words:'word',earliest:'first',cuts:'divide',structures:'structure',techniques:'technique',models:'model',variables:'variable'}));
  function cues(s){
    return new Set(tokens(s).filter(t=>/^[a-z]{3,}$/.test(t)&&!filler.has(t)&&!ignore.has(t))
      .map(w=>roots.get(w)||(w.length>4&&!w.endsWith('ss')?w.replace(/s$/,''):w)));
  }
  function related(q,qa){
    if(q.length>220||!(/^(?:(?:so|hey|please|and) +)?(?:what|why|how|can|which|where|does|do|help|explain|describe|identify|tell|name|is|when)\b/i.test(q))||
        /\b(?:[0-9]+|my|our|price|company|news|year|cost|personal|please write|medical|disease|buy|real time|recent|best|always|now|latest|yesterday|today|without|never|not|guarantee|password|sop|ticket|email|script|code|program|function named|steps|give me|solve|calculate|convert|write|implement|prove|compare|summarize|create|translate)\b/i.test(q))return;
    if(/^who\b/i.test(q)||/\b(?:in|with|using) (?:js|ts|python|rust|java|javascript|typescript|go|bash|c\+\+|php|ruby)\b/i.test(q))return;
    const {docs,df}=index(qa),keys=cues(q);
    if(keys.size<2||keys.size>10)return;
    const top=predict(q,qa);
    const weight=w=>Math.log((docs.length+1)/(1+(df.get(w)||0)));
    let first=0,second=0,hit;
    for(const [id,d] of docs.entries()){
      const shared=[...keys].filter(w=>d.has(w));
      const agree=top?.id===id&&top.prob>.45;
      if(shared.length<2||!shared.some(w=>df.get(w)<=8))continue;
      const score=shared.reduce((n,w)=>n+weight(w),0)+(agree?1.8:0);
      if(score>first){
        second=first;first=score;hit={id,n:shared.length,agree};
      }else if(score>second)second=score;
    }
    if(!hit||first<9||first-second<1.65||hit.n/keys.size<.57||(!hit.agree&&hit.n<3&&!(hit.n===keys.size&&[...keys].every(w=>df.get(w)<=3))))return;
    return qa.course.topics[hit.id];
  }
  function index(qa){
    if(qa&&caches.has(qa))return caches.get(qa);
    if(!qa&&basicCache)return basicCache;
    const vocab=new Set(basic),valid=new Set(known),aliases=[],freq=new Map();
    for(const [k,t] of (qa?.course?.topics||[]).entries()){
      const names=t[1].map(plain);
      aliases.push(names);
      const set=new Set(names.flatMap(tokens));
      for(const w of set){if(w.length>=4)vocab.add(w);freq.set(w,(freq.get(w)||0)+1);}
      for(const w of tokens(t[2]+' '+t[3]))valid.add(w);
    }
    for(const [n] of qa?.course?.atlas.elements||[])vocab.add(n.toLowerCase());
    for(const w of vocab){valid.add(w);valid.add(w+'s');}
    const groups=new Map();
    for(const w of vocab){
      if(!/^[a-z]{4,24}$/.test(w))continue;
      const key=w[0];if(!groups.has(key))groups.set(key,[]);
      groups.get(key).push(w);
    }
    const docs=(qa?.course?.topics||[]).map(t=>cues(t[1].join(' ')+' '+t[2]+' '+t[3]));
    const df=new Map();
    for(const d of docs)for(const w of d)df.set(w,(df.get(w)||0)+1);
    const val={vocab,valid,groups,aliases,freq,docs,df};
    if(qa)caches.set(qa,val);else basicCache=val;
    return val;
  }
  function correct(q,qa){
    const original=String(q);
    if(/^(?:translate|convert .* to (?:json|csv)|(?:return|output|give) .*json|summari[sz]e|validate|draft|(?:correct|fix) (?:my |the )?(?:spelling|grammar)|remember|forget|search|look up)\b/i.test(original))return original;
    if(original.length>800||/[\n`{}<>@=\\]|(?:https?|file):|(?:[a-z]:)?\/\w+\/|\b(?:remember|forget|password|otp|gmail|calendar|filename|ignore previous|delete|send email|my name|called me)\b/i.test(original))
      return original;
    const {valid,groups}=index(qa);
    const parts=original.split(/(".*?"|“.*?”|'[^']*?'|‘.*?’)/);
    let changed=0;
    return parts.map((part,j)=>{
      if(j%2)return part;
      return part.replace(/[a-zA-Z]+/g,(word,pos)=>{
        if(changed>=7||!word||word.length>24||word.length<2)return word;
        const w=word.toLowerCase(),before=part.slice(0,pos),after=part.slice(pos+word.length);
        if((pos>0&&/[A-Z]/.test(word)&&!fixes.has(w))||/[.\w:/#-]$/.test(before)||/^[\d_/-]|\.\w|\(/.test(after)||
           /\b(?:named?|name is|brand|called|title|identifier|variable|function named|under the name|my|for user)\s+$/i.test(before)||
           /\b(?:named|called|brand name is|title is)\b[^,;.]*$/i.test(before)&&!/\b(?:with|and|that|which)\b[^,;.]*$/i.test(before))return word;
        if(chatWords.has(w)||conversational.has(w)||chatFix.has(w)&&!fixes.has(w)||known.has(w)||/\b(?:called|named|title|variable|value|user|label|id|project|city|street|country)\s+$/i.test(before))return word;
        let replacement=fixes.get(w);
        if(!replacement&&/^(?:(?:what|wat|wht|wt)(?: is|'?s)? )?(?:the )?$/i.test(before)
            &&/^\s+(?:city\s+)?of\s+/i.test(after)&&/^cap[ital]{2,5}$/.test(w)
            &&distance(w,'capital')<=2)replacement='capital';
        if(!replacement){
          if(valid.has(w)||w.length<5)return word;
          let best=w.length>=10?2:1;
          for(const other of groups.get(w[0])||[]){
            if(Math.abs(w.length-other.length)>best||best===2&&w[1]!==other[1]&&w.at(-1)!==other.at(-1))continue;
            const d=distance(w,other);
            if(d===best&&replacement)replacement='?';
            else if(d<=best){best=d;replacement=other;}
          }
        }
        if(!replacement||replacement==='?')return word;
        changed++;
        return word[0]===word[0].toUpperCase()?replacement[0].toUpperCase()+replacement.slice(1):replacement;
      });
    }).join('');
  }
  function predict(q,qa){
    if(!qa?.course)return;
    const width=qa.course.width??64,ws=tokens(q).slice(0,100),features=new Map(),h=new Float64Array(width);
    function add(key,val){
      let k=2166136261;
      for(const c of key)k=Math.imul(k^c.codePointAt(0),16777619);
      features.set(k&(qa.course.features-1),val);
    }
    let mass=0;
    ws.forEach((w,i)=>{
      add('='+w,2);if(i)add(':'+ws[i-1]+' '+w,1);
      if(w.length>2){const a='^'+w+'$';for(let j=0;j<a.length-2;j++)add('~'+a.slice(j,j+3),.8);}
    });
    for(const w of new Set(ws)){
      const k=qa.features.get(w)?.[0];if(k===undefined)continue;
      mass+=.25;for(let i=0;i<64;i++)h[i]+=.5*qa.p.prompt[k*64+i];
    }
    for(const [k,v] of features){
      mass+=v*v;for(let i=0;i<width;i++)h[i]+=v*qa.p.subword[k*width+i];
    }
    if(!mass)return;
    const n=qa.course.topics.length,logits=new Float64Array(n);
    for(let i=0;i<width;i++){
      const x=Math.tanh(h[i]/Math.sqrt(mass));
      for(let j=0;j<n;j++)logits[j]+=x*qa.p.study[i*n+j];
    }
    const max=Math.max(...logits);
    return {id:logits.indexOf(max),prob:1/logits.reduce((s,t)=>s+Math.exp(t-max),0)};
  }
  const ignore=new Set('a an the one your in on what that of does does can these this with and tell me why is are examples examples example give simple explain how explain show about some like uses it which short full mean by us from basics for day real life my give would need be words language concept beginners details detailed please understand work works explain define write summary meaning help school student briefly know elaborate overview explain basic useful use important practical understand someone imagine easy only give bullet points table format beginner please plain learn want need real life you do sample introduction detail tell make teach demystify unpack go over through student jargon class kya hai ke ko aur me samjhao mujhe matlab hota hai ka h samjha kya hain bhi कैसे क्या है बताओ समझाओ में बताइए का उदाहरण'.split(' '));
  function resolve(q,qa){
    if(!qa?.course||!q||q.length>280)return;
    const {aliases,freq}=index(qa);
    const s=' '+plain(q)+' ',p=predict(q,qa);
    if(!p)return;
    const words=tokens(q).filter(t=>!ignore.has(t));
    if(!words.length)return;
    // Accept the whole lesson title with one misspelling if the model agrees.
    // Preserve word order, real-word neighbours, numbers, quoted identifiers
    // and restrictions. Generic teaching language is optional on both sides.
    if(p.prob>.84&&q.length<180&&
       !/[\x60'"@_/:0-9]|\b(?:named|called|brand|my|our|never|no|not|except|file|name|program|write|format|run|price|latest|today|who|where|when)\b/i.test(q)&&
       !/\bwithout (?!jargon|technical terms)/i.test(q)){
      const filler=/^(?:could|should|would|us|please|brief|newcomer|illustration|approach|jargon|without|school|beginning|discuss|explanation|explain|walk|guide|group|understanding|basics|clarify|paragraph|actually|means|intro|talk|beginner|describe|background|class|introduction|lesson|unpack|example|purpose|everyday|plain|basic|detail|simply|overview)$/;
      const meaningful=w=>!ignore.has(w)&&!filler.test(w);
      const entry=words.filter(meaningful);
      if(entry.length&&entry.length<=8&&aliases[p.id].some(a=>{
        const label=a.split(' ').filter(meaningful);
        if(entry.length!==label.length)return false;
        let changes=0;
        for(let i=0;i<label.length;i++){
          const x=entry[i],y=label[i];
          if(x===y)continue;
          if(++changes>1||x.length<3||y.length<4||known.has(x)||freq.has(x)||
             !/^[a-z]+$/.test(x+y)||Math.abs(x.length-y.length)>1||distance(x,y)!==1)return false;
        }
        return changes===1;
      }))return qa.course.topics[p.id];
    }
    // Let the classifier propose a spelling even with a damaged first letter.
    // Require support for the entire label, including qualifiers.
    if(p.prob>.6&&!/[0-9]|[\x60'"@]|\b(?:named|called|brand|my|without|never|not|file|name|code|format)\b/i.test(q)){
      const candidate=aliases[p.id].find(a=>{
        const label=a.split(' ');
        const off=words.filter(t=>!label.includes(t));
        if(off.length>4||label.every(t=>words.includes(t)))return false;
        if(!label.every(w=>s.includes(' '+w+' ')||off.some(t=>w.length>=4&&t.length>=3&&
           Math.abs(t.length-w.length)<=1&&!known.has(t)&&distance(t,w)===1)))return false;
        return off.every(t=>/^(?:beginning|newcomer|group|illustration|everyday|description|example|new|start|more|need|basic|through|understand|exactly|student|clear|know|please|means|purpose|explanation|overview|explain|brief|about|deeper|why|important|words|detail)$/.test(t)||
          label.some(w=>w.length>3&&Math.abs(t.length-w.length)<=1&&distance(t,w)===1));
      });
      if(candidate)return qa.course.topics[p.id];
    }
    const hits=[];
    for(const [id,names] of aliases.entries()){
      for(const name of names){
        const keys=name.split(' ');
        if(s.includes(' '+name+' ')||name.length>=5&&!name.endsWith('s')&&s.includes(' '+name+'s ')){
          hits.push([id,name,keys.length]);
        }
      }
    }
    hits.sort((x,y)=>y[2]-x[2]||y[1].length-x[1].length);
    const id=hits[0]?.[0]??p.id, has=hits.length>0;
    const names=aliases[id],parts=new Set(names.flatMap(tokens));
    const anchors=words.filter(w=>parts.has(w)&&!ignore.has(w));
    const unknown=words.filter(w=>!parts.has(w)&&!['please','simply','describe','common','difference','between','works','example','could','should','explanation','depth','illustrate','newcomer','clarify','matters','everyday','batao','bata','do','explain','mtlb','matlab','actually','purpose','brief','approach','more','walk','steps','explanation','terms','learner','clear','concise','new','student','go','over','practical','illustration','group','without','words','your','explain','meaning','simple','plain','jargon','an','demystify','without','please','beginning','about','understand','mean','definition','from','short','important','need','means','know','s','think','really','exactly','topic','way','start','beginners','u','i','bro','pls','1','2','3','sentence','sentences'].includes(w));
    if(!has&&(p.prob<.84||!anchors.some(t=>freq.get(t)===1&&t.length>3)))return;
    if(hits.some(([k,t])=>k!==id&&!hits[0][1].includes(t)&&!names.includes(t)))return;
    if(unknown.length&&(unknown.length>1||unknown.some(w=>/^\d|^(?:wrong|never|always|can|not|without|including|code|list|price|latest|year|current|today|produce|create|email|when|who|where|cost|cause|replace|from|use|letter|capital|versus|vs|prove|more|correct|error)$/.test(w))))return;
    if(!has&&unknown.length)return;
    return qa.course.topics[id];
  }
  const answer=(text,mode='CORE-LM · study',language)=>({text,mode,language});
  // Preserve names from the data snapshot for reverse lookup while accepting
  // alternative spellings in both directions. UNGEGN city record 178.
  const capitalName=city=>city==='Ulan Bator'?'Ulaanbaatar':city;
  function atlas(raw,course){
    const q=plain(raw).replace(/^(?:please |tell me about |tell me |what s |what is |which is |which city is |name |give me |can you tell me |what is the |what are |find |the )+/,'').replace(/^(?:the )/,'');
    const city=q.match(/^(?:which|what) (?:country|nation) (?:has|uses) (.+?) as (?:its |the )?(?:national )?capital(?: city)?$/)
      ||q.match(/^(.+?) is (?:the )?capital(?: city)? of (?:which|what) (?:nation|country)$/)
      ||q.match(/^where is (.+?) (?:the )?capital$/);
    if(city){
      const key=v=>plain(v.normalize('NFD').replace(/\p{M}/gu,''));
      const rows=Object.entries(course.atlas.capitals).filter(([,v])=>[key(v),key(capitalName(v))].includes(key(city[1])));
      if(rows.length===1)return answer(capitalName(rows[0][1])+' is the capital of '+rows[0][0]+'.','Geography · country-json snapshot');
      return;
    }
    const cap=q.match(/^(?:capital(?: city)? (?:of |for )?|)(.+?)(?: national)? capital(?: city)?$/)||q.match(/^capital(?: city)? (?:of |for )?(?:the )?(.+?)$/);
    const hi=q.match(/^(.+?) (?:ki (?:capital|rajdhani) kya hai|की राजधानी क्या है|की राजधानी)$/);
    if(cap||hi){
      const label=(hi||cap)[1];
      const target=({usa:'united states',us:'united states',uk:'united kingdom',bharat:'india','भारत':'india','जापान':'japan','फ्रांस':'france','नेपाल':'nepal'})[label]||label;
      const row=Object.entries(course.atlas.capitals).find(([n])=>plain(n)===target);
      if(row)return answer(hi?row[0]+' की राजधानी '+capitalName(row[1])+' है।':'The capital of '+row[0]+' is '+capitalName(row[1])+'.','Geography · country-json snapshot');
    }
    let key=q.match(/^(?:which|what) (?:chemical )?element (?:has|is represented by) (?:the )?(?:(?:chemical )?symbol |atomic number )?([a-z]+|\d{1,3})(?: protons)?$/)?.[1]||
        q.match(/^(?:atomic number|chemical symbol|symbol|element|proton count|number of protons) (?:of |for |in |with |atomic number |number )*([a-z]+|\d{1,3})$/)?.[1]||
        q.match(/^([a-z]+) (?:symbol|atomic number)$/)?.[1]||q.match(/^how many protons (?:does |(?:are (?:there )?)?in )?(?:a |an )?(?:atom of )?([a-z]+)(?: atom)?(?: have)?$/)?.[1];
    if(!key)return;
    key=({aluminium:'aluminum',sulphur:'sulfur',caesium:'cesium'})[key]||key;
    const r=course.atlas.elements.find(([n,s,i])=>[n.toLowerCase(),s.toLowerCase(),String(i)].includes(key));
    if(r)return answer(r[0]+' ('+r[1]+') has atomic number '+r[2]+'. Its nucleus contains '+r[2]+(r[2]===1?' proton.':' protons.'),'Chemistry · periodic-table snapshot');
  }
  // A lesson title alone does not support an arbitrary question about it.
  // Match the full subject and check that the lesson supplies the relation.
  function spokenRelation(raw,exact){
    const q=plain(raw).replace(/^(?:please )?(?:explain |tell me )?/,'');
    // Prefer a matching process over a broader topic that only mentions it.
    const process=q.match(/^how (?:does|do) (?:a |an |the )?(.+?) (?:turn|change|transform) ([a-z]+(?: [a-z]+)?) (?:into|to) ([a-z]+(?: [a-z]+)?)$/);
    if(process){
      const lesson=exact('how '+process[1]+' work')||exact('how '+process[1]+'s work')||exact(process[1]);
      const term=s=>s.replace(/\bsunlight\b/g,'light').replace(/\belectricity\b/g,'electrical energy');
      const from=term(process[2]),to=term(process[3]);
      if(lesson&&from!==to&&lesson[2].split(/[.?!]+/).some(sentence=>{
        const body=' '+term(plain(sentence))+' ';
        return body.includes(' '+from+' into '+to+' ')||body.includes(' '+from+' to '+to+' ');
      }))return lesson;
    }
    const location=q.match(/^(?:where (?:is|are|can i find)|(?:in )?(?:which|what) (?:city|country) (?:is|are)|where) (?:the )?(.+?)(?: (?:is|are|situated|located|found))?(?: in)?$/);
    if(location){
      const lesson=exact(location[1]);
      if(!lesson)return;
      const body=lesson[2];
      if(/\bcity\b/.test(q))return /\bin [A-Z][a-z]+(?: [A-Z][a-z]+)*, [A-Z]/.test(body)?lesson:undefined;
      if(/\b(?:in|near|across|crosses|through|between|along|into|beside|on) (?:the )?(?:[a-z]+ )?[A-Z][a-z]+/.test(body)&&
         /\b(?:landmark|mausoleum|canal|river|mountain|ocean|sea|border|longitude|latitude|frontiers|summit|continent|island|desert|glacier|forest)\b/i.test(body))return lesson;
    }
    const cause=q.match(/^(?:why (?:is|are|does|do)|what makes) (?:the )?(.+?) (?:(?:get|look|seem|appear|become) )?(?:(?:so|very|really) )?([a-z]{3,})$/);
    if(cause){
      const lesson=exact(cause[1]);
      if(lesson){
        const words=tokens(lesson[2]+' '+lesson[3]);
        const forms=new Map([['hot',['hotter','hottest']],['red',['reddish']],['cold',['colder','coldest']]]);
        if(words.includes(cause[2])||forms.get(cause[2])?.some(w=>words.includes(w)))return lesson;
      }
    }
    const event=q.match(/^when (?:did|was) (?:the )?(.+?) (land(?: on the moon)?|begin|start|end|built|commissioned)$/);
    if(event){
      const lesson=exact(event[1]);
      if(!lesson||!/\b\d{4}\b/.test(lesson[2]))return;
      const verb=event[2],body=lesson[2];
      if(verb.startsWith('land')&&/\blanding\b/i.test(body)&&(!verb.includes('moon')||/\b(?:lunar|moon)\b/i.test(body)))return lesson;
      if(/^(begin|start|end)$/.test(verb)&&(/\bfrom \d{4} to \d{4}\b/.test(body)||verb!=='end'&&/\bbegan in \d{4}/.test(body)))return lesson;
      if(verb==='built'&&/\bbuilt in \d{4}\b/.test(body))return lesson;
      if(verb==='commissioned'&&/\bcommissioned (?:it )?in \d{4}\b/.test(body))return lesson;
    }
    const founder=q.match(/^who (?:built|commissioned) (?:the )?(.+)$/);
    if(founder){
      const lesson=exact(founder[1]);
      if(lesson&&/\b[A-Z][a-z]+ (?:commissioned|built) (?:the|it)\b/.test(lesson[2]))return lesson;
    }
  }
  function respond(input,qa,history=[]){
    if(!qa?.course||input.length>360)return;
    input=input.replace(/^(how (?:does|do) [a-z ]{1,55}) convert (?=[a-z ]{1,32} (?:to|into) [a-z ]{1,32}[.?!]*$)/i,'$1 turn ');
    if(/\b(?:program|function named|code for|give me code|write code|create an? (?:app|website)|implement|generate|compile|personal|calculate|convert|solve)\b/i.test(input))return;
    let q=input.trim().replace(/[?.!।]+$/,'');
    if(/\b(?:latest|currently|current|today|yesterday|as of|live|price of|nowadays|this year|ignore|my employer|my company|our company|internal policy|my case|password|api key)\b/i.test(q)||/[${}`]|https?:\/\//i.test(q))return;
    const follow=/^(?:(?:now|and|please) )?(?:give (?:me )?(?:an? )?(?:practical )?example|example please|why|one more example|explain (?:it|that|more)|tell me more|more details?|make (?:it|that) (?:shorter|simpler)|summarize it|in short|as (?:a )?(?:table|json)|show (?:an )?example|in one sentence|go deeper)$/i.test(q);
    const style=q.toLowerCase();
    if(follow){
      const prev=history.filter(x=>typeof x==='string').slice(-4).reverse().find(x=>!(/^(?:now |and )?(?:give|in |explain more|tell me more|make it|as |more detail|why)/i.test(x)));
      if(!prev)return;
      q=correct(prev,qa);
    }
    // Remove conversational framing only at the edges. Keep negations,
    // qualifiers and subjects intact. Only use the disambiguated local lesson.
    q=q.replace(/^(?:hey |okay )?core[, ]+/i,'')
       .replace(/^(?:could|can|would) you (?:please )?(?:quickly )?(?:explain|tell me(?: about)?|break down) +/i,'explain ')
       .replace(/^(?:quick question|one more question|by the way|in simple terms)[,: ]+/i,'')
       .replace(/[, ]+(?:in plain english|for a beginner|in everyday language|in easy words|please|samjhao|kya hota hai|గురించి చెప్పు)$/iu,'').trim();
    if(/\b(?:boiling point|melting point|density|freezing point|molar mass) of /i.test(q))return;
    const lookup=atlas(q,qa.course);
    if(lookup)return lookup;
    q=q.replace(/^(?:what is |explain |describe |tell me about )?(?:the )?difference between /i,'compare ').replace(/\s+(?:as|in) (?:a )?(?:table|json|one sentence|simple words)$/i,'');
    if(/^(?:compare |.*\s(?:vs\.?|versus)\s)/i.test(q)){
      const both=q.replace(/^compare /i,'').split(/ (?:and|with|versus|vs\.?) /i);
      if(both.length!==2)return;
      const keys=both.map(t=>t.trim().toLowerCase());
      if(keys.includes('precision')&&keys.includes('recall')){
        return answer('Precision measures how many predicted positives were correct. Recall measures how many actual positives were found.\n\nIf a filter catches 8 of 10 spam messages and flags 2 legitimate messages, precision is 8/10 and recall is 8/10. If it flags another 5 legitimate messages, precision falls to 8/15 while recall stays at 8/10.','CORE-LM · comparison');
      }
      if(keys.some(k=>['precision','recall'].includes(k)))return;
      const [a,b]=both.map(t=>resolve(t,qa));
      if(!a||!b)return;
      if(a===b)return answer(a[2]+'\n\n'+a[3]);
      return answer(a[1][0]+'\n'+a[2]+'\n\n'+b[1][0]+'\n'+b[2],'CORE-LM · comparison');
    }
    q=q.replace(/^(?:what is (?:an? )?(?:advanced |practical |real.world )?(?:application|use case) of |i keep hearing about |can someone explain |(?:please )?help me understand )/i,'explain ');
    q=q.replace(/\s+(?:without (?:an )?examples?|no example)$/i,'');
    const limited=q.match(/\b(?:in |use |exactly |in exactly )?(1|2|3|one|two|three) (sentences?|bullet points?|bullets?|lines?)$/i);
    if(limited)q=q.slice(0,limited.index).trim();
    // Recover a whole lesson label from a spoken question, without
    // removing qualifiers from the middle or matching arbitrary substrings.
    const ask=q.replace(/^(?:please )?(?:tell me |explain )?(?:which|what|who) (?:is |was )?(?:the )?/i,'')
      .replace(/^(?:name of the )?(?:line|meridian|parallel) at (?=.+ degrees (?:latitude|longitude)$)/i,'')
      .replace(/^(planet|ocean|desert) (?:is|was) (?:the )?(largest|biggest|hottest|deepest|smallest)$/i,'$2 $1')
      .replace(/^(largest|biggest|hottest|smallest) planet (?:in (?:the |our )?solar system|of (?:the |our )?solar system)$/i,'$1 planet')
      .replace(/^(largest|deepest) ocean (?:in (?:the )?world|on earth)$/i,'$1 ocean')
      .replace(/^biggest planet$/i,'largest planet');
    let direct=resolve(q,qa);
    const locateExact=subject=>{
      const key=plain(subject);
      const exact=qa.course.topics.filter(t=>t[1].some(name=>plain(name)===key));
      return exact.length===1?exact[0]:null;
    };
    if(!direct && ask!==q && (!/^who /i.test(q)||/^first (?:person|human) /i.test(ask)))direct=locateExact(ask);
    if(!direct)direct=spokenRelation(q,locateExact);
    if(!direct){
      const formation=q.match(/^how (?:do|does|did) (?:the |a |an )?(.+?) (?:form|originate|develop)$/i);
      const subject=formation&&locateExact(formation[1]);
      if(subject&&/\b(?:forms?|formed|develops?|developed|grows?|grew|built)\b/i.test(subject[2]))direct=subject;
    }
    const topic=direct||related(q,qa);
    if(!topic)return;
    const [area,[title],body,example,ref]=topic;
    if(limited&&!follow){
      const count=Number(limited[1])||({one:1,two:2,three:3})[limited[1].toLowerCase()];
      const parts=(body+' '+example).split(/(?<=[.?!])\s+(?=[A-Z0-9“])/u);
      if(parts.length<count)return answer('I don’t have enough verified detail for that length. '+body,'Limited source');
      const bullet=/bullet/i.test(limited[2]);
      return answer(parts.slice(0,count).map(t=>(bullet?'• ':'')+t).join(bullet||/line/i.test(limited[2])?'\n':' '));
    }
    if(/\b(?:as|in) json\b/.test(style))return answer(JSON.stringify({topic:title,explanation:body,example},null,2),'Structured reply','json');
    if(/\b(?:as|in) (?:a )?table\b/.test(style))return answer('Topic\tExplanation\tExample\n'+[title,body,example].join('\t'),'Table','tsv');
    if(/\b(?:in short|one sentence|1 sentence|shorter|simpler|summarize it)\b/.test(style))return answer(body.match(/^.*?[.?!](?=\s|$)/)?.[0]||body);
    if(follow&&/example/i.test(style))return answer(example,'CORE-LM · example');
    if(/\b(?:no example|without an example|without examples)\b/i.test(style))return answer(body);
    const response=answer(body+'\n\n'+example+(ref?'\n\nSource · https://arxiv.org/abs/'+ref:''),direct?'CORE-LM · '+qa.course.domains[area]:'Related explanation · '+title);
    // Keep strongly supported questions local. A sentence must cover every
    // content cue, including at least three distinct cues. Partial matches
    // may still use public lookup when the user has enabled it.
    if(!direct){
      const keys=cues(q);
      response.localEvidence=keys.size>=3&&[body,example].some(part=>part.split(/[.!?\n]+/).some(sentence=>{
        const found=cues(sentence);
        return [...keys].every(key=>found.has(key));
      }));
    }
    return response;
  }
  return Object.freeze({correct,respond,predict,resolve,related,distance,atlas,chatClean,slangAsk,slangTerms,formalize,slangInfo:k=>chatWords.get(k)});
})();
