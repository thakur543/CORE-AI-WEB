package com.coreai.live;

import android.app.Activity;
import android.os.Bundle;
import android.provider.Settings;
import android.content.Intent;
import android.content.ComponentName;
import android.content.pm.PackageManager;
import android.widget.*;
import java.io.File;

public final class MainActivity extends Activity {
    private TextView status;
    private EditText task;
    private Button modelImport, projectorImport, start;
    private boolean importing;
    private static final String FIXTURE = "com.coreai.live.fixture";
    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        // Delete any image/result leftovers from a prior abrupt process termination. Never save frames persistently.
        File[] leftovers=getCacheDir().listFiles((dir,name)->name.startsWith("core-frame-")||name.startsWith("core-result-"));
        if(leftovers!=null&&LiveService.instance==null) for(File file:leftovers)file.delete();
        LinearLayout box = new LinearLayout(this); box.setOrientation(LinearLayout.VERTICAL); box.setPadding(22,28,22,22);
        TextView title = new TextView(this); title.setText("CORE Live Android — native research"); title.setTextSize(23);
        TextView desc = new TextView(this); desc.setText("Fixture only. Start opens a separate test app. Capture and approve each step. No internet, screen upload or hidden capture. Optional packaged local Qwen CPU runtime requires two SHA-256-verified model files; this is a research build.");
        status = new TextView(this);
        Button permission = new Button(this);permission.setAllCaps(false);permission.setText("Open Android accessibility settings");
        permission.setOnClickListener(v -> startActivity(new Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS)));
        modelImport = new Button(this);modelImport.setAllCaps(false);modelImport.setText("Choose local Qwen model (3 GB)");modelImport.setOnClickListener(v->choose(71));
        projectorImport=new Button(this);projectorImport.setAllCaps(false);projectorImport.setText("Choose local vision projector");projectorImport.setOnClickListener(v->choose(72));
        task=new EditText(this);task.setContentDescription("CORE Live fixture task");task.setHint("Fixture task for Qwen (optional)");task.setSingleLine(true);task.setFilters(new android.text.InputFilter[]{new android.text.InputFilter.LengthFilter(180)});
        start = new Button(this);start.setAllCaps(false);start.setText("Start fixture session");
        start.setOnClickListener(v -> {
            LiveService live = LiveService.instance;
            if (live == null) {status.setText("Enable CORE Live research in Android accessibility settings first."); return;}
            if (getPackageManager().checkSignatures(getPackageName(),FIXTURE) != PackageManager.SIGNATURE_MATCH) {status.setText("Install the same-signer test fixture first.");return;}
            live.startSession(task.getText().toString().trim());
            try {startActivity(new Intent().setComponent(new ComponentName(FIXTURE,FIXTURE+".FixtureActivity")));} catch(Exception e){live.stopSession();status.setText("Cannot open test fixture.");}
        });
        Button stop = new Button(this);stop.setAllCaps(false);stop.setText("Stop and clear session");stop.setOnClickListener(v -> {if(LiveService.instance!=null) LiveService.instance.stopSession();status.setText("Stopped.");});
        for(android.view.View view:new android.view.View[]{title,desc,permission,modelImport,projectorImport,task,start,stop,status}) box.addView(view);
        ScrollView scroll=new ScrollView(this);scroll.addView(box);setContentView(scroll);
    }
    private void choose(int request){
        if(importing)return;
        if(LiveService.instance!=null)LiveService.instance.stopSession();
        Intent picker=new Intent(Intent.ACTION_OPEN_DOCUMENT);picker.addCategory(Intent.CATEGORY_OPENABLE);picker.setType("*/*");startActivityForResult(picker,request);
    }
    @Override protected void onActivityResult(int request,int result,Intent data){
        super.onActivityResult(request,result,data);if(result!=RESULT_OK||data==null||(request!=71&&request!=72))return;
        importing=true; modelImport.setEnabled(false);projectorImport.setEnabled(false);start.setEnabled(false);
        status.setText("Copying and verifying local file. This can take minutes.");
        new Thread(()->{
            String msg="Verified model asset imported.";
            try{ModelStore.importUri(getApplicationContext(),data.getData(),request==72);}catch(Exception e){msg="Asset import failed (hash, size or storage). Nothing activated.";}
            final String reply=msg;
            runOnUiThread(()->{importing=false;modelImport.setEnabled(true);projectorImport.setEnabled(true);start.setEnabled(true);status.setText(reply);});
        },"core-model-import").start();
    }
    @Override public void onResume(){super.onResume();if(status!=null&&!importing)status.setText((LiveService.instance==null?"Accessibility disabled. ":"Accessibility connected. ")+(ModelStore.hasFiles(this)?"Model files present; hashes validated before each inference.":"Local Qwen runtime or assets not installed; manual fixture test only."));}
}
