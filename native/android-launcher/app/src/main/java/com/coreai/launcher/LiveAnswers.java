package com.coreai.launcher;

import android.content.Context;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.text.DateFormat;
import java.util.*;
import java.util.regex.*;
import org.json.JSONObject;

/** No network. Only user commands reach the parser. OCR is never executable input. */
final class LiveAnswers {
    private JSONObject bank;
    private LiveDialogue dialogue;
    private String topic="";
    private boolean capital;
    private String lines="",change="",previous="";
    private boolean observed;
    private ScreenValues pair;
    void forgetPair(){pair=null;}
    private static final Pattern PRIVATE=Pattern.compile("(?i)password|passcode|one.time|\\botp\\b|verification code|credit card|bank account|api key|secret|recovery phrase|\\bpin\\b|cvv|authorization|private key");
    private static final Pattern MATH=Pattern.compile("(?:(?:calculate|what is|what's) )?(-?\\d{1,8}) (plus|minus|times|multiplied by|divided by|percent of|[+*/-]) (-?\\d{1,8})");
    static String redact(String text){
        if(PRIVATE.matcher(text).find())return "Private screen. Reading paused.";
        StringBuilder out=new StringBuilder();
        for(String line:text.split("\\R")){
            line=line.trim().replaceAll("\\S+@\\S+|(?:\\d[ -]?){4,}|https?://\\S+","[hidden]");
            if(line.length()<2)continue;
            if(out.length()>0)out.append("\n");
            out.append(line);
            if(out.length()>=1200)break;
        }
        return out.substring(0,Math.min(1200,out.length()));
    }
    void update(String text){
        String fresh=redact(text);
        if(pair!=null && !pair.usable(fresh))forgetPair();
        if(!fresh.equals(lines)){
            previous=fresh.isEmpty()||fresh.startsWith("Private screen.")||lines.startsWith("Private screen.")?"":lines;
        }
        if(!observed)change="I need another clear view to compare.";
        else if(!fresh.equals(lines)){
            List<String> before=Arrays.asList(lines.split("\n"));
            List<String> added=new ArrayList<>(Arrays.asList(fresh.split("\n")));added.removeAll(before);
            change=added.isEmpty()?"Text disappeared or moved.":"New text. "+String.join(", ",added);
        }
        observed=true;lines=fresh;
    }
    void clear(){forgetPair();lines=previous=change=topic="";observed=capital=false;if(dialogue!=null)dialogue.clear();}
    String read(String words,boolean watching,boolean updating){
        boolean locate=words.startsWith("where is ")||words.startsWith("find ")||words.startsWith("highlight ");
        boolean changes=words.matches("what (?:has )?changed(?: on (?:my |the )?screen)?|show changes");
        boolean view=words.matches("(?:what (?:can|do) you see|what(?:'s| is) (?:on |showing on )?(?:my |the )?screen|read (?:my |the )?screen|describe (?:my |the )?screen|what am i looking at|screen par kya hai|स्क्रीन पढ़ो|స్క్రీన్ చదువు)");
        ScreenValues values=ScreenValues.parse(words,watching);
        if(values==null && watching)values=ScreenValues.follow(words,pair);
        forgetPair();
        if(values==null&&!view&&!changes&&!(locate&&watching))return null;
        if(!watching)return "Choose Follow screen and approve a window or the entire screen first.";
        if(updating||!observed)return "The view is changing. Ask again when it settles.";
        if(lines.isEmpty())return "I can’t read clear English text on this screen.";
        if(lines.startsWith("Private screen."))return lines;
        if(values!=null){
            if(values.usable(lines))pair=values;
            return values.answer(lines,previous);
        }
        if(changes)return change;
        if(locate){
            String label=words.replaceFirst("^(?:where is |find |highlight )(?:the )?","").replaceFirst(" button$","");
            String[] parts=lines.split("\n");
            int match=-1;
            for(int i=0;i<parts.length;i++)if(parts[i].equalsIgnoreCase(label)){
                if(match!=-1)return "Several labels match. Check the screen before tapping.";
                match=i;
            }
            return match<0?"I couldn’t verify that exact label.":"I found "+label+" on text line "+(match+1)+" of "+parts.length+".";
        }
        return lines;
    }
    private static final List<String> SMALL=Arrays.asList("zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split(" "));
    private static final List<String> TENS=Arrays.asList("twenty thirty forty fifty sixty seventy eighty ninety".split(" "));
    private static String number(String input){
        int n=SMALL.indexOf(input);
        if(n>=0)return String.valueOf(n);
        String[] names=input.split("[- ]");
        if(names.length==0||names.length>2)return input;
        int decade=TENS.indexOf(names[0]),units=names.length==1?0:SMALL.indexOf(names[1]);
        return decade<0||units<0||units>9?input:String.valueOf((decade+2)*10+units);
    }
    private static String cityTime(String place){
        String id=null;
        if(Arrays.asList("india","delhi","bengaluru","hyderabad","mumbai").contains(place))id="Asia/Kolkata";
        else if(place.equals("utc"))id="UTC";
        else for(String name:TimeZone.getAvailableIDs()){
            if(name.substring(name.lastIndexOf('/')+1).replace('_',' ').equalsIgnoreCase(place)){id=name;break;}
        }
        if(id==null)return "I couldn’t verify that time zone. Try a major city.";
        DateFormat fmt=DateFormat.getTimeInstance(DateFormat.SHORT);
        fmt.setTimeZone(TimeZone.getTimeZone(id));return place+" · "+fmt.format(new Date());
    }
    static String basic(String q){
        if(q.matches("(?:what(?:'s| is) (?:the )?(?:current )?time|what time is it|time|time now|time kya hai|समय क्या है|టైమ్ ఎంత|ఇప్పుడు సమయం ఎంత)(?: now)?"))
            return DateFormat.getTimeInstance(DateFormat.SHORT).format(new Date());
        if(q.matches("(?:what(?:'s| is) )?(?:today.s date|the date|date today|what day is it)(?: today)?"))
            return DateFormat.getDateInstance(DateFormat.FULL).format(new Date());
        Matcher clock=Pattern.compile("(?:(?:what(?:'s| is)? |tell me )(?:the )?)?time(?: is it)? in ([a-z ]{2,45})").matcher(q);
        if(clock.matches())return cityTime(clock.group(1));
        Matcher pair=Pattern.compile("(?:(?:what is|what's|calculate) )?([a-z0-9-]+(?: [a-z]+)?) (plus|minus|times|multiplied by|divided by|percent of) ([a-z0-9-]+(?: [a-z]+)?)").matcher(q);
        if(pair.matches())q=number(pair.group(1))+" "+pair.group(2)+" "+number(pair.group(3));
        Matcher m=MATH.matcher(q);
        if(m.matches()){
            long a=Long.parseLong(m.group(1)),b=Long.parseLong(m.group(3));
            switch(m.group(2)){
                case "+":case "plus":return Long.toString(a+b);
                case "-":case "minus":return Long.toString(a-b);
                case "percent of":return java.math.BigDecimal.valueOf(a*b,2).stripTrailingZeros().toPlainString();
                case "*":case "times":case "multiplied by":return Long.toString(a*b);
                default:return b==0?"Cannot divide by zero.":a%b==0?Long.toString(a/b):Double.toString((double)a/b);
            }
        }
        if(q.matches("what can you do|help"))return "Ask about screen text, the time, a calculation or a topic. Say Open and the app name to request a launch.";
        return null;
    }
    String lookup(Context ctx,String q){
        if(bank==null)try(InputStream input=ctx.getAssets().open("answers.json")){
            ByteArrayOutputStream buffer=new ByteArrayOutputStream();
            byte[] b=new byte[8192];for(int n;(n=input.read(b))!=-1;)buffer.write(b,0,n);
            bank=new JSONObject(buffer.toString(StandardCharsets.UTF_8.name()));
        }catch(Exception e){return null;}
        String name=q.toLowerCase(Locale.ROOT).trim().replaceFirst("[?.!]+$","").replaceAll("\\s+"," ");
        if(name.length()>180||PRIVATE.matcher(name).find()||name.matches(".*(?:[@/={}\\\\]|\\d{4}|\\b(?:tap|click|press|open|launch|scroll|delete|type|buy|send|run|install|window|screen|email|address|token|emergency|suicide|kill|harm|die)\\b).*"))return null;
        if(name.matches("new topic|forget that|reset context")){
            topic="";capital=false;if(dialogue!=null)dialogue.clear();
            return "What would you like to discuss next?";
        }
        if(!topic.isEmpty()&&name.matches("give me an example|example|explain that|tell me more|make it shorter|in one sentence")){
            if(name.matches("make it shorter|in one sentence"))return bank.optString(topic).split("(?<=[.!?])\\s+",2)[0];
            return bank.optString(topic.replace("topic","example"),bank.optString(topic));
        }
        if(capital&&name.matches("(?:and|what about|how about) [a-z ]+"))
            name="capital of "+name.replaceFirst("^(?:and|what about|how about) ","");
        String subject=name.replaceFirst("^(?:ngl |hey |idk what )","").replaceFirst(" (?:means|fr|please|pls)$","")
            .replaceFirst("^(?:what (?:is|are)|wht is|wat is|who (?:is|was)|tell me about|explain|explane|describe|define|which is) (?:the |an? )?","")
            .replaceFirst("^captial of ","capital of ");
        if(subject.startsWith("capital of ")){
            String city=bank.optString("capital:"+subject.substring(11),null);
            if(city!=null){capital=true;topic="";if(dialogue!=null)dialogue.clear();return city+".";}
        }
        String entry=bank.optString("subject:"+name,bank.optString("subject:"+subject,null));
        if(entry!=null&&entry.startsWith("topic")){
            capital=false;topic=entry;if(dialogue!=null)dialogue.clear();return bank.optString(entry,null);
        }
        Set<String> words=new TreeSet<>(Arrays.asList(name.replaceAll("[^a-z0-9'+# ]"," ").trim().split("\\s+")));
        String exact=bank.optString(String.join(" ",words),null);
        if(dialogue==null)try{dialogue=new LiveDialogue(ctx);}catch(Exception unavailable){return exact;}
        String chat=dialogue.reply(name);
        if(chat!=null||exact!=null){capital=false;topic="";}
        if(chat!=null)return chat;
        if(exact!=null)dialogue.clear();
        return exact;
    }
}
