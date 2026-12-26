package com.coreai.launcher;

/** One final local recognition result per explicit turn; no interim or replay. */
final class FinalSpeechTurn {
    private int epoch;
    private boolean listening;
    int begin(){listening=true;return ++epoch;}
    void cancel(){listening=false;epoch++;}
    boolean valid(int token,long now,long deadline){return listening&&token==epoch&&now<deadline;}
    String preview(int token,String text,long now,long deadline){
        if(!valid(token,now,deadline)||!CommandParser.safe(text))return null;
        return text.trim();
    }
    String finish(int token,String text,long now,long deadline){
        if(!valid(token,now,deadline))return null;
        listening=false;epoch++;
        return CommandParser.safe(text)?text.trim():null;
    }
}
