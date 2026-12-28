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
    private String lines="",change="";
    private boolean observed;
    private static final Pattern PRIVATE=Pattern.compile("(?i)password|passcode|one.time|\\botp\\b|verification code|credit card|bank account|api key|secret|recovery phrase|\\bpin\\b|cvv|authorization|private key");
    private static final Pattern MATH=Pattern.compile("(?:(?:calculate|what is|what's) )?(-?\\d{1,8}) (plus|minus|times|multiplied by|divided by|[+*/-]) (-?\\d{1,8})");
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
        if(!observed)change="I need another clear view to compare.";
        else if(!fresh.equals(lines)){
            List<String> before=Arrays.asList(lines.split("\n"));
            List<String> added=new ArrayList<>(Arrays.asList(fresh.split("\n")));added.removeAll(before);
            change=added.isEmpty()?"Text disappeared or moved.":"New text. "+String.join(", ",added);
        }
        observed=true;lines=fresh;
    }
    void clear(){lines=change="";observed=false;}
    String read(String words,boolean watching,boolean updating){
        boolean locate=words.startsWith("where is ")||words.startsWith("find ")||words.startsWith("highlight ");
        boolean changes=words.matches("what (?:has )?changed(?: on (?:my |the )?screen)?|show changes");
        boolean view=words.matches("(?:what (?:can|do) you see|what(?:'s| is) (?:on |showing on )?(?:my |the )?screen|read (?:my |the )?screen|describe (?:my |the )?screen|what am i looking at|screen par kya hai|स्क्रीन पढ़ो|స్క్రీన్ చదువు)");
        if(!view&&!changes&&!(locate&&watching))return null;
        if(!watching)return "Choose Follow screen and approve a window or the entire screen first.";
        if(updating||!observed)return "The view is changing. Ask again when it settles.";
        if(lines.isEmpty())return "I can’t read clear English text on this screen.";
        if(lines.startsWith("Private screen."))return lines;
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
    static String basic(String q){
        if(q.matches("(?:what(?:'s| is) (?:the )?(?:current )?time|what time is it|time|time now|समय क्या है|టైమ్ ఎంత)(?: now)?"))
            return DateFormat.getTimeInstance(DateFormat.SHORT).format(new Date());
        if(q.matches("(?:what(?:'s| is) )?(?:today.s date|the date|date today|what day is it)(?: today)?"))
            return DateFormat.getDateInstance(DateFormat.FULL).format(new Date());
        Matcher m=MATH.matcher(q);
        if(m.matches()){
            long a=Long.parseLong(m.group(1)),b=Long.parseLong(m.group(3));
            switch(m.group(2)){
                case "+":case "plus":return Long.toString(a+b);
                case "-":case "minus":return Long.toString(a-b);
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
        Set<String> words=new TreeSet<>(Arrays.asList(q.replaceAll("[^a-z0-9'+# ]"," ").trim().split("\\s+")));
        return bank.optString(String.join(" ",words),null);
    }
}
