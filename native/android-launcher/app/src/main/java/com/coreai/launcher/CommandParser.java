package com.coreai.launcher;

import java.util.Locale;

final class CommandParser {
    static String normalized(String value){
        return value==null?"":value.trim().replaceAll("\\s+"," ").toLowerCase(Locale.ROOT);
    }
    static boolean safe(String input){
        if(input==null||input.length()>180||input.trim().isEmpty())return false;
        for(int i=0;i<input.length();i++){
            char c=input.charAt(i);
            if(Character.isISOControl(c)||c=='\u2028'||c=='\u2029'||(c>='\u202a'&&c<='\u202e')||
               (c>='\u2066'&&c<='\u2069')||c=='\u200e'||c=='\u200f')return false;
        }
        return true;
    }
    static boolean stop(String input){
        if(!safe(input))return false;
        switch(normalized(input).replaceFirst("[.!?।]+$","")){
            case "stop":case "stop live":case "ruko":case "bas karo":case "बस करो":case "ఆపండి":case "रुको":case "रुक जाओ":case "ఆపు":case "நிறுத்து":
            case "থামো":case "para":case "arrête":case "stopp":return true;
            default:return false;
        }
    }
    static String spoken(String input){
        if(!safe(input))return null;
        String words=normalized(input).replaceFirst("[.!?।]+$","")
            .replaceFirst("^(?:hey )?core(?: ai)?[, ]+","")
            .replaceFirst("^(?:please |(?:can|could|would) you (?:please )?)","");
        return words.replaceFirst("^(?:launch|start) ","open ");
    }
    static String target(String input){
        if(!safe(input))return null;
        String command=normalized(input);
        // Only the verb changes. The app label must still match an installed launcher exactly.
        for(String prefix:new String[]{"open ","abre ","abrir ","ouvre ","öffne ","apri ","افتح "}){
            if(command.startsWith(prefix))return command.substring(prefix.length()).trim();
        }
        for(String suffix:new String[]{" kholo"," खोलो"," खोलें"," తెరువు"," ఓపెన్ చేయి"," திற"," খোলো"," उघडा"," ખોલો"," ತೆರೆಯಿರಿ"," തുറക്കുക"}){
            if(command.endsWith(suffix))return command.substring(0,command.length()-suffix.length()).trim();
        }
        return null;
    }
}
