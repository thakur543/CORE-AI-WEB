package com.coreai.launcher;

import java.math.BigDecimal;
import java.util.Locale;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** Read only masked OCR rows. No access to the screen, speech recognizer or actions. */
final class ScreenValues {
    private static final Pattern PAIR = Pattern.compile(
        "(?:what(?:'s| is) (?:the )?)?(sum of|total of|average of|mean of|difference between|compare|add|which is (?:higher|lower|larger|smaller),?) (.{1,50}?) (?:and|with|to|or) (.{1,50})");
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
                kind.matches("mean of|average of")?"average":kind.startsWith("difference")?"difference":
                kind.matches(".*(?:lower|smaller).*")?"lower":"compare",m.group(2),m.group(3));
        }
        m=VALUE.matcher(question);
        if(m.matches())return new ScreenValues("value",m.group(1),"");
        m=CHANGE.matcher(question);
        if(m.matches())return new ScreenValues("change",m.group(1)==null?m.group(2):m.group(1),"");
        return null;
    }

    // Store only labels that the user asked about. Never reuse a numeric result,
    // guess a missing row, or feed OCR back into the command parser.
    boolean usable(String view) {
        if(right.isEmpty() || left.equalsIgnoreCase(right) || view.contains("[hidden]")
                || view.startsWith("Private screen."))return false;
        Row a=find(view,left), b=find(view,right);
        return a!=null && b!=null && a.prefix.equals(b.prefix) && a.suffix.equals(b.suffix);
    }

    static ScreenValues follow(String q, ScreenValues pair) {
        String op;
        if(!q.equals("and now"))q=q.replaceFirst("^(?:and |now |actually,? |instead,? )","");
        if(q.matches("which (?:one )?is (?:lower|smaller|less)(?: now)?|which is the smaller one|kaunsa kam hai|कौन सा कम है|ఏది తక్కువ"))op="lower";
        else if(q.matches("which (?:one )?is (?:higher|bigger|larger|greater)(?: now)?|kaunsa zyada hai|कौन सा ज्यादा है|ఏది ఎక్కువ"))op="compare";
        else if(q.matches("add (?:them|those|both)(?: up| together)?|what(?:'s| is) (?:their|the) (?:total|sum)|dono ka total|दोनों का कुल|రెండింటి మొత్తం"))op="sum";
        else if(q.matches("average (?:them|both)|(?:what(?:'s| is) )?(?:their|the) (?:mean|average)"))op="average";
        else if(q.matches("by how much|what(?:'s| is) (?:their|the) (?:difference|gap)(?: now)?|how far apart are they"))op="difference";
        else if(q.matches("compare them(?: again)?|what about now|and now"))op="compare";
        else return null;
        return pair==null ? new ScreenValues("clarify","","") : new ScreenValues(op,pair.left,pair.right);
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
        if(op.equals("clarify"))return "Name the two visible labels to compare first.";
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
        if(op.equals("average")){
            if(a.suffix.equals("%"))return "I need the underlying amounts to combine percentages.";
            return "The average of "+a.display()+" and "+b.display()+" is "+a.format(a.n.add(b.n).divide(BigDecimal.valueOf(2)))+".";
        }
        if(op.equals("sum")){
            if(a.suffix.equals("%"))return "Percentages can have different bases. Use two amounts for a total.";
            return a.display()+" + "+b.display()+" = "+a.format(a.n.add(b.n))+".";
        }
        if(op.equals("difference"))return "The difference is "+delta+" ("+a.display()+" and "+b.display()+").";
        if(order==0)return a.display()+" and "+b.display()+" are equal.";
        if(op.equals("lower"))return (order<0?a:b).display()+" is lower than "+(order<0?b:a).display()+" by "+delta+".";
        return (order>0?a:b).display()+" is higher than "+(order>0?b:a).display()+" by "+delta+".";
    }
}
