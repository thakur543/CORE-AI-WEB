package com.coreai.launcher;

import java.util.Locale;

final class CommandParser {
    static String normalized(String value){
        return value==null?"":value.trim().replaceAll("\\s+"," ").toLowerCase(Locale.ROOT);
    }
    static String target(String input){
        if(input==null||input.length()>180||input.indexOf('\n')>=0||input.indexOf('\r')>=0)return null;
        String command=input.trim();
        if(!command.regionMatches(true,0,"open ",0,5))return null;
        String label=normalized(command.substring(5));
        return label.isEmpty()?null:label;
    }
}
