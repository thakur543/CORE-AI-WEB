// Compose Salesforce lessons, source files and checks locally. Nothing connects to an org.
(() => {
  'use strict';
  const trail='https://trailhead.salesforce.com/content/learn/';
  const help='https://help.salesforce.com/s/articleView?id=';
  const ref=(title,path)=>({title,url:path.startsWith('https:')?path:trail+path});
  const refs={
    begin:ref('Salesforce · Create a class','projects/quickstart-apex/quickstart-apex-1'),
    anon:ref('Salesforce · Run Apex','projects/quickstart-apex/quickstart-apex-3'),
    console:ref('Salesforce · Console access',help+'sf.code_dev_console_opening.htm&language=en_US&type=5'),
    author:ref('Salesforce · Author Apex',help+'000384997&language=en_US&type=1'),
    bulk:ref('Salesforce · Bulk triggers','modules/apex_triggers/apex_triggers_bulk'),
    events:ref('Salesforce · Trigger events','modules/apex_triggers/apex_triggers_intro'),
    test:ref('Salesforce · Test runs',help+'sf.code_dev_console_test_runs_creating.htm&language=en_US&type=5'),
    query:ref('Salesforce · SOQL','modules/soql-for-admins/get-started-with-soql-queries'),
    user:ref('Salesforce · Permissions','https://developer.salesforce.com/docs/platform/apex-dev/references/apex-dev/apex-classes-enforce-usermode.html')
  };
  const nav='1. Sign in to a Trailhead Playground, Developer Edition org or sandbox. Use a development copy for practice. Production orgs require a deployment for saved Apex changes.\n2. In Lightning, click the setup gear at the top right, then Developer Console. If your org shows Web Console instead, look for Enable Developer Console, switch it to Active if authorised and refresh. You can also look for Developer Console in Setup → Quick Find.\n3. A separate window opens. Allow pop-ups for your Salesforce org if the window is blocked. For missing edit options, ask your admin to check Author Apex and console access.';
  const run='Debug → Open Execute Anonymous Window';
  const testRun='Choose Test → New Run. Select the test class, select the test methods, click Add Selected, then Run. Open the Tests tab, expand the run and check the outcome. For a failure, open the assertion message and line number.';
  const file=(title,body,code,name,language='Apex')=>({title,body,code,name,language});
  const create=name=>'File → New → Apex Class → enter '+name+' → OK. Replace the entire generated class with the following code. Save with Ctrl+S on Windows or Command+S on Mac. Resolve any errors shown in Problems before continuing.';
  const execute=(code,expected)=>[file('Run it',run+'. Paste only the following lines, tick Open Log and click Execute.',code,'RunExample.apex'),
    file('Verify the output','In the log, enable Debug Only or find USER_DEBUG. '+expected+' If the log did not open, double-click the newest entry in Logs.')];
  const summary=(text,parts,links,context)=>({mode:'Salesforce · local guide',text,parts,sources:links,context});
  const names={account:'Account',contact:'Contact',lead:'Lead',opportunity:'Opportunity',case:'Case',task:'Task'};
  const columns={
    Account:'Id Name Phone Website Industry Rating Description BillingCity BillingCountry AnnualRevenue NumberOfEmployees Type',
    Contact:'Id FirstName LastName Name Email Phone AccountId Title Department Description',
    Lead:'Id FirstName LastName Name Email Phone Company Status Industry Rating Description',
    Opportunity:'Id Name StageName Amount CloseDate AccountId Probability Description',
    Case:'Id CaseNumber Subject Status Priority Origin AccountId ContactId Description',
    Task:'Id Subject Status Priority ActivityDate WhoId WhatId Description'
  };
  const opening=()=>file('Open the editor',nav);
  const lastStep=(name,test)=>file('Save and run a unit test',create(name+'Test')+'\n'+testRun,test,name+'Test.cls');
  function classGuide(q,ctx){
    const calc=ctx.calc;
    const name=ctx.name;
    const body=calc?'public static Integer add(Integer first, Integer second) {\n        return first + second;':'public static String greet(String person) {\n        String displayName = String.isBlank(person) ? \'friend\' : person.trim();\n        return \'Hello, \' + displayName + \'!\';';
    const code=`public with sharing class ${name} {
    ${body}
    }
}`;
    const args=calc?['add(7, 5)','add(-3, 3)']:["greet('Asha')",'greet(null)'];
    const want=calc?['12','0']:["'Hello, Asha!'","'Hello, friend!'"];
    const test=`@IsTest
private class ${name}Test {
    @IsTest static void checksResults() {
        System.assertEquals(${want[0]}, ${name}.${args[0]});
        System.assertEquals(${want[1]}, ${name}.${args[1]});
    }
}`;
    const intro=calc?'This example adds two integers and tests both positive and negative input.':'This example returns a greeting and handles a blank name. It makes no changes to Salesforce records.';
    const parts=[opening(),file('Create '+name,create(name),code,name+'.cls'),
      file('How the method works','The class name must match the file. A public static method can be called using the class name without constructing an object. '+(calc?'Integer is the return type. The two arguments are added and the result is returned.':'The method checks the supplied text, removes extra spaces, then returns a String.')),
      ...execute(`System.debug(${name}.${args[0]});`,'Look for '+want[0].replaceAll("'","")+'.'),lastStep(name,test)];
    if(ctx.onlyTest)return summary('Here is the unit test for '+name+'. Save the original class first.',[parts.at(-1),file('Expected result','Both assertions should pass. The second covers '+(calc?'a result of zero.':'a missing name.'))],[refs.test],ctx);
    return summary('Use Apex for server-side Salesforce logic. '+intro,parts,[refs.begin,refs.anon,refs.test,refs.author],ctx);
  }
  function queryGuide(q,ctx){
    const obj=ctx.obj;
    const requested=columns[obj].split(' ').filter(k=>new RegExp('\\b'+k+'\\b','i').test(q.replace(/first name/ig,'FirstName').replace(/last name/ig,'LastName')));
    const fields=[...new Set(['Id',...(requested.length?requested:[obj==='Case'?'Subject':obj==='Task'?'Subject':'Name'])])];
    const limit=Math.min(200,Math.max(1,Number(q.match(/\b(?:limit(?: to)?|first|last|top|latest|fetch|get|show|query|for)\s+(\d{1,5})\b/i)?.[1])||10));
    const list=fields.join(', ');
    const order='ORDER BY CreatedDate DESC, Id DESC LIMIT '+limit;
    const soql=`SELECT ${list} FROM ${obj} ${order}`;
    const custom=/\b(?:where|whose|filter|group by|average|sum|count|related|aggregate|starting with|greater|less than|more than|older than|closed|open cases|active|won|[a-z0-9_]+__c)\b/i.test(q);
    return summary((custom?'This is a read-only starting query. It leaves out your custom filter or aggregation. Provide the exact field API names, filter and desired result to adapt it. ':'')+'Retrieve up to '+limit+' recent '+obj+' records. The fields included here are '+list+'.',[
      opening(),file('Try the query','In the lower panel choose Query Editor. Clear Use Tooling API, paste this SOQL without square brackets and click Execute.',soql,'Query.soql','SOQL'),
      file('Call it from Apex','For an Apex example, open '+run+'. Paste this block and run it with Open Log selected. WITH USER_MODE checks the running user’s access.',`List<${obj}> rows = [
    SELECT ${list} FROM ${obj}
    WITH USER_MODE
    ${order}
];
System.debug('Rows found = ' + rows.size());`,'Read'+obj+'.apex'),
      file('Verify','Find Rows found in the log. A count of zero is valid if you have no matching records. If a field is unavailable, check the object and field API names and read permissions. Never disable access checks to work around an error.')
    ],[refs.query,refs.user],ctx);
  }
  function triggerGuide(q,ctx){
    const obj=ctx.obj;
    const validation=/\b(?:prevent|reject|invalid|block|negative|validate|validation)\b/i.test(q);
    const numeric=obj==='Opportunity'?'Amount':obj==='Account'?'AnnualRevenue':null;
    const defaults={Account:['Description','New account'],Contact:['Description','New contact'],Opportunity:['Description','New opportunity'],Lead:['Description','New lead'],Case:['Description','New case'],Task:['Description','New task']};
    let [field,value]=defaults[obj];
    const assignment=q.match(/\b(?:set|populate|default|update|fill)(?: the)?(?: \w+)? (description|industry|rating|title|department|subject|priority|phone|website)(?: field)?\s*(?:to|as|=|with)\s*(?:["“']([^"”'\n]{1,60})["”']|([a-z0-9-]{1,32}))/i);
    const col=assignment&&columns[obj].split(' ').find(k=>k.toLowerCase()===assignment[1].toLowerCase());
    if(col){field=col;value=assignment[2]||assignment[3];}
    const check=validation&&numeric&&/\bnegative\b|less than (?:zero|0)|below (?:zero|0)/i.test(q);
    const events=ctx.events;
    if(ctx.unsupported||validation&&!check||assignment&&!col||/\b(?:after|delete|undelete|send|email|duplicate|related|parent|child|create (?:a )?(?:contact|task|opportunity)|roll[ -]?up|[a-z_]+__c)\b/i.test(q)||
        !check&&!col&&/\b(?:set|populate|default|change|prevent|assign|copy|based on)\b/i.test(q))
      return summary('I need the exact trigger rule to avoid writing the wrong automation. What object, event, condition and action do you need? For example, “Before inserting an Account, set Rating to Hot if blank.”',
      [opening(),file('Create the trigger','File → New → Apex Trigger. Choose a name and the target object. Review any active triggers on that object before saving. Use a before trigger to edit incoming fields and an after trigger for work that needs saved record IDs.')],[refs.events,refs.bulk],null);
    const name=obj+(check?'AmountGuard':'Defaults');
    const rule=check?`if (row.${numeric} != null && row.${numeric} < 0) {
            row.${numeric}.addError('Enter a non-negative amount.');
        }`:`if (String.isBlank(row.${field})) {
            row.${field} = '${value.replaceAll('\\','\\\\').replaceAll("'","\\'")}';
        }`;
    const source=`trigger ${name} on ${obj} (${events}) {
    for (${obj} row : Trigger.new) {
        ${rule}
    }
}`;
    const action=check?'Reject negative values for '+numeric+'.':'Fill a blank '+field+' with “'+value+'”. Existing values are preserved.';
    const parts=[opening(),file('Create the trigger','Choose File → New → Apex Trigger. Enter '+name+', choose '+obj+' as the object and click Submit. Replace the default code and save. If an existing trigger handles this event, integrate the rule there after review.',source,name+'.trigger'),
      file('Why this works','Trigger.new contains all incoming records. The loop checks each one, including records in a bulk import. A before trigger can edit an incoming field directly. This version performs no query or DML inside the loop.'),
      file('Test in a sandbox','Exercise the rule on one record, records with and without a value, and a batch of 200 records. '+(check?'Check that negative input fails and zero succeeds.':'Confirm the field accepts the chosen value for this record type. Check that nonblank input survives unchanged.'))];
    if(obj==='Account'&&events.includes('insert')&&!check&&field==='Description'){
      const valueLiteral=value.replaceAll('\\','\\\\').replaceAll("'","\\'");
      parts.push(lastStep(name,`@IsTest
private class ${name}Test {
    @IsTest static void fillsOnlyBlanks() {
        List<Account> rows = new List<Account>();
        for (Integer i = 0; i < 200; i++) {
            rows.add(new Account(Name = 'Sample ' + i,
                Description = i == 0 ? 'Keep' : null));
        }
        insert rows;
        Map<Id, Account> saved = new Map<Id, Account>(
            [SELECT Id, Description FROM Account WHERE Id IN :rows]);
        System.assertEquals(200, saved.size());
        System.assertEquals('Keep', saved.get(rows[0].Id).Description);
        System.assertEquals('${valueLiteral}', saved.get(rows[1].Id).Description);
    }
}`));
    }
    return summary(obj+' trigger for '+events+'. '+action,parts,[refs.events,refs.bulk,refs.test],ctx);
  }
  function relatedContacts(){
    const code=`trigger AccountWelcomeContact on Account (after insert) {
    List<Contact> contacts = new List<Contact>();
    for (Account acc : Trigger.new) {
        contacts.add(new Contact(
            AccountId = acc.Id,
            LastName = 'Welcome'
        ));
    }
    if (!contacts.isEmpty()) {
        insert as user contacts;
    }
}`;
    return summary('This after-insert example creates one Contact for each new business Account. “Welcome” is placeholder data. Use a sandbox with synthetic records and review existing automation before enabling it.',[
      opening(),file('Create the Account trigger','File → New → Apex Trigger. Enter AccountWelcomeContact, choose Account and submit. Save this code.',code,'AccountWelcomeContact.trigger'),
      file('How it works','After insert, each new Account has an ID. The loop collects contacts, then one user-mode insert writes them. If the user cannot create a Contact or a validation rule fails, the entire transaction can roll back. Add any required custom fields and handle Person Accounts separately.'),
      file('Check the result','Test with one and then 200 business Accounts in an isolated test. Confirm each Account has exactly one related Contact. Update an existing Account and verify that it does not get a second Contact.')
    ],[refs.events,refs.bulk,refs.user],null);
  }
  function reply(raw,last){
    const q=raw.normalize('NFKC').replace(/\s+/g,' ').trim();
    if(/^(?:how (?:can|do) i |can (?:you|u) )?(?:write|build|make|generate|create|show|give)(?: me)? (?:an? )?(?:python|java|js|javascript|html|css|c\+\+) /i.test(q))return null;
    const follow=last?.domain==='sf'&&q.length<145&&/^(?:(?:now|please|ok|and|also|then|can (?:u|you)|show me|tell me|give me|write|create|add|the|a|how do i|how to|where do i|where to|how can i|where can i|where is|what about|for it|its|that|it|to|in|with|again|me|this|exact|detailed|do|run it|see|i need)[ ,]*)*(?:test|testing|unit test|navigate|navigation|steps?|run|execute|save|paste|open|debug|output|logs?|code|class|trigger|deploy|developer console)\b/i.test(q)&&!/\b(?:python|java|javascript|typescript|sql|c\+\+|html|css|website|video|photo)\b/i.test(q);
    if(!follow&&!/\b(?:sales\s?force|sfdc|apex|soql|developer console|trailhead)\b/i.test(q))return null;
    if(/^(?:what (?:is|are)|why|where|tell me about|explain|define|describe)\b/i.test(q)&&/\b(?:apex|salesforce)\b/i.test(q)&&!/\b(?:console|trigger|where (?:do|can)|navigation|steps?|editor|programming|developer|write|code|class|example|soql|running|query)\b/i.test(q)&&!/\bsalesforce(?: crm)?[.!?]*$/i.test(q))return null;
    if(/\b(?:apex legends|oracle apex|apex predator|apex of|geometric|triangle|apex court|sosl|flow builder|lwc|lightning web component|visualforce)\b/i.test(q)||/\b(?:news|price|latest release|jobs|certification|ceo|stock|earnings)\b/i.test(q))return null;
    if(!follow&&/\b(?:unit tests?|bulkification|bulkified|sandbox|playground|dml|trigger\.new|test methods?|author apex)\b/i.test(q)&&!/\b(?:write|create|develop|build|steps|code|example|program|navigation|implement)\b/i.test(q))return null;
    if(!follow&&!/\b(?:code|coding|program|develop|development|console|navigation|navigate|steps?|run|execute|classes?|class|anonymous|trigger|soql|test|debug|apex|write|learn)\b/i.test(q)){
      if(!/^(?:what(?:'s|s| is)|explain|describe|define|tell me about) (?:the )?sales\s?force(?: crm)?(?: platform)?[.?!]*$/i.test(q))return null;
      return summary('Salesforce is a customer relationship management platform. It brings customer details, deals, support requests and automation into one system.',[
        file('How the data fits together','An Account can represent a customer company. A Contact is a person at that company. An Opportunity tracks a prospective sale and a Case tracks a support request.'),
        file('Where to start','For a business process, try Flow Builder. Use Apex for custom server logic and Lightning Web Components for a custom interface. Ask “How do I write my first Salesforce Apex class?” for a complete example.')
      ],[refs.begin],{domain:'sf',kind:'class',name:'GreetingService'});
    }
    if(/\b(?:batch|queueable|future method|schedulable|rest api|integration|callout|handler|wrapper|invocable|vf page|aura|governor limits?|data loader|map in apex|list in apex|loops? in apex|exception handling)\b/i.test(q))return null;
    const kind=/\btriggers?\b/i.test(q)?'trigger':/\b(?:soql|query|fetch|get (?:accounts|contacts|leads)|select)\b/i.test(q)?'query':/\b(?:anonymous|without (?:saving|creating) a class)\b/i.test(q)?'anon':follow?last.kind:'class';
    const obj=names[q.toLowerCase().match(/\b(account|contact|lead|opportunity|case|task)s?\b/)?.[1]]||'Account';
    const calc=/\b(?:sum|adds?|adding|addition|plus)\b/i.test(q)&&!/^add (?:a |an )?test/i.test(q);
    const name=q.match(/\b(?:class (?:called|named)|class name(?: is)?)\s*[:=]?\s*([A-Za-z][A-Za-z0-9_]{0,30})\b/i)?.[1];
    const events=/\binsert\b/i.test(q)&&/\bupdate\b/i.test(q)?'before insert, before update':/\bupdate\b/i.test(q)?'before update':'before insert';
    const ctx=follow&&kind===last.kind?{...last}:{domain:'sf',kind,calc,name:name&&!/^(?:class|trigger|test|public|system|private|object|integer|string|boolean|list|user|account|contact|void|select|new|with|sharing|if|return)$/i.test(name)?name:calc?'NumberService':'GreetingService',obj,events};
    ctx.onlyTest=kind==='class'&&/\btest(?:ing|s)?\b/i.test(q)&&Boolean(follow);
    if(follow&&!/\b(?:salesforce|apex|developer console|soql)\b/i.test(q)&&/\b(?:where|how|navigation|steps|run|paste|execute|output|log|save)\b/i.test(q)&&!/\b(?:test|class|trigger|query|example)\b/i.test(q)){
      const destination=kind==='class'?'File → New → Apex Class → '+ctx.name+' → OK. Save the class first.':kind==='trigger'?'File → New → Apex Trigger. A trigger runs automatically on its record event. Use a test class to exercise it.':kind==='query'?'Use the Query Editor tab for SOQL. Click Execute to see rows.':'Use the anonymous window for the script.';
      return summary('Here is the click-by-click path in Salesforce Lightning.',[opening(),file('Choose the right window',destination),...(kind==='class'?execute('System.debug('+ctx.name+(ctx.calc?'.add(7, 5)':".greet('Asha')")+');','Expect '+(ctx.calc?'12':'Hello, Asha!')+'.'):[file('Run Apex',run+' → paste only your anonymous block → Open Log → Execute. Open Logs to inspect the result.')])],[refs.begin,refs.anon],ctx);
    }
    if(kind==='class'&&!calc&&!follow&&/\b(?:calculate|multiply|subtract|divide|discount|interest|currency|opportunit(?:y|ies)|contacts?|accounts?|leads?|create records?|reverse|palindrome|factorial|fibonacci|external|integration|web service|email|batch|convert|rest|calculator|validate|validation)\b/i.test(q))return null;
    if(kind==='anon')return summary('Run Apex once without creating a class. This example only writes a log entry.',[opening(),...execute("Integer total = 7 + 5;\nSystem.debug('Total = ' + total);",'You should see Total = 12.')],[refs.anon],ctx);
    if(kind==='query')return queryGuide(q,ctx);
    if(kind==='trigger'&&/\baccounts?\b/i.test(q)&&/\b(?:create|add|insert)\b.{0,34}\bcontacts?\b/i.test(q)&&!/\b(?:before|update|delete|email|phone|copy|duplicate)\b/i.test(q))return relatedContacts();
    if(kind==='trigger')return triggerGuide(q,ctx);
    return classGuide(q,ctx);
  }
  window.CoreApex=Object.freeze({reply});
})();
