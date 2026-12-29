package com.coreai.launcher;

import android.content.Context;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.text.Normalizer;
import java.util.*;
import java.util.regex.*;
import org.json.*;

/** Read-only local inference using the same int8 tensors as CoreDecoder.dialogue. */
final class LiveDialogue {
    private final Map<String,Integer> index=new HashMap<>();
    private final String[] labels=new String[26];
    private final byte[] prompt,head;
    private final double ps,hs;
    private static final Pattern WORD=Pattern.compile("[a-z0-9]+");
    private static final List<String> ACK=Arrays.asList("yes yeah ok okay sure yep yup please definitely absolutely bet sounds go do".split(" "));
    private String previous="",term="",goal="";
    void clear(){previous=term=goal="";}

    LiveDialogue(Context context) throws Exception {
        try(InputStream in=context.getAssets().open("dialogue.json")){
            ByteArrayOutputStream out=new ByteArrayOutputStream();
            byte[] buf=new byte[8192];
            for(int n;(n=in.read(buf))!=-1;)out.write(buf,0,n);
            JSONObject pack=new JSONObject(out.toString(StandardCharsets.UTF_8.name()));
            JSONArray words=pack.getJSONArray("words"),names=pack.getJSONArray("labels");
            for(int i=0;i<words.length();i++)index.put(words.getString(i),64*i);
            for(int i=0;i<labels.length;i++)labels[i]=names.getString(i);
            JSONArray a=pack.getJSONArray("prompt"),b=pack.getJSONArray("dialogue");
            ps=a.getDouble(0); hs=b.getDouble(0);
            prompt=Base64.getDecoder().decode(a.getString(1));head=Base64.getDecoder().decode(b.getString(1));
            if(prompt.length!=index.size()*64||head.length!=8257*26)throw new IOException("Dialogue dimensions");
        }
    }
    private static List<String> words(String s){
        Matcher m=WORD.matcher(Normalizer.normalize(s,Normalizer.Form.NFKC).toLowerCase(Locale.ROOT).replace("’","").replace("'",""));
        List<String> out=new ArrayList<>();
        while(m.find())out.add(m.group());
        return out;
    }
    private static void add(Map<Integer,Double> f,String s,double v){
        int h=0x811c9dc5;
        for(int j=0;j<s.length();j++)h=(h^s.charAt(j))*16777619;
        f.put(h&8191,v);
    }
    private void accumulate(double[] scores,int k,double v){
        for(int i=0;i<26;i++)scores[i]+=head[26*k+i]*hs*v;
    }
    String classify(String text,String last){
        List<String> a=words(text),b=words(last);
        if(a.isEmpty())return "other";
        a=a.subList(0,Math.min(48,a.size()));b=b.subList(Math.max(0,b.size()-12),b.size());
        Map<Integer,Double> f=new LinkedHashMap<>();
        for(int i=0;i<a.size();i++){
            String w=a.get(i),s="^"+w+"$";
            add(f,"="+w,2);
            if(i>0)add(f,":"+a.get(i-1)+" "+w,1.25);
            for(int j=0;j<s.length()-2;j++)add(f,"~"+s.substring(j,j+3),.7);
        }
        String line=String.join(" ",a);
        add(f,"first:"+a.get(0),.7);add(f,"last:"+a.get(a.size()-1),.7);
        add(f,"n:"+Math.min(a.size(),9),.65);
        if(a.size()<8)add(f,"line:"+line,.65);
        if(a.size()<=8)for(String w:new LinkedHashSet<>(b)){
            add(f,"p:"+w,.27);
            if(a.size()<=5&&ACK.contains(a.get(0)))add(f,"ack:"+w,2.5);
            if(a.size()<4)add(f,"with:"+line+"/"+w,.91);
        }
        double mass=0;for(double x:f.values())mass+=x*x;
        double[] scores=new double[26],hidden=new double[64];
        for(Map.Entry<Integer,Double> e:f.entrySet())accumulate(scores,e.getKey(),e.getValue()/Math.max(1,Math.sqrt(mass)));
        int count=0;
        for(String w:new LinkedHashSet<>(a)){
            Integer pos=index.get(w);if(pos==null)continue;
            count++;for(int i=0;i<64;i++)hidden[i]+=prompt[pos+i]*ps;
        }
        if(count>0)for(int i=0;i<64;i++)accumulate(scores,8192+i,.14*Math.tanh(hidden[i]/Math.sqrt(count)));
        accumulate(scores,8256,.32);
        int best=0;for(int i=1;i<26;i++)if(scores[i]>scores[best])best=i;
        double z=0;for(double x:scores)z+=Math.exp(x-scores[best]);
        return 1/z>=.68?labels[best]:"other";
    }
    private static final String[] KEYS={"fr","ngl","idk","sus","tbh","rn","brb","frfr"};
    private static final String[] MEANINGS={"for real","not gonna lie","I don’t know","suspicious","to be honest","right now","be right back","for real, for real"};
    private static final String[] EXAMPLES={"You did it already? Fr?","Ngl, that was hard.","Idk yet, let me check.","That link looks sus.","Tbh, I liked the first one.","I’m busy rn.","Brb, I need some water.","I need a break frfr."};
    String reply(String q){
        q=q.replaceAll("\\bf r\\b","fr").replaceAll("\\bn g l\\b","ngl").replaceAll("\\bi d k\\b","idk").replaceAll("\\bs u s\\b","sus");
        String last=previous;
        if(!term.isEmpty()&&q.matches("use (?:it|that) in a sentence|give me an example|example"))
            return EXAMPLES[Arrays.asList(KEYS).indexOf(term)];
        if(q.matches("(?:what|tell|me|the|of|does|is|do|about|stands?|for|and|or|meaning|means?|are|in|chat|slang|texting|define|explain|frfr|fr|ngl|idk|sus|tbh|rn|brb|[ ,?])+") ){
            List<String> defs=new ArrayList<>();
            for(String w:words(q)){
                int i=Arrays.asList(KEYS).indexOf(w);if(i<0)continue;
                term=w;defs.add(w.toUpperCase(Locale.ROOT)+" means "+MEANINGS[i]+".");
            }
            if(!defs.isEmpty()){previous=q;goal="";return String.join(" ",defs);}
        }
        Matcher m=Pattern.compile("(?:studying|learning|revising) ([a-z]{3,28})\\b|\\b([a-z]{3,28}) (?:exam|test|quiz)\\b").matcher(q);
        if(q.matches("(?:i |i'm |im |my ).+")&&m.find()&&!q.matches(".*(?:stress|worried|nervous|anxious|failed|passed).*")){
            goal=m.group(1)==null?m.group(2):m.group(1);previous=q;term="";
            return "You’re working on "+goal+". Would you like a short study plan?";
        }
        if(!goal.isEmpty()&&q.matches("(?:yes|sure|ok|go ahead|make (?:me )?a plan)(?: please)?"))
            return "For "+goal+", take 5 minutes to recall key ideas, 15 for practice and 5 to check mistakes.";
        if(q.matches("(?:what|how|where|which|when|who|why|explain|calculate|describe|define|is|can|give|tell) .+")&&
           !q.matches("(?:how (?:are|r) (?:u|you)|what.?s up|can we (?:talk|chat)).*|.*(?:joke|laugh|motivate me).*"))return null;
        if(q.matches("(?:another|another one|one more)")&&last.contains("joke"))return "What kind of music do balloons hate? Pop.";
        if(!q.matches("(?:h[ieo]|yo|sup|w[hb]|ngl|idk|tbh|fr|sus|ty|th|bye|good|i |i'm|im |my |can we|tell|give|please|that |this |feeling|how|motivate|bro|ok|yeah|nah|sure|lol|no cap|same|gotta).*"))return null;
        String label=classify(q,last);previous=q;
        switch(label){
            case "hello":return "Hey! How’s your day going?";
            case "checkin":return "I’m ready to chat. How’s your day going?";
            case "casual":return "I’m listening. What’s on your mind?";
            case "thanks":return "You’re welcome! Glad that helped.";
            case "bye":return "Take care! See you next time.";
            case "happy":return "Glad to hear it! What’s been going well?";
            case "low":return "I’m sorry it’s been rough. Do you want to talk about it?";
            case "stress":return "That sounds like a lot of pressure. What’s the hardest part right now?";
            case "frustrated":return "That sounds frustrating. What happened?";
            case "bored":return "Try this riddle. I have keys, space and Enter, but no locks. What am I?";
            case "joke":return "Why did the calendar take a break? Its days were numbered.";
            case "motivate":return "Pick one small step you can finish in five minutes. What will you try?";
            case "uncertain":return "What are you trying to do? We can take it one step at a time.";
            case "skeptic":return "What seems suspicious? Leave out private details.";
            case "react":return "Which part should we double-check?";
            case "agree":return "Okay. What would you like to do next?";
            default:previous=last;return null;
        }
    }
}
