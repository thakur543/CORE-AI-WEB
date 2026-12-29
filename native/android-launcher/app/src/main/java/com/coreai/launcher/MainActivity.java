package com.coreai.launcher;

import android.Manifest;
import android.app.Activity;
import android.app.NotificationManager;
import android.content.*;
import android.content.pm.PackageManager;
import android.media.projection.MediaProjectionManager;
import android.graphics.Bitmap;
import android.os.*;
import android.speech.*;
import android.text.*;
import android.widget.*;
import android.view.View;
import java.util.*;

public final class MainActivity extends Activity {
    private VoiceNavigation navigation;
    static final long CONSENT_MS=30000;
    static final int MIC_REQUEST=71, NOTIFY_REQUEST=72, SCREEN_REQUEST=73;
    private final Handler handler=new Handler(Looper.getMainLooper());
    private AppCatalog catalog;
    private TextView status,target;
    private EditText task;
    private Button type,followScreen;
    private boolean requestFollow;
    private CheckBox rememberApp,followUps;
    private AppCatalog.Candidate allowedVoiceApp;
    private boolean startWithVoice;
    private int voiceEpoch=-1;
    private String requestedMicSession;
    private Button begin, review, approve, reject, stop, speak, closeWindow, allowScreen, viewFrame;
    private ScrollView scroll;
    private FrameMarks screenFrame;
    private TextView hearing;
    private Button undoMark,clearMarks;
    private Spinner markTool,language;
    private final String[] languages={"","en-IN","hi-IN","te-IN","ta-IN","bn-IN"};
    private Spinner choices(String description,String...items){
        Spinner picker=new Spinner(this);
        picker.setSaveEnabled(false);picker.setContentDescription(description);
        ArrayAdapter<String> values=new ArrayAdapter<>(this,android.R.layout.simple_spinner_item,items);
        values.setDropDownViewResource(android.R.layout.simple_spinner_dropdown_item);
        picker.setAdapter(values);
        return picker;
    }
    private void hideFrame(){
        screenFrame.clear();screenFrame.setImageDrawable(null);screenFrame.setVisibility(View.GONE);
        undoMark.setVisibility(View.GONE);clearMarks.setVisibility(View.GONE);markTool.setVisibility(View.GONE);
    }
    private String screenRequestId;
    private Intent pendingProjection;
    private int lastFrameRevision;
    private LinearLayout choices;
    private boolean active,resumed,pendingStart;
    private int generation,serviceRevision=-1,transcriptRevision;
    private String serviceId;
    private long deadline, consentDeadline;
    private AppCatalog.Candidate pending;
    private final Runnable poll=new Runnable(){public void run(){if(resumed){syncService();handler.postDelayed(this,250);}}};

