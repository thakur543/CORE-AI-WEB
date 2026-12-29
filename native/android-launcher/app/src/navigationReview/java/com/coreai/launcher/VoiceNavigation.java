package com.coreai.launcher;

import android.app.AlertDialog;
import android.content.Intent;
import android.provider.Settings;
import android.view.View;
import android.widget.*;
import java.util.function.Consumer;

/** Explicit consent is separate from microphone, capture and app opening. */
final class VoiceNavigation {
    private static String session;
    private static AppCatalog.Candidate allowed;
    private final MainActivity host;
    private final CheckBox consent;

    VoiceNavigation(MainActivity host, LinearLayout parent, Button anchor){
        this.host=host;
        consent=new CheckBox(host);
        consent.setSaveEnabled(false);
        consent.setFilterTouchesWhenObscured(true);
        clear();
        parent.addView(consent,parent.indexOfChild(anchor));
        Button permissions=new Button(host);
        permissions.setText("Voice navigation permissions");
        permissions.setOnClickListener(v->new AlertDialog.Builder(host)
            .setTitle("Allow access to visible controls?")
            .setMessage("Android accessibility access can read screen content and activate controls. CORE Live uses it only for final spoken navigation commands in one app you approve, such as Click Details. It checks visible names and button positions on this device. No screen text is saved or sent. Stop ends the app grant. The Android setting stays enabled until you disable it here. Choose Cancel to keep using ordinary Live.")
            .setNegativeButton("Cancel",null)
            .setPositiveButton("Open Android settings",(d,i)->{
                try{host.startActivity(new Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS));}
                catch(RuntimeException e){show("Accessibility settings are unavailable.");}
            }).show());
        parent.addView(permissions);
    }
    private void show(String text){Toast.makeText(host,text,Toast.LENGTH_LONG).show();}
    void clear(){consent.setChecked(false);consent.setVisibility(View.GONE);}
    void propose(AppCatalog.Candidate app){
        clear();
        if(!NavPolicy.app(app.packageName))return;
        consent.setText("Allow named voice clicks in "+app.packageName+" until Stop or timeout. Read visible controls locally. No saving or sharing.");
        consent.setVisibility(View.VISIBLE);
    }
    boolean approve(SessionService s,AppCatalog.Candidate app){
        revoke();
        if(!consent.isChecked()){if(s!=null)s.showGrant();return true;}
        if(s==null||!s.valid()||!s.microphoneReady()||!NavPolicy.app(app.packageName)
            ||NamedNavigationService.connected==null){
            show("Start Live with the mic and review Voice navigation permissions first.");
            return false;
        }
        allowed=app;session=s.id();s.showGrant();
        show("Use Listen once locally in the notification. Say Click Details.");
        return enabled(s);
    }
    static boolean enabled(SessionService s){
        return s!=null&&session!=null&&session.equals(s.id())&&allowed!=null&&NamedNavigationService.connected!=null;
    }
    static void revoke(){
        session=null;allowed=null;
        if(NamedNavigationService.connected!=null)NamedNavigationService.connected.clear();
    }
    static boolean onFinal(SessionService s,String text,Consumer<String> reply){
        String name=NavPolicy.target(text);
        if(name==null||!enabled(s)||!s.valid())return false;
        AppCatalog.Candidate app=allowed;
        NamedNavigationService.connected.navigate(app.packageName,name,
            ()->enabled(s)&&s.valid()&&allowed==app&&new AppCatalog(s).revalidate(app)!=null,reply);
        return true;
    }
}
