package com.coreai.live;

import android.app.Activity;
import android.os.Bundle;
import android.provider.Settings;
import android.content.Intent;
import android.content.ComponentName;
import android.content.pm.PackageManager;
import android.widget.*;

public final class MainActivity extends Activity {
    private TextView status;
    private static final String FIXTURE = "com.coreai.live.fixture";
    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        LinearLayout box = new LinearLayout(this); box.setOrientation(LinearLayout.VERTICAL); box.setPadding(22,28,22,22);
        TextView title = new TextView(this); title.setText("CORE Live Android — native research"); title.setTextSize(23);
        TextView desc = new TextView(this); desc.setText("Fixture-only action prototype. Explicit Start opens the separate test app. The visible panel offers a user-requested screenshot and exact proposal. No internet permission, no screen upload, no background capture. Qwen inference is NOT installed or integrated."); 
        status = new TextView(this);
        Button permission = new Button(this); permission.setAllCaps(false); permission.setText("Open Android accessibility settings");
        permission.setOnClickListener(v -> startActivity(new Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS)));
        Button start = new Button(this); start.setAllCaps(false); start.setText("Start fixture session");
        start.setOnClickListener(v -> {
            LiveService live = LiveService.instance;
            if (live == null) {status.setText("Enable CORE Live research in Android accessibility settings first."); return;}
            if (getPackageManager().checkSignatures(getPackageName(),FIXTURE) != PackageManager.SIGNATURE_MATCH) {status.setText("Install the same-signer test fixture first.");return;}
            live.startSession();
            try {startActivity(new Intent().setComponent(new ComponentName(FIXTURE,FIXTURE+".FixtureActivity")));} catch(Exception e){live.stopSession();status.setText("Cannot open test fixture.");}
        });
        Button stop = new Button(this); stop.setAllCaps(false); stop.setText("Stop and clear session"); stop.setOnClickListener(v -> { if(LiveService.instance!=null) LiveService.instance.stopSession(); status.setText("Stopped."); });
        for(android.view.View view:new android.view.View[]{title,desc,permission,start,stop,status}) box.addView(view);
        setContentView(box);
    }
    @Override public void onResume(){super.onResume(); if(status!=null) status.setText(LiveService.instance==null?"Accessibility disabled":"Accessibility connected. No capture until explicit Start and Capture.");}
}
