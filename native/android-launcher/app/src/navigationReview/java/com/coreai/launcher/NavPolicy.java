package com.coreai.launcher;

import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** Deterministic one-command grammar for the optional review target. */
final class NavPolicy {
    private static final Pattern VERB=Pattern.compile(
        "(?:go ahead and )?(?:click|press|tap) (?:on )?(?:the )?(.{1,96}?)(?: button| icon| tab)?(?:,? please)?");
    private static final Pattern SUFFIX=Pattern.compile(
        "(.{1,48}?) (?:button |बटन |బటన్ )?(?:(?:par|pe|पर|पे|పై|మీద) )?(?:click|tap|क्लिक|ట్యాప్|క్లిక్) (?:karo|करो|करें|చేయి|చేయండి)");
    static String target(String q){
        if(!CommandParser.safe(q))return null;
        Matcher m=VERB.matcher(q);
        if(!m.matches()){m=SUFFIX.matcher(q);if(!m.matches())return null;}
        String label=m.group(1).replaceFirst(
            "^(?:this |that )?(?:button|tab|icon|link|one) (?:labelled|labeled|called|named|marked|that (?:says|reads)|with (?:the )?(?:label|text)|for) ","");
        if(label.length()>2 && ((label.startsWith("\"") && label.endsWith("\"")) ||
                (label.startsWith("“") && label.endsWith("”")) ||
                (label.startsWith("'") && label.endsWith("'")) ||
                (label.startsWith("‘") && label.endsWith("’"))))
            label=label.substring(1,label.length()-1).trim();
        return label.matches("home|back|menu|more|details|overview|contents|show more|show less|expand|collapse|help|preview|previous page|next page|previous slide|next slide|zoom in|zoom out|play|pause|विवरण|मेन्यू|వివరాలు")?label:null;
    }
    static boolean app(String pkg){
        return pkg!=null&&!pkg.matches("(?i).*(?:^android$|com[.]android[.]|com[.]coreai[.]launcher|permissioncontroller|systemui|settings|launcher|wallet|bank|pay|password|authenticator|finance|security|installer|billing).*");
    }
    static boolean sensitive(String text){
        return text.matches("(?is).*(?:password|passcode|sign.?in|checkout|confirm|order|payment|card.number|transfer|purchase|allow|permission|delete|remove|install|subscribe|approve|submit|login|send|otp|one.time.code|account|unlock).*");
    }
}