    @Override public void onCreate(Bundle saved){
        super.onCreate(saved);catalog=new AppCatalog(this);
        LinearLayout box=new LinearLayout(this);box.setOrientation(LinearLayout.VERTICAL);box.setPadding(22,26,22,22);
        TextView title=new TextView(this);title.setText("CORE Live — Android app launcher");title.setTextSize(23);
        TextView info=new TextView(this);info.setText("Ask a question or say “Open Camera”. Review the first launch. Follow screen reads English text across apps. Stop anytime from the 5-minute notification.");
        begin=button("Start 5-minute session",()->{startWithVoice=false;startSession();});
        task=new EditText(this);task.setSaveEnabled(false);task.setSingleLine(true);task.setHint("Ask a question or open an app");task.setContentDescription("CORE Live launch task");task.setFilters(new InputFilter[]{new InputFilter.LengthFilter(180)});
        task.addTextChangedListener(new TextWatcher(){public void beforeTextChanged(CharSequence s,int a,int c,int d){}public void onTextChanged(CharSequence s,int a,int b,int c){clearProposal();if(active)status.setText("Task changed. Review the app before approval.");}public void afterTextChanged(Editable e){}});
        hearing=new TextView(this);hearing.setVisibility(View.GONE);hearing.setSaveEnabled(false);
        type=button("Type instead",()->typing(task.getVisibility()!=View.VISIBLE));
        speak=button("Speak task locally",()->{
            typing(false);
            if(!active){startWithVoice=true;startSession();return;}
            SessionService svc=service();
            if(svc!=null&&(svc.listening()||svc.handsFree())){svc.cancelTurn();followUps.setChecked(false);clearProposal();syncService();}
            else requestSpeech();
        });
        review=button("Review installed app",()->reviewTask());
        choices=new LinearLayout(this);choices.setOrientation(LinearLayout.VERTICAL);
        target=new TextView(this);target.setTextIsSelectable(true);
        rememberApp=new CheckBox(this);rememberApp.setSaveEnabled(false);
        rememberApp.setText("Allow repeat voice opens of this app for this session");
        approve=button("Approve opening this app",()->approveLaunch());
        reject=button("Reject proposal",()->{clearProposal();status.setText("Rejected. No app opened.");});
        stop=button("Stop session",()->endSession("Stopped. No app opened."));
        closeWindow=button("Close window (keep session)",()->{clearProposal();finish();});
        allowScreen=button("Allow one screen frame",()->requestScreen(false));
        followScreen=button("Follow screen",()->{
            SessionService svc=service();
            if(svc==null)return;
            if(svc.following()){svc.endFollow();syncService();return;}
            new android.app.AlertDialog.Builder(this).setTitle("Read the screen while you switch apps?")
                .setMessage("Android lets you choose one app or the entire screen. CORE reads visible English text locally until Stop, lock or session expiry. Keep private content out of the shared view. The notification stays visible. No uploads or recording.")
                .setPositiveButton("Choose screen",(d,w)->requestScreen(true)).setNegativeButton("Cancel",null).show();
        });
        followScreen.setVisibility(Build.VERSION.SDK_INT>=34?View.VISIBLE:View.GONE);
        viewFrame=button("View last local frame",()->showFrame());
        undoMark=button("Undo last mark",()->screenFrame.undo());undoMark.setVisibility(View.GONE);
        screenFrame=new FrameMarks(this);screenFrame.setAdjustViewBounds(true);screenFrame.setContentDescription("Local captured screen frame");screenFrame.setVisibility(View.GONE);
        followUps=new CheckBox(this);followUps.setSaveEnabled(false);
        followUps.setText("Listen again for 15 seconds after each spoken answer, even in other apps");
        followUps.setVisibility(SessionService.localSpeech(this)?View.VISIBLE:View.GONE);
        language=choices("Local speech language","Device language","English (India)","हिन्दी / Hinglish","తెలుగు","தமிழ்","বাংলা");
        markTool=choices("Drawing tool","Pen · tap for circle","Arrow","Circle","Box");
        markTool.setOnItemSelectedListener(new AdapterView.OnItemSelectedListener(){
            public void onNothingSelected(AdapterView<?> parent){}
            public void onItemSelected(AdapterView<?> parent,View v,int index,long id){screenFrame.setTool(index);}
        });
        clearMarks=button("Clear all marks",()->screenFrame.clear());
        status=new TextView(this);
        for(View v:new View[]{title,info,language,speak,hearing,followUps,begin,type,task,review,status,choices,target,rememberApp,approve,reject,allowScreen,followScreen,viewFrame,markTool,undoMark,clearMarks,screenFrame,stop,closeWindow})box.addView(v);
        navigation=new VoiceNavigation(this,box,approve);
        scroll=new ScrollView(this);scroll.addView(box);setContentView(scroll);
        renderInactive(SessionService.lastEndReason);
    }
    private void typing(boolean show){
        if(!show)task.clearFocus();
        task.setVisibility(show?View.VISIBLE:View.GONE);
        review.setVisibility(task.getVisibility());
        type.setText(show?"Hide typing":"Type instead");
    }
    private Button button(String label,Runnable run){Button b=new Button(this);b.setAllCaps(false);b.setText(label);b.setOnClickListener(v->run.run());return b;}
    private SessionService service(){SessionService svc=SessionService.instance;return svc!=null&&svc.valid()?svc:null;}
    private boolean sessionValid(){
        SessionService svc=service();
        if(svc==null){if(active)renderInactive(SessionService.lastEndReason);return false;}
        if(!active||!Objects.equals(serviceId,svc.id()))syncService();
        return resumed&&active&&Objects.equals(serviceId,svc.id())&&SystemClock.elapsedRealtime()<deadline;
    }
    private void startSession(){
        if(!resumed||service()!=null)return;
        if(Build.VERSION.SDK_INT>=33&&checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)!=PackageManager.PERMISSION_GRANTED){
            requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS},NOTIFY_REQUEST);return;
        }
        if(!SessionService.notificationAllowed(this)){startWithVoice=false;status.setText("Notification permission required. Enable CORE Live notifications in Android settings first.");return;}
        if(!SessionService.unlocked(this)){startWithVoice=false;status.setText("Unlock the phone before starting CORE Live.");return;}
        try{
            startForegroundService(new Intent(this,SessionService.class).setAction(SessionService.START));
            status.setText("Starting visible local session…");begin.setEnabled(false);
            handler.postDelayed(()->{if(resumed&&service()==null)renderInactive(SessionService.lastEndReason);},1500);
        }catch(RuntimeException e){renderInactive("Android refused foreground session. Nothing started.");}
    }
    private void syncService(){
        SessionService svc=service();
        if(svc==null){if(active)renderInactive(SessionService.lastEndReason);return;}
        if(!active||!Objects.equals(serviceId,svc.id())){
            voiceEpoch=-1;allowedVoiceApp=null;typing(false);type.setEnabled(true);
            active=true;serviceId=svc.id();generation++;serviceRevision=-1;transcriptRevision=0;
            clearProposal();lastFrameRevision=svc.frameRevision();deadline=svc.until();task.setEnabled(true);review.setEnabled(true);stop.setEnabled(true);begin.setEnabled(false);closeWindow.setEnabled(true);
        }
        if(startWithVoice&&resumed){
            startWithVoice=false;requestSpeech();
        }
        type.setEnabled(!svc.listening());
        if(svc.listening()){clearProposal();typing(false);}
        if(svc.handsFree())followUps.setChecked(true);
        followUps.setEnabled(!svc.listening()&&!svc.handsFree());
        speak.setText(svc.handsFree()?"Mute":svc.listening()?"Stop listening":"Speak task locally");
        speak.setEnabled(svc.listening()||SessionService.localSpeech(this));
        language.setEnabled(!svc.listening());
        review.setEnabled(!svc.listening());
        String partial=svc.preview();
        hearing.setText(partial==null?"":"Hearing · "+partial);
        hearing.setVisibility(partial==null?View.GONE:View.VISIBLE);
        followScreen.setText(svc.following()?"End screen":"Follow screen");
        followScreen.setEnabled(Build.VERSION.SDK_INT>=34&&(svc.following()||!svc.screenArmed()));
        allowScreen.setEnabled(Build.VERSION.SDK_INT>=34&&!svc.screenArmed());viewFrame.setEnabled(svc.lastFrame()!=null);
        if(lastFrameRevision!=svc.frameRevision()){lastFrameRevision=svc.frameRevision();hideFrame();}
        int next=svc.transcriptRevision();
        if(next!=transcriptRevision){
            String text=svc.takeTranscript(transcriptRevision);transcriptRevision=next;
            if(text!=null){
                boolean foreground=voiceEpoch==generation&&resumed&&hasWindowFocus();
                voiceEpoch=-1;serviceRevision=svc.revision();
                acceptSpeech(text,foreground);
                return;
            }
        }
        if(serviceRevision!=svc.revision()){
            serviceRevision=svc.revision();
            if(pending==null&&svc.message()!=null)status.setText(svc.message());
        }
    }
    private void renderInactive(String message){
        active=false;serviceId=null;generation++;clearProposal();
        startWithVoice=false;voiceEpoch=-1;allowedVoiceApp=null;requestedMicSession=null;
        typing(false);type.setEnabled(false);followUps.setChecked(false);followUps.setEnabled(true);
        hearing.setText("");hearing.setVisibility(View.GONE);speak.setText("Start Live");
        if(task!=null){task.setText("");task.setEnabled(false);review.setEnabled(false);speak.setEnabled(SessionService.localSpeech(this));stop.setEnabled(false);closeWindow.setEnabled(false);allowScreen.setEnabled(false);followScreen.setEnabled(false);followScreen.setText("Follow screen");viewFrame.setEnabled(false);hideFrame();pendingProjection=null;screenRequestId=null;begin.setEnabled(true);status.setText(message);}
    }
    private void endSession(String message){
        SessionService svc=SessionService.instance;if(svc!=null)svc.end(message);
        renderInactive(message);
    }
    private void clearProposal(){
        if(navigation!=null)navigation.clear();
        pending=null;consentDeadline=0;rememberApp.setChecked(false);rememberApp.setVisibility(View.GONE);
        if(choices!=null){choices.removeAllViews();target.setText("");approve.setEnabled(false);reject.setEnabled(false);}
    }
    private void reviewTask(){resolveCommand(task.getText().toString(),false);}
    // Voice finals never populate, focus or submit the manual editor. A turn from
    // the notification or one interrupted by leaving this Activity always asks.
    void acceptSpeech(String text,boolean foreground){
        if(!sessionValid())return;
        typing(false);
        String command=CommandParser.spoken(text);
        if(CommandParser.stop(command)){endSession("Voice stopped the session.");return;}
        resolveCommand(command,foreground&&hasWindowFocus());
    }
    private void resolveCommand(String command,boolean direct){
        if(!sessionValid())return;
        clearProposal();
        String label=CommandParser.target(command);
        if(label==null){
            SessionService svc=service();
            if(svc!=null&&svc.answer(command,false)){status.setText(svc.message());return;}
        }
        if(label==null){status.setText("Say Open followed by one installed app name.");return;}
        List<AppCatalog.Candidate> matches=catalog.matches(label);
        if(matches.isEmpty()){status.setText("No visible installed launcher app with that exact name.");return;}
        if(matches.size()==1){
            AppCatalog.Candidate app=matches.get(0);
            if(direct&&app.same(allowedVoiceApp)){
                launch(app,true);return;
            }
            select(app);return;
        }
        final int epoch=generation;
        status.setText("More than one matching launcher. Choose the exact package and activity.");
        for(AppCatalog.Candidate candidate:matches){choices.addView(button("Choose "+candidate.display(),()->{if(sessionValid()&&generation==epoch)select(candidate);}));}
        reject.setEnabled(true);
    }
    private void select(AppCatalog.Candidate candidate){
        if(!sessionValid())return;
        clearProposal();
        if(catalog.revalidate(candidate)==null){status.setText("App changed or became unavailable. Review it again.");return;}
        rememberApp.setVisibility(View.VISIBLE);rememberApp.setChecked(candidate.same(allowedVoiceApp));
        navigation.propose(candidate);
        pending=candidate;consentDeadline=SystemClock.elapsedRealtime()+CONSENT_MS;
        target.setText("Proposed app:\n"+candidate.label+"\nPackage: "+candidate.packageName+"\nActivity: "+candidate.className);
        approve.setEnabled(true);reject.setEnabled(true);
        status.setText("Open this exact launcher? Nothing happens until you approve.");
        final int epoch=generation;
        handler.postDelayed(()->{if(active&&generation==epoch&&pending==candidate&&SystemClock.elapsedRealtime()>=consentDeadline){clearProposal();status.setText("Proposal expired. Review the app again.");}},CONSENT_MS);
    }
    private void approveLaunch(){
        if(!sessionValid())return;
        AppCatalog.Candidate chosen=pending;
        if(chosen==null||SystemClock.elapsedRealtime()>=consentDeadline){clearProposal();status.setText("No current proposal. Review the app again.");return;}
        launch(chosen,rememberApp.isChecked());
    }
    private void launch(AppCatalog.Candidate chosen,boolean remember){
        if(!sessionValid()||!hasWindowFocus())return;
        Intent exact=catalog.revalidate(chosen);
        if(exact==null){clearProposal();status.setText("App changed or became unavailable. No app opened.");return;}
        if(!navigation.approve(service(),chosen))return;
        clearProposal();status.setText("Opening approved app. Session remains active in notification.");
        if(remember||chosen.same(allowedVoiceApp))allowedVoiceApp=remember?chosen:null;
        try{startActivity(exact);}catch(ActivityNotFoundException|SecurityException e){
                VoiceNavigation.revoke();allowedVoiceApp=null;
                status.setText("Android declined launcher. No app opened.");
        }
    }
    private void requestScreen(boolean follow){
        if(!sessionValid()||Build.VERSION.SDK_INT<34)return;
        SessionService svc=service();
        if(svc==null||svc.screenArmed())return;
        MediaProjectionManager m=getSystemService(MediaProjectionManager.class);
        if(m==null){status.setText("Android screen capture unavailable.");return;}
        requestFollow=follow;screenRequestId=svc.id();pendingProjection=null;clearProposal();
        try{startActivityForResult(m.createScreenCaptureIntent(),SCREEN_REQUEST);}
        catch(RuntimeException e){screenRequestId=null;status.setText("Android screen permission unavailable. No frame captured.");}
    }
    @Override protected void onActivityResult(int request,int code,Intent data){
        super.onActivityResult(request,code,data);
        if(request!=SCREEN_REQUEST)return;
        SessionService svc=service();
        if(code!=RESULT_OK||data==null||svc==null||!Objects.equals(screenRequestId,svc.id())){
            pendingProjection=null;screenRequestId=null;status.setText("Screen permission denied or session ended. No frame captured.");return;
        }
        pendingProjection=data;
        if(resumed)applyScreenPermission();
    }
    private void applyScreenPermission(){
        Intent data=pendingProjection;pendingProjection=null;
        SessionService svc=service();String id=screenRequestId;screenRequestId=null;
        if(data==null||!resumed||svc==null||!Objects.equals(id,svc.id()))return;
        if(!svc.armProjection(RESULT_OK,data,requestFollow))status.setText("Android screen permission unavailable. No frame captured.");
        syncService();
    }
    private void showFrame(){
        if(!sessionValid())return;
        SessionService svc=service();Bitmap frame=svc==null?null:svc.lastFrame();
        if(frame==null)return;
        screenFrame.setMaxHeight(Math.max(1,scroll.getHeight()/2));
        screenFrame.setScaleType(ImageView.ScaleType.FIT_CENTER);
        clearMarks.setVisibility(View.VISIBLE);markTool.setVisibility(View.VISIBLE);
        screenFrame.clear();undoMark.setVisibility(View.VISIBLE);screenFrame.setImageBitmap(frame);screenFrame.setVisibility(View.VISIBLE);
        status.setText("Tap to circle a point. Drag to draw on this still. Marks clear when you leave.");
        // The new image and controls can be below the fold after the user taps View.
        screenFrame.addOnLayoutChangeListener(new View.OnLayoutChangeListener(){
            @Override public void onLayoutChange(View v,int l,int t,int r,int b,int ol,int ot,int or,int ob){
                v.removeOnLayoutChangeListener(this);
                if(resumed&&v.isShown())scroll.scrollTo(0,Math.max(0,markTool.getTop()-8));
            }
        });
        screenFrame.post(()->{if(resumed&&screenFrame.isShown())scroll.scrollTo(0,Math.max(0,markTool.getTop()-8));});
    }
    private void requestSpeech(){
        if(!sessionValid())return;
        if(!SessionService.localSpeech(this)){status.setText("On-device speech unavailable; type your task.");return;}
        if(checkSelfPermission(Manifest.permission.RECORD_AUDIO)!=PackageManager.PERMISSION_GRANTED){
            requestedMicSession=serviceId;requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO},MIC_REQUEST);return;
        }
        listen();
    }
    @Override public void onRequestPermissionsResult(int request,String[] permissions,int[] results){
        super.onRequestPermissionsResult(request,permissions,results);
        boolean granted=results.length>0&&results[0]==PackageManager.PERMISSION_GRANTED;
        if(request==NOTIFY_REQUEST){
            if(granted){if(resumed)startSession();else pendingStart=true;}
            else renderInactive("Notification denied. Session not started.");
        }else if(request==MIC_REQUEST){
            if(granted&&Objects.equals(requestedMicSession,serviceId)&&active){
                if(resumed)listen();else startWithVoice=true;
            }else status.setText("Microphone unavailable. Tap Speak to retry.");
            requestedMicSession=null;
        }
    }
    private void listen(){
        if(!sessionValid())return;
        clearProposal();
        SessionService svc=service();
        if(svc!=null)svc.speechLanguage(languages[Math.max(0,language.getSelectedItemPosition())]);
        voiceEpoch=generation;
        if(svc==null||!svc.enableMicAndListen(followUps.isChecked())){voiceEpoch=-1;status.setText("Local microphone unavailable. Check permissions and retry.");}
    }
    @Override protected void onResume(){
        super.onResume();resumed=true;
        if(pendingStart){pendingStart=false;startSession();}
        if(pendingProjection!=null)applyScreenPermission();
        syncService();handler.removeCallbacks(poll);handler.post(poll);
    }
    @Override protected void onPause(){
        hearing.setText("");hearing.setVisibility(View.GONE);resumed=false;generation++;hideFrame();if(pending!=null)status.setText("Proposal cleared when window left foreground. Review again.");clearProposal();handler.removeCallbacks(poll);super.onPause();
    }
    @Override protected void onStop(){super.onStop();handler.removeCallbacks(poll);}
    @Override protected void onDestroy(){handler.removeCallbacksAndMessages(null);super.onDestroy();}
}
