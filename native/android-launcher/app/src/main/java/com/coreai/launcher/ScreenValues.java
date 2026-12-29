package com.coreai.launcher;

import java.math.BigDecimal;
import java.util.Locale;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** Read only masked OCR rows. No access to the screen, speech recognizer or actions. */
final class ScreenValues {
    private static final Pattern PAIR = Pattern.compile(
        "(?:what(?:'s| is) (?:the )?)?(sum of|total of|difference between|compare|add|which is (?:higher|lower|larger|smaller),?) (.{1,50}?) (?:and|with|to|or) (.{1,50})");
    private static final Pattern VALUE = Pattern.compile(
        "(?:what(?:'s| is) (?:the )?value (?:for|of)|read (?:the )?value (?:for|of)) (.{1,50})");
    private static final Pattern CHANGE = Pattern.compile(
        "(?:how (?:much )?(?:has |did )?(.{1,50}?) change|what changed (?:in|for) (.{1,50}))");
    private static final Pattern ROW = Pattern.compile(
        "([\\p{L}][\\p{L} .'-]{0,48}?)\\s*(?::|=|\\s)\\s*([$€£₹]?)\\s*(-?\\d{1,8}(?:\\.\\d{1,2})?)\\s*(%|kg|km|cm|ms|gb|mb|g|m|s|hours?|minutes?|points?|units?)?",
        Pattern.CASE_INSENSITIVE);
    private static final String UNCLEAR = "I need one clear row per label with its value on the same line.";
    private final String op, left, right;

    private ScreenValues(String op, String left, String right) {
        this.op=op;
        this.left=left;
        this.right=right;
    }

    static ScreenValues parse(String words, boolean watching) {
        String question=words.replaceFirst("^(?:on (?:my |the )?screen|in (?:this |the )?screenshot)[, ]+","")
            .replaceFirst(" (?:on (?:my |the )?screen|in (?:this |the )?screenshot)$","");
        if(!watching && words.equals(question))return null;
        Matcher m=PAIR.matcher(question);
        if(m.matches()){
            String kind=m.group(1);
            return new ScreenValues(kind.matches("sum of|total of|add")?"sum":
                kind.startsWith("difference")?"difference":"compare",m.group(2),m.group(3));
        }
        m=VALUE.matcher(question);
        if(m.matches())return new ScreenValues("value",m.group(1),"");
        m=CHANGE.matcher(question);
        if(m.matches())return new ScreenValues("change",m.group(1)==null?m.group(2):m.group(1),"");
        return null;
    }

    private static final class Row {
        final String name, prefix, suffix;
        final BigDecimal n;
        Row(Matcher m){
            name=m.group(1).trim();
            prefix=m.group(2);
            suffix=m.group(4)==null?"":m.group(4).toLowerCase(Locale.ROOT);
            n=new BigDecimal(m.group(3));
        }
        String format(BigDecimal value){
            return prefix+value.stripTrailingZeros().toPlainString()+
                (suffix.isEmpty()||suffix.equals("%")?"":" ")+suffix;
        }
        String display(){return name+" "+format(n);}
    }

    private static Row find(String text, String label) {
        Row row=null;
        for(String raw:text.split("\n")){
            Matcher m=ROW.matcher(raw.trim().replaceAll("\\s+"," "));
            if(!m.matches()||!m.group(1).trim().equalsIgnoreCase(label))continue;
            if(row!=null || (!m.group(2).isEmpty() && m.group(4)!=null))return null;
            row=new Row(m);
        }
        return row;
    }

    String answer(String current, String previous) {
        boolean change=op.equals("change");
        if(current.contains("[hidden]")||change&&previous.contains("[hidden]"))
            return "I won’t read potentially private values. Choose a smaller view.";
        Row a=find(current,left);
        if(a==null)return UNCLEAR;
        if(op.equals("value"))return a.display()+".";
        if(change&&previous.isEmpty())return "I need two stable readings of the same label.";
        Row b=change?find(previous,left):find(current,right);
        if(b==null||left.equals(right))return UNCLEAR;
        if(!a.prefix.equals(b.prefix)||!a.suffix.equals(b.suffix))
            return "These values use different units. I can’t compare them directly.";
        int order=a.n.compareTo(b.n);
        BigDecimal gap=a.n.subtract(b.n).abs();
        String delta=a.suffix.equals("%")?gap.stripTrailingZeros().toPlainString()+" percentage points":a.format(gap);
        if(change)return a.name+" went from "+b.format(b.n)+" to "+a.format(a.n)
            +(order==0?". No change.":(order>0?", up ":", down ")+delta+".");
        if(op.equals("sum")){
            if(a.suffix.equals("%"))return "Percentages can have different bases. Use two amounts for a total.";
            return a.display()+" + "+b.display()+" = "+a.format(a.n.add(b.n))+".";
        }
        if(op.equals("difference"))return "The difference is "+delta+" ("+a.display()+" and "+b.display()+").";
        if(order==0)return a.display()+" and "+b.display()+" are equal.";
        return (order>0?a:b).display()+" is higher than "+(order>0?b:a).display()+" by "+delta+".";
    }
}
