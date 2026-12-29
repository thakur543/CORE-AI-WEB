package com.coreai.launcher;

import android.Manifest;
import android.app.*;
import android.content.*;
import android.content.pm.PackageManager;
import android.content.pm.ServiceInfo;
import android.net.Uri;
import android.graphics.Bitmap;
import android.os.*;
import android.speech.*;
import android.text.TextUtils;
import java.util.*;

/** User-started visible foreground session. No background launch or restart. */
public final class SessionService extends Service {
    static final long SESSION_MS=300000L, SPEECH_MS=15000L;
    static final String START="com.coreai.launcher.START_SESSION",STOP="com.coreai.launcher.STOP_SESSION",LISTEN="com.coreai.launcher.LISTEN_ONCE",CAPTURE="com.coreai.launcher.CAPTURE_ONE";
    static final String TOKEN="session_token";
    static final String CHANNEL="core_live_active_session";
    static final int NOTIFICATION=4071;
    static volatile SessionService instance;
    static volatile String lastEndReason="Ready. Start a session to open an app.";
    private final Handler handler=new Handler(Looper.getMainLooper());
    private final FinalSpeechTurn speechTurn=new FinalSpeechTurn();
    private boolean active,micEnabled,speaking,registered,followUps;
    private long deadline;
    private String token,transcript,message;
    private int revision,transcriptRevision;
    private SpeechRecognizer recognizer;
    // Never use notification text, a launch proposal or saved state for partial speech.
    private String previewText;
    private String speechLanguage;
    void speechLanguage(String tag){
        if(valid()&&!speaking&&Arrays.asList("en-IN","hi-IN","te-IN","ta-IN","bn-IN","").contains(tag))
            speechLanguage=tag;
    }
    String preview(){return speaking?previewText:null;}
    void cancelTurn(){
        if(!active||(!speaking&&!followUps))return;
        VoiceNavigation.revoke();followUps=false;silence();stopSpeech();publish("Listening stopped. No new task.");
    }
    boolean microphoneReady(){return micEnabled;}
    void showGrant(){if(valid())refreshNotification();}
    boolean handsFree(){return followUps;}
    private static final String MUTE="com.coreai.launcher.MUTE";
    private static final String READ="com.coreai.launcher.READ",END_VIEW="com.coreai.launcher.END_VIEW";
    private final LiveAnswers answers=new LiveAnswers();
    private LiveReading reader;
    private android.speech.tts.TextToSpeech speechOut;
    private long answerEpoch;
    private OneFrameProjection projection;
    private Bitmap latestFrame;
    private boolean capturePending;
    private int frameRevision;
    private final BroadcastReceiver locked=new BroadcastReceiver(){
        @Override public void onReceive(Context c,Intent i){if(active)end("Device locked. Session stopped.");}
    };
    private final Runnable guard=new Runnable(){
        @Override public void run(){if(valid())handler.postDelayed(this,250);}
    };

