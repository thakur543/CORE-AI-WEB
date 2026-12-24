package com.coreai.launcher;

/** One final local recognition result per explicit turn; no interim or replay. */
final class FinalSpeechTurn {
    private int epoch;
    private boolean listening;
    int begin(){listening=true;return ++epoch;}
    void cancel(){listening=false;epoch++;}
    boolean valid(int token,long now,long deadline){return listening&&token==epoch&&now<deadline;}
    String finish(int token,String text,long now,long deadline){
        if(!valid(token,now,deadline))return null;
        listening=false;epoch++;
        if(text==null||text.trim().isEmpty()||text.length()>180||text.indexOf('\n')>=0||text.indexOf('\r')>=0)return null;
        return text.trim();
    }
}
