package com.coreai.launcher;

import android.Manifest;
import android.app.Activity;
import android.content.*;
import android.content.pm.PackageManager;
import android.os.*;
import android.speech.*;
import android.text.*;
import android.widget.*;
import android.view.View;
import java.util.*;

public final class MainActivity extends Activity {
    static final long SESSION_MS=300000, CONSENT_MS=30000;
    static final int MIC_REQUEST=71;
    private final Handler handler=new Handler(Looper.getMainLooper());
    private AppCatalog catalog;
    private TextView status,target;
    private EditText task;
    private Button begin, review, approve, approveFixture, reject, stop, speak, fixtureSettings;
    private LinearLayout choices;
    private boolean active, speaking;
    private int generation, speechGeneration;
    private long deadline, consentDeadline;
    private AppCatalog.Candidate pending;
    private SpeechRecognizer recognizer;

    @Override public void onCreate(Bundle saved){
        super.onCreate(saved);catalog=new AppCatalog(this);
        LinearLayout box=new LinearLayout(this);box.setOrientation(LinearLayout.VERTICAL);box.setPadding(22,26,22,22);
        TextView title=new TextView(this);title.setText("CORE Live — Android app launcher");title.setTextSize(23);
        TextView info=new TextView(this);info.setText("Open visible installed launcher apps by exact name. Review the package and activity before approval. No network. Optional task panel is restricted to two same-signer research fixtures; no general app automation.");
        begin=button("Start 5-minute session",()->startSession()); 
        task=new EditText(this);task.setSingleLine(true);task.setHint("Open installed app name");task.setContentDescription("CORE Live launch task");task.setFilters(new InputFilter[]{new InputFilter.LengthFilter(180)});
        task.addTextChangedListener(new TextWatcher(){public void beforeTextChanged(CharSequence s,int a,int c,int d){}public void onTextChanged(CharSequence s,int a,int b,int c){clearProposal();if(active)status.setText("Task changed. Review the app before approval.");}public void afterTextChanged(Editable e){}});
        speak=button("Speak task locally",()->requestSpeech());
        review=button("Review installed app",()->reviewTask());
        choices=new LinearLayout(this);choices.setOrientation(LinearLayout.VERTICAL);
        target=new TextView(this);target.setTextIsSelectable(true);
        approve=button("Approve opening this app",()->approveLaunch(false));
        approveFixture=button("Approve open + fixture tasks",()->approveLaunch(true));approveFixture.setVisibility(View.GONE);
        fixtureSettings=button("Open Android fixture permissions",()->{endSession("Session ended for settings.");startActivity(new Intent(android.provider.Settings.ACTION_ACCESSIBILITY_SETTINGS));});
        reject=button("Reject proposal",()->{clearProposal();status.setText("Rejected. No app opened.");});
        stop=button("Stop session",()->endSession("Stopped. No app opened."));
        status=new TextView(this);
        for(View v:new View[]{title,info,begin,task,speak,review,status,choices,target,approve,approveFixture,reject,stop,fixtureSettings})box.addView(v);
        ScrollView scroll=new ScrollView(this);scroll.addView(box);setContentView(scroll);
        endSession("Ready. Start a session to open an app.");
    }
    private Button button(String label,Runnable run){Button b=new Button(this);b.setAllCaps(false);b.setText(label);b.setOnClickListener(v->run.run());return b;}
    private boolean sessionValid(){
        if(active&&SystemClock.elapsedRealtime()<deadline)return true;
        if(active)endSession("Session expired. No app opened.");
        return false;
    }
    private void startSession(){
        endSession("");active=true;deadline=SystemClock.elapsedRealtime()+SESSION_MS;int epoch=++generation;
        task.setEnabled(true);review.setEnabled(true);stop.setEnabled(true);
        speak.setEnabled(Build.VERSION.SDK_INT>=31&&SpeechRecognizer.isOnDeviceRecognitionAvailable(this));
        begin.setEnabled(false);
        status.setText(speak.isEnabled()?"Session active. Type or speak Open <app name>.":"Session active. On-device speech unavailable; type Open <app name>.");
        handler.postDelayed(()->{if(active&&generation==epoch)endSession("Session expired. No app opened.");},SESSION_MS);
    }
    private void endSession(String message){
        active=false;generation++;clearProposal();stopSpeech();
        if(FixtureActionService.instance!=null)FixtureActionService.instance.stopNow();
        if(task!=null){task.setText("");task.setEnabled(false);review.setEnabled(false);speak.setEnabled(false);stop.setEnabled(false);begin.setEnabled(true);status.setText(message);}
    }
    private void clearProposal(){
        pending=null;consentDeadline=0;
        if(choices!=null){choices.removeAllViews();target.setText("");approve.setEnabled(false);reject.setEnabled(false);approveFixture.setVisibility(View.GONE);}
    }
    private void reviewTask(){
        if(!sessionValid())return;
        clearProposal();
        String label=CommandParser.target(task.getText().toString());
        if(label==null){status.setText("Type Open followed by one exact installed app name.");return;}
        List<AppCatalog.Candidate> matches=catalog.matches(label);
        if(matches.isEmpty()){status.setText("No visible installed launcher app with that exact name.");return;}
        if(matches.size()==1){select(matches.get(0));return;}
        final int epoch=generation;
        status.setText("More than one matching launcher. Choose the exact package and activity.");
        for(AppCatalog.Candidate candidate:matches){choices.addView(button("Choose "+candidate.display(),()->{if(sessionValid()&&generation==epoch)select(candidate);}));}
        reject.setEnabled(true);
    }
    private void select(AppCatalog.Candidate candidate){
        if(!sessionValid())return;
        clearProposal();
        if(catalog.revalidate(candidate)==null){status.setText("App changed or became unavailable. Review it again.");return;}
        pending=candidate;consentDeadline=SystemClock.elapsedRealtime()+CONSENT_MS;
        target.setText("Proposed app:\n"+candidate.label+"\nPackage: "+candidate.packageName+"\nActivity: "+candidate.className);
        approve.setEnabled(true);reject.setEnabled(true);
        FixtureActionService service=FixtureActionService.instance;
        if(service!=null&&service.eligible(candidate)){approveFixture.setVisibility(View.VISIBLE);approveFixture.setEnabled(true);}
        status.setText("Open this exact launcher? Nothing happens until you approve.");
        final int epoch=generation;
        handler.postDelayed(()->{if(active&&generation==epoch&&pending==candidate&&SystemClock.elapsedRealtime()>=consentDeadline){clearProposal();status.setText("Proposal expired. Review the app again.");}},CONSENT_MS);
    }
    private void approveLaunch(boolean withFixture){
        if(!sessionValid())return;
        AppCatalog.Candidate chosen=pending;
        if(chosen==null||SystemClock.elapsedRealtime()>=consentDeadline){clearProposal();status.setText("No current proposal. Review the app again.");return;}
        Intent exact=catalog.revalidate(chosen);
        if(exact==null){clearProposal();status.setText("App changed or became unavailable. No app opened.");return;}
        long remainingDeadline=deadline;
        endSession(withFixture?"Opening approved fixture with optional action panel.":"Opening approved app. Session ended.");
        if(withFixture){
            FixtureActionService service=FixtureActionService.instance;
            if(service==null||!service.arm(chosen,remainingDeadline)){status.setText("Fixture action permission or target unavailable. No app opened.");return;}
        }
        try{startActivity(exact);}catch(ActivityNotFoundException|SecurityException e){
            if(FixtureActionService.instance!=null)FixtureActionService.instance.stopNow();
            status.setText("Android declined launcher. No app opened.");
        }
    }
    private void requestSpeech(){
        if(!sessionValid())return;
        if(Build.VERSION.SDK_INT<31||!SpeechRecognizer.isOnDeviceRecognitionAvailable(this)){
            status.setText("On-device speech unavailable; type your task.");return;
        }
        if(checkSelfPermission(Manifest.permission.RECORD_AUDIO)!=PackageManager.PERMISSION_GRANTED){
            requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO},MIC_REQUEST);return;
        }
        listen();
    }
    @Override public void onRequestPermissionsResult(int request,String[] permissions,int[] results){
        super.onRequestPermissionsResult(request,permissions,results);
        if(request!=MIC_REQUEST||!sessionValid())return;
        if(results.length>0&&results[0]==PackageManager.PERMISSION_GRANTED)listen();else status.setText("Microphone denied. Type your task.");
    }
    private void listen(){
        if(!sessionValid()||Build.VERSION.SDK_INT<31||!SpeechRecognizer.isOnDeviceRecognitionAvailable(this)||speaking)return;
        stopSpeech();clearProposal();speaking=true;int speechEpoch=++speechGeneration;
        try{
            recognizer=SpeechRecognizer.createOnDeviceSpeechRecognizer(this);
            recognizer.setRecognitionListener(new RecognitionListener(){
                private boolean valid(){return active&&speaking&&speechGeneration==speechEpoch&&SystemClock.elapsedRealtime()<deadline;}
                public void onReadyForSpeech(Bundle b){if(valid())status.setText("Listening on-device. Speak one app name task.");}
                public void onBeginningOfSpeech(){} public void onRmsChanged(float f){} public void onBufferReceived(byte[] b){}
                public void onEndOfSpeech(){} public void onPartialResults(Bundle b){} public void onEvent(int t,Bundle b){}
                public void onError(int e){if(valid()){stopSpeech();status.setText("Local recognition unavailable or failed. Type your task.");}}
                public void onResults(Bundle results){if(valid()){
                    ArrayList<String> values=results.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
                    stopSpeech();
                    if(values==null||values.isEmpty()){status.setText("No speech result. Type your task.");return;}
                    task.setText(values.get(0));status.setText("Transcript ready. Review the exact installed app; no action taken.");
                }}
            });
            Intent intent=new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL,RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
              .putExtra(RecognizerIntent.EXTRA_PREFER_OFFLINE,true).putExtra(RecognizerIntent.EXTRA_MAX_RESULTS,1).putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS,false);
            recognizer.startListening(intent);
            status.setText("Starting on-device microphone...");
            handler.postDelayed(()->{if(speaking&&speechGeneration==speechEpoch){stopSpeech();status.setText("Listening timed out. Type your task.");}},15000);
        }catch(RuntimeException e){stopSpeech();status.setText("On-device speech unavailable. Type your task.");}
    }
    private void stopSpeech(){
        speaking=false;speechGeneration++;
        if(recognizer!=null){try{recognizer.cancel();recognizer.destroy();}catch(RuntimeException ignored){} recognizer=null;}
    }
    @Override protected void onStop(){super.onStop();if(active)endSession("Session ended when app left foreground.");}
    @Override protected void onDestroy(){handler.removeCallbacksAndMessages(null);stopSpeech();super.onDestroy();}
}