    static boolean localSpeech(Context c){
        try{return Build.VERSION.SDK_INT>=31&&SpeechRecognizer.isOnDeviceRecognitionAvailable(c);}
        catch(RuntimeException e){return false;}
    }
    static boolean notificationAllowed(Context c){
        if(Build.VERSION.SDK_INT>=33&&c.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)!=PackageManager.PERMISSION_GRANTED)return false;
        NotificationManager n=c.getSystemService(NotificationManager.class);
        if(n==null||!n.areNotificationsEnabled())return false;
        NotificationChannel channel=n.getNotificationChannel(CHANNEL);
        return channel==null||channel.getImportance()!=NotificationManager.IMPORTANCE_NONE;
    }
    static boolean unlocked(Context c){
        KeyguardManager k=c.getSystemService(KeyguardManager.class);PowerManager p=c.getSystemService(PowerManager.class);
        return k!=null&&p!=null&&p.isInteractive()&&!k.isDeviceLocked();
    }
    @Override public void onCreate(){
        super.onCreate();instance=this;
        NotificationManager n=getSystemService(NotificationManager.class);
        if(n!=null){NotificationChannel ch=new NotificationChannel(CHANNEL,"CORE Live active session",NotificationManager.IMPORTANCE_LOW);ch.setDescription("Visible timed local session with Stop action");n.createNotificationChannel(ch);}
        IntentFilter f=new IntentFilter(Intent.ACTION_SCREEN_OFF);
        if(Build.VERSION.SDK_INT>=33)registerReceiver(locked,f,Context.RECEIVER_NOT_EXPORTED);else registerReceiver(locked,f);
        registered=true;
    }
    @Override public int onStartCommand(Intent intent,int flags,int startId){
        if(intent==null){stopSelf();return START_NOT_STICKY;}
        String action=intent.getAction();
        if(START.equals(action)){
            if(active)return START_NOT_STICKY; // never reset/extend a running deadline
            if(!notificationAllowed(this)||!unlocked(this)){lastEndReason="Notification permission or unlocked display required. Session not started.";stopSelf();return START_NOT_STICKY;}
            token=UUID.randomUUID().toString();deadline=SystemClock.elapsedRealtime()+SESSION_MS;
            active=true;speechLanguage=null;micEnabled=false;transcript=null;transcriptRevision=0;revision=0;latestFrame=null;frameRevision=0;capturePending=false;
            message=localSpeech(this)?"Session active. Type or speak Open <app name>.":"Session active. On-device speech unavailable; type Open <app name>.";
            try{foreground(false);}catch(RuntimeException e){end("Android refused foreground session. Nothing started.");return START_NOT_STICKY;}
            handler.post(guard);
        }else if(active&&token!=null&&token.equals(intent.getStringExtra(TOKEN))){
            if(STOP.equals(action))end("Stopped. No app opened.");
            else if(MUTE.equals(action)&&valid())cancelTurn();
            else if(LISTEN.equals(action)&&valid()&&micEnabled&&!followUps)listen();
            else if(CAPTURE.equals(action)&&valid()&&!following())captureOne();
            else if(READ.equals(action)&&valid()&&following()&&!speaking){
                OneFrameProjection session=projection;
                publish("Close the shade. Reading your screen in 4 seconds.");
                handler.postDelayed(()->{if(valid()&&session==projection&&following()&&!followUps&&!speaking)answer("read my screen",true);},4000);
            }
            else if(END_VIEW.equals(action)&&valid()&&following())endFollow();
        }else if(!active)stopSelf(); // stale notification cannot start a session
        return START_NOT_STICKY;
    }
    private PendingIntent action(String name,int request){
        Intent i=new Intent(this,SessionService.class).setAction(name).putExtra(TOKEN,token);
        i.setData(Uri.parse("corelive://session/"+token+"/"+request));
        return PendingIntent.getService(this,request,i,PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT);
    }
    private Notification notification(){
        Intent open=new Intent(this,MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK|Intent.FLAG_ACTIVITY_CLEAR_TOP|Intent.FLAG_ACTIVITY_SINGLE_TOP);
        PendingIntent openUi=PendingIntent.getActivity(this,1,open,PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT);
        String text=followUps?(following()?"Screen on · hands-free questions":"Hands-free questions · mic enabled"):following()?(speaking?"Screen on · listening on device":"Screen on · local reading · tap Stop to end"):speaking?"Listening on-device · Stop anytime":capturePending?"One frame in 3 seconds · close shade":projection!=null?"OS screen permission · capture one frame":latestFrame!=null?"Local frame ready · open to view":transcript!=null?"Local task ready · open to review":micEnabled?"Microphone ready · listen only on request":"Microphone off · open to review tasks";
        if(VoiceNavigation.enabled(this))text="Named voice navigation on · "+text;
        Notification.Builder b=new Notification.Builder(this,CHANNEL).setSmallIcon(android.R.drawable.ic_dialog_info)
            .setContentTitle("CORE Live active · 5-minute session").setContentText(text).setContentIntent(openUi)
            .setOngoing(true).setOnlyAlertOnce(true).setVisibility(Notification.VISIBILITY_PRIVATE).setCategory(Notification.CATEGORY_SERVICE)
            .addAction(new Notification.Action.Builder(android.R.drawable.ic_menu_close_clear_cancel,"Stop",action(STOP,2)).build());
        if(followUps)b.addAction(new Notification.Action.Builder(android.R.drawable.ic_btn_speak_now,"Mute",action(MUTE,7)).build());
        if(micEnabled&&!followUps&&!speaking&&!capturePending)b.addAction(new Notification.Action.Builder(android.R.drawable.ic_btn_speak_now,"Listen once locally",action(LISTEN,3)).build());
        if(following()&&!followUps&&!speaking)b.addAction(new Notification.Action.Builder(android.R.drawable.ic_menu_view,"Read aloud",action(READ,5)).build());
        if(following()&&!micEnabled)b.addAction(new Notification.Action.Builder(android.R.drawable.ic_menu_close_clear_cancel,"End screen",action(END_VIEW,6)).build());
        if(projection!=null&&!following()&&!capturePending&&!speaking)b.addAction(new Notification.Action.Builder(android.R.drawable.ic_menu_camera,"Capture one frame",action(CAPTURE,4)).build());
        if(Build.VERSION.SDK_INT>=31)b.setForegroundServiceBehavior(Notification.FOREGROUND_SERVICE_IMMEDIATE);
        return b.build();
    }
    private void foreground(boolean microphone){foreground(microphone,projection!=null);}
    private void foreground(boolean microphone,boolean screen){
        Notification n=notification();
        if(Build.VERSION.SDK_INT>=34){
            int type=ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE;
            if(microphone)type|=ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE;
            if(screen)type|=ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PROJECTION;
            startForeground(NOTIFICATION,n,type);
        }else if(Build.VERSION.SDK_INT>=30&&microphone)startForeground(NOTIFICATION,n,ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE);
        else startForeground(NOTIFICATION,n);
    }
    private void publish(String text){
        message=text;revision++;refreshNotification();
    }
    private void refreshNotification(){
        NotificationManager n=getSystemService(NotificationManager.class);
        if(active&&n!=null)try{n.notify(NOTIFICATION,notification());}catch(RuntimeException e){end("Notification unavailable. Session stopped.");}
    }
    boolean valid(){
        if(!active)return false;
        if(SystemClock.elapsedRealtime()>=deadline){end("Session expired. No app opened.");return false;}
        if(!unlocked(this)){end("Device locked. Session stopped.");return false;}
        if(!notificationAllowed(this)){end("Notification permission revoked. Session stopped.");return false;}
        if(micEnabled&&checkSelfPermission(Manifest.permission.RECORD_AUDIO)!=PackageManager.PERMISSION_GRANTED){end("Microphone permission revoked. Session stopped.");return false;}
        return true;
    }
    String id(){return token;}
    long until(){return deadline;}
    int revision(){return revision;}
    int transcriptRevision(){return transcriptRevision;}
    String message(){return message;}
    String takeTranscript(int seen){
        if(!valid()||transcriptRevision==seen)return null;
        String t=transcript;transcript=null;
        if(t!=null)publish("Voice command ready. Open CORE Live to check the app.");
        return t;
    }
    boolean microphoneEnabled(){return micEnabled;}
    boolean listening(){return speaking;}
    /** Called only by a visibly resumed Activity after explicit user microphone permission. */
    boolean enableMicAndListen(){return enableMicAndListen(false);}
    boolean enableMicAndListen(boolean again){
        if(!valid()||!localSpeech(this)||checkSelfPermission(Manifest.permission.RECORD_AUDIO)!=PackageManager.PERMISSION_GRANTED)return false;
        if(!micEnabled){
            try{foreground(true);micEnabled=true;}
            catch(RuntimeException e){publish("Android refused microphone access. Type your task.");return false;}
        }
        if(capturePending||speaking)return false;
        followUps=again;
        listen();return speaking;
    }
    private void listen(){
        if(!valid()||!micEnabled||speaking||capturePending||!localSpeech(this)){followUps=false;return;}
        silence();stopSpeech();transcript=null;speaking=true;int epoch=speechTurn.begin();
        try{
            recognizer=SpeechRecognizer.createOnDeviceSpeechRecognizer(this);
            recognizer.setRecognitionListener(new RecognitionListener(){
                private boolean current(){return active&&speaking&&speechTurn.valid(epoch,SystemClock.elapsedRealtime(),deadline);}
                public void onReadyForSpeech(Bundle b){if(current())publish("Listening on-device. Ask a question or say Open and an app name.");}
                public void onBeginningOfSpeech(){}public void onRmsChanged(float f){}public void onBufferReceived(byte[] b){}
                public void onEndOfSpeech(){}public void onPartialResults(Bundle b){
                    if(!current()||b==null)return;
                    ArrayList<String> values=b.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
                    String first=values==null||values.isEmpty()?null:values.get(0);
                    previewText=speechTurn.preview(epoch,first,SystemClock.elapsedRealtime(),deadline);
                }public void onEvent(int t,Bundle b){}
                public void onError(int e){if(current()){
                    followUps=false;stopSpeech();
                    if(valid())publish("Could not hear a command. Check the local speech language and retry.");
                }}
                public void onResults(Bundle results){if(current()){
                    ArrayList<String> values=results.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
                    String text=speechTurn.finish(epoch,values==null||values.isEmpty()?null:values.get(0),SystemClock.elapsedRealtime(),deadline);
                    stopSpeech();
                    if(!valid())return;
                    if(text==null){followUps=false;publish("No final command. Tap Speak to retry.");return;}
                    if(CommandParser.stop(CommandParser.spoken(text))){end("Voice stopped the session. No app opened.");return;}
                    String command=CommandParser.spoken(text);
                    if("mute".equals(command)||"pause microphone".equals(command)){
                        VoiceNavigation.revoke();followUps=false;publish("Microphone paused.");return;
                    }
                    if(VoiceNavigation.onFinal(SessionService.this,command,result->{
                        if(valid()){publish(result);say(result);}
                    })){answers.forgetPair();return;}
                    if(answer(command,true))return;
                    followUps=false;
                    transcript=text;transcriptRevision++;publish("Voice command ready. Open CORE Live to check the app.");
                }}
            });
            Intent i=new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH)
                .putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL,RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
                .putExtra(RecognizerIntent.EXTRA_PREFER_OFFLINE,true).putExtra(RecognizerIntent.EXTRA_MAX_RESULTS,1)
                .putExtra(RecognizerIntent.EXTRA_LANGUAGE,TextUtils.isEmpty(speechLanguage)?Locale.getDefault().toLanguageTag():speechLanguage)
                .putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS,true);
            recognizer.startListening(i);publish("Starting on-device microphone…");
            handler.postDelayed(()->{if(active&&speaking&&speechTurn.valid(epoch,SystemClock.elapsedRealtime(),deadline)){followUps=false;stopSpeech();publish("Listening timed out. Type your task.");}},SPEECH_MS);
        }catch(RuntimeException e){followUps=false;stopSpeech();publish("On-device speech unavailable. Type your task.");}
    }
    private void silence(){
        answerEpoch++;
        android.speech.tts.TextToSpeech prior=speechOut;speechOut=null;
        if(prior!=null){
            try{prior.stop();}catch(RuntimeException ignored){}
            try{prior.shutdown();}catch(RuntimeException ignored){}
        }
    }
    // A new 15-second question turn needs opt-in, successful offline playback and
    // the same active session. Never reopen the mic on silence, a failed turn or Stop.
    private void replied(long turn,boolean played){
        if(turn!=answerEpoch||!valid())return;
        if(!played){followUps=false;silence();refreshNotification();return;}
        if(followUps&&!speaking&&micEnabled)listen();
        else silence();
    }
    private void say(String text){
        silence();
        final long turn=answerEpoch;
        try{
            speechOut=new android.speech.tts.TextToSpeech(this,status->handler.post(()->{
                if(answerEpoch!=turn||speechOut==null||!valid()||speaking)return;
                if(status!=android.speech.tts.TextToSpeech.SUCCESS){replied(turn,false);return;}
                try{
                    Set<android.speech.tts.Voice> voices=speechOut.getVoices();
                    if(voices==null){replied(turn,false);return;}
                    for(android.speech.tts.Voice v:voices){
                        if(v.isNetworkConnectionRequired()||!"en".equals(v.getLocale().getLanguage())
                            ||speechOut.setVoice(v)!=android.speech.tts.TextToSpeech.SUCCESS)continue;
                        speechOut.setOnUtteranceProgressListener(new android.speech.tts.UtteranceProgressListener(){
                            public void onStart(String id){}
                            public void onDone(String id){handler.postDelayed(()->replied(turn,true),350);}
                            public void onError(String id){handler.post(()->replied(turn,false));}
                        });
                        if(speechOut.speak(text.substring(0,Math.min(400,text.length())),
                            android.speech.tts.TextToSpeech.QUEUE_FLUSH,null,"core-live")==android.speech.tts.TextToSpeech.SUCCESS)return;
                        break;
                    }
                }catch(RuntimeException unavailable){/* text stays available in the activity */}
                replied(turn,false);
            }));
            handler.postDelayed(()->{if(turn==answerEpoch)replied(turn,false);},45000);
        }catch(RuntimeException unavailable){replied(turn,false);}
    }
    boolean answer(String command,boolean speak){
        if(command==null||!valid()||CommandParser.target(command)!=null){
            answers.forgetPair();return false;
        }
        if(following()&&command.matches("stop sharing|end screen|stop watching")){
            endFollow();return true;
        }
        String response=answers.read(command,following(),reader!=null&&reader.updating());
        if(response==null)response=LiveAnswers.basic(command);
        if(response==null)response=answers.lookup(this,command);
        if(response==null&&command.matches("^(?:tap|click|press|scroll) .+"))
            response="This launcher cannot tap in other apps. Use Android Voice Access for that control.";
        if(response==null&&command.matches("^(?:why|how|what|where|when|who|explain|tell me|which|is|do|can) .+"))
            response="I don’t have a verified local answer. Try the public topic in CORE Live on the web.";
        if(response==null)return false;
        publish(response);
        if(speak&&active)say(response);
        return true;
    }
    boolean following(){return reader!=null;}
    void endFollow(){
        if(!following())return;
        clearProjection();
        if(valid()){
            try{foreground(micEnabled,false);publish("Screen reading off. Local screen text cleared.");}
            catch(RuntimeException e){end("Android ended screen sharing.");}
        }
    }
    boolean screenArmed(){return projection!=null&&projection.armed();}
    boolean screenCapturePending(){return capturePending;}
    Bitmap lastFrame(){return valid()?latestFrame:null;}
    int frameRevision(){return frameRevision;}
    /** Only a visibly resumed Activity may pass the fresh Android OS consent result. */
    boolean armProjection(int code,Intent data,boolean follow){
        if(Build.VERSION.SDK_INT<34||!valid()||projection!=null||capturePending||code!=Activity.RESULT_OK||data==null)return false;
        latestFrame=null;frameRevision++;
        OneFrameProjection p=new OneFrameProjection(this,handler,new OneFrameProjection.Result(){
            public void frame(Bitmap bitmap){
                if(!valid()||projection==null){bitmap.recycle();return;}
                if(reader!=null){reader.submit(bitmap);return;}
                projection=null;capturePending=false;latestFrame=bitmap;frameRevision++;
                try{foreground(micEnabled,false);}catch(RuntimeException e){end("Screen capture service ended by Android.");return;}
                publish("One local screen frame captured. Open to view. No AI analysis.");
            }
            public void failed(){
                if(following()){endFollow();return;}
                projection=null;capturePending=false;
                if(valid()){try{foreground(micEnabled,false);}catch(RuntimeException e){end("Screen capture service ended by Android.");return;}publish("Screen frame unavailable. Ask for fresh permission to retry.");}
            }
            public void revoked(){projection=null;capturePending=false;latestFrame=null;end("Screen permission revoked. Session stopped.");}
        });
        try{
            // Build the first foreground notification with the capture action already
            // present. Android can coalesce the immediate notify() after startForeground.
            // The main looper serializes intent handling with the OS consent result.
            projection=p;
            if(follow)reader=new LiveReading(this,handler,text->{
                if(!valid()||reader==null)return;
                if(text==null){endFollow();return;}
                answers.update(text);
            });
            foreground(micEnabled,true);
            if(!p.arm(code,data))throw new IllegalStateException("Projection permission unavailable");
            if(follow){
                if(!p.follow()){clearProjection();return false;}
                publish("Following the shared view locally. Switch apps, then use Read aloud or Listen once in the notification.");
                return true;
            }
            // Refresh after the foreground transition, only for this live grant.
            handler.postDelayed(()->{
                if(projection==p&&p.armed()&&!capturePending&&valid())refreshNotification();
            },1200);
            publish("Screen permission granted. Switch to your chosen app, then tap Capture one frame in the notification.");
            return true;
        }catch(RuntimeException e){
            clearProjection();
            try{foreground(micEnabled,false);}catch(RuntimeException failed){end("Android refused screen capture service.");return false;}
            publish("Android refused screen permission. No frame captured.");return false;
        }
    }
    private void captureOne(){
        if(!valid()||!screenArmed()||capturePending||speaking)return;
        final OneFrameProjection p=projection;capturePending=true;publish("One frame in 3 seconds. Close the notification shade.");
        android.util.Log.i("COREProjection","Explicit notification frame request accepted");
        handler.postDelayed(()->{if(valid()&&projection==p&&capturePending)p.capture();},2800);
    }
    private void clearProjection(){
        followUps=false;silence();answers.clear();
        if(reader!=null){reader.close();reader=null;}
        OneFrameProjection p=projection;projection=null;capturePending=false;latestFrame=null;frameRevision++;
        if(p!=null)p.stop();
    }
    private void stopSpeech(){
        speaking=false;previewText=null;speechTurn.cancel();
        if(recognizer!=null){try{recognizer.cancel();recognizer.destroy();}catch(RuntimeException ignored){}recognizer=null;}
    }
    void end(String reason){
        if(!active){stopSelf();return;}
        VoiceNavigation.revoke();active=false;token=null;transcript=null;message=null;micEnabled=false;stopSpeech();clearProjection();handler.removeCallbacksAndMessages(null);
        lastEndReason=reason;
        stopForeground(STOP_FOREGROUND_REMOVE);stopSelf();
    }
    @Override public void onTaskRemoved(Intent rootIntent){super.onTaskRemoved(rootIntent);/* no restart; current visible service may finish its bounded session */}
    @Override public android.os.IBinder onBind(Intent i){return null;}
    @Override public void onDestroy(){
        if(active){active=false;lastEndReason="Android ended CORE Live session.";}
        transcript=null;micEnabled=false;stopSpeech();clearProjection();handler.removeCallbacksAndMessages(null);
        if(registered)try{unregisterReceiver(locked);}catch(IllegalArgumentException ignored){}
        if(instance==this){VoiceNavigation.revoke();instance=null;}stopForeground(STOP_FOREGROUND_REMOVE);super.onDestroy();
    }
}
