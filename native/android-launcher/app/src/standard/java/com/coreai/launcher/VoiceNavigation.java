package com.coreai.launcher;

import android.widget.Button;
import android.widget.LinearLayout;
import java.util.function.Consumer;

/** The standard launcher has no device control capability. */
final class VoiceNavigation {
    VoiceNavigation(MainActivity host, LinearLayout parent, Button anchor){}
    void propose(AppCatalog.Candidate app){}
    void clear(){}
    boolean approve(SessionService s, AppCatalog.Candidate app){return true;}
    static boolean enabled(SessionService s){return false;}
    static void revoke(){}
    static boolean onFinal(SessionService s, String text, Consumer<String> result){return false;}
}
