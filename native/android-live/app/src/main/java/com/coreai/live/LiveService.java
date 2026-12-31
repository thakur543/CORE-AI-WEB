package com.coreai.live;

import android.accessibilityservice.AccessibilityService;
import android.app.KeyguardManager;
import android.content.*;
import android.content.pm.PackageManager;
import android.graphics.Bitmap;
import android.graphics.Color;
import android.graphics.PixelFormat;
import android.graphics.Rect;
import android.hardware.HardwareBuffer;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.view.*;
import android.view.accessibility.*;
import android.widget.*;
import java.util.List;

/** Research-only native accessibility runtime. No network, arbitrary gestures or general-app control. */
public final class LiveService extends AccessibilityService {
    static volatile LiveService instance;
    static final String FIXTURE = "com.coreai.live.fixture";
    private static final String OPEN = FIXTURE+":id/fixture_open", STATUS=FIXTURE+":id/fixture_status", NOTE=FIXTURE+":id/fixture_note";
    private static final String SAMPLE = "CORE Live harmless sample";
    private final Handler handler = new Handler(Looper.getMainLooper());
    private LinearLayout panel;
    private TextView message;
    private Button approve, reject, tap, type, ask;
    private String pendingTask="";
    private LocalPlanner planner;
    private ImageView frame;
    private Bitmap preview;
    private boolean armed, entered, capturePending;
    private int epoch;
    private Proposal proposal;
    private WindowManager wm;
    private final BroadcastReceiver lockReceiver=new BroadcastReceiver(){@Override public void onReceive(Context c,Intent i){stopSession();}};
    private record Snapshot(int window, String openLabel, String status, String note, Rect openBounds, Rect noteBounds) {}
    private record Proposal(Snapshot captured, boolean write, long expires, int generation) {}
    @Override protected void onServiceConnected(){
        super.onServiceConnected();
        instance=this; wm=getSystemService(WindowManager.class);
        registerReceiver(lockReceiver,new IntentFilter(Intent.ACTION_SCREEN_OFF),Context.RECEIVER_NOT_EXPORTED);
    }
    @Override public void onInterrupt(){stopSession();}
    @Override public boolean onUnbind(Intent intent){stopSession();instance=null;return super.onUnbind(intent);}
    @Override public void onDestroy(){stopSession();instance=null;try{unregisterReceiver(lockReceiver);}catch(IllegalArgumentException ignored){} super.onDestroy();}
    void startSession(String task){
        stopSession();
        if(getPackageManager().checkSignatures(getPackageName(),FIXTURE)!=PackageManager.SIGNATURE_MATCH)return;
        pendingTask=task==null?"":task; armed=true; entered=false; int initial=epoch;
        handler.postDelayed(()->{if(armed&&epoch==initial&&!entered)stopSession();},15000);
        handler.postDelayed(()->{if(armed&&epoch==initial)stopSession();},420000);
    }
    void stopSession(){
        armed=false; entered=false; epoch++; capturePending=false; pendingTask="";
        if(planner!=null){planner.cancel();planner=null;} clearProposal();
        if(panel!=null&&wm!=null){try{wm.removeViewImmediate(panel);}catch(RuntimeException ignored){}}
        panel=null;message=null;approve=null;reject=null;tap=null;type=null;ask=null;frame=null;
    }
    @Override public void onAccessibilityEvent(AccessibilityEvent event){
        if(!armed)return;
        int kind=event.getEventType();
        if(kind!=AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED && kind!=AccessibilityEvent.TYPE_WINDOWS_CHANGED)return;
        // Outside the fixture, inspect package identity only; never process event texts or node trees.
        handler.post(()->{
            if(!armed)return;
            if(fixtureActive()){entered=true;if(panel==null)showPanel();}
            else if(entered)stopSession();
        });
    }
    private boolean signedFixture(){return getPackageManager().checkSignatures(getPackageName(),FIXTURE)==PackageManager.SIGNATURE_MATCH;}
    private boolean fixtureActive(){
        if(!armed||!signedFixture()||getSystemService(KeyguardManager.class).isDeviceLocked()||!getSystemService(android.os.PowerManager.class).isInteractive()) return false;
        AccessibilityNodeInfo root=getRootInActiveWindow();
        if(root==null)return false;
        try{return FIXTURE.contentEquals(root.getPackageName())&&root.getWindow()!=null&&root.getWindow().getType()==AccessibilityWindowInfo.TYPE_APPLICATION;}
        finally{root.recycle();}
    }
    private void showPanel(){
        if(!fixtureActive())return;
        panel=new LinearLayout(this);panel.setOrientation(LinearLayout.VERTICAL);panel.setPadding(16,8,16,8);
        panel.setBackgroundColor(Color.rgb(235,241,255));
        TextView title=new TextView(this);title.setText("CORE Live active — FIXTURE ONLY");title.setTextColor(Color.BLACK);
        message=new TextView(this);message.setTextColor(Color.BLACK);message.setText("Choose manual fixture action, or use Ask Qwen if the packaged runtime/assets and task are present.");
        LinearLayout row=new LinearLayout(this);
        tap=new Button(this); tap.setAllCaps(false);tap.setText("Capture + tap demo");tap.setOnClickListener(v->capture(false,false));row.addView(tap);
        type=new Button(this); type.setAllCaps(false);type.setText("Capture + fill note");type.setOnClickListener(v->capture(true,false));row.addView(type);
        ask=new Button(this);ask.setAllCaps(false);ask.setText("Capture + Ask Qwen");ask.setEnabled(!pendingTask.isBlank()&&ModelStore.hasFiles(this));ask.setOnClickListener(v->capture(false,true));
        frame=new ImageView(this);frame.setAdjustViewBounds(true);frame.setMaxHeight(180);frame.setVisibility(View.GONE);
        LinearLayout actionRow=new LinearLayout(this);
        approve=new Button(this); approve.setAllCaps(false);approve.setText("Approve exact action");approve.setEnabled(false);approve.setOnClickListener(v->executeApproved());actionRow.addView(approve);
        reject=new Button(this); reject.setAllCaps(false);reject.setText("Reject");reject.setOnClickListener(v->{if(capturePending){stopSession();return;}clearProposal();setMessage("Rejected. No action taken.");});actionRow.addView(reject);
        Button stop=new Button(this); stop.setAllCaps(false);stop.setText("Stop");stop.setOnClickListener(v->stopSession());actionRow.addView(stop);
        for(View child:new View[]{title,message,row,ask,frame,actionRow})panel.addView(child);
        WindowManager.LayoutParams params=new WindowManager.LayoutParams(-1,-2,WindowManager.LayoutParams.TYPE_ACCESSIBILITY_OVERLAY,
          WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE|WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL,PixelFormat.TRANSLUCENT);
        params.gravity=Gravity.BOTTOM;try{wm.addView(panel,params);}catch(RuntimeException e){stopSession();}
    }
    private void setMessage(String value){if(message!=null)message.setText(value);}
    private void clearProposal(){
        proposal=null;
        if(approve!=null)approve.setEnabled(false);
        if(frame!=null){frame.setImageDrawable(null);frame.setVisibility(View.GONE);}
        if(preview!=null){preview.recycle();preview=null;}
    }
    private AccessibilityNodeInfo one(AccessibilityNodeInfo root,String id){
        List<AccessibilityNodeInfo> items=root.findAccessibilityNodeInfosByViewId(id);
        if(items.size()!=1){for(AccessibilityNodeInfo item:items)item.recycle();return null;}
        AccessibilityNodeInfo item=items.get(0);
        if(!FIXTURE.contentEquals(item.getPackageName())||!item.isVisibleToUser()||!item.isEnabled()||item.isPassword()){
            item.recycle();return null;
        }
        return item;
    }
    private static Rect bounds(AccessibilityNodeInfo item){Rect r=new Rect();item.getBoundsInScreen(r);return r;}
    private static String str(CharSequence cs){return cs==null?"":cs.toString();}
    private Snapshot snapshot(){
        if(!fixtureActive())return null;
        AccessibilityNodeInfo root=getRootInActiveWindow(), open=null,note=null,status=null;
        if(root==null)return null;
        try{
            if(!FIXTURE.contentEquals(root.getPackageName()))return null;
            open=one(root,OPEN);note=one(root,NOTE);status=one(root,STATUS);
            if(open==null||note==null||status==null||!open.isClickable()||!note.isEditable())return null;
            Rect a=bounds(open), b=bounds(note);
            if(a.isEmpty()||b.isEmpty()||!str(open.getText()).equals("Open demo"))return null;
            return new Snapshot(root.getWindowId(),str(open.getText()),str(status.getText()),str(note.getText()),a,b);
        }finally{if(open!=null)open.recycle();if(note!=null)note.recycle();if(status!=null)status.recycle();root.recycle();}
    }
    private void capture(boolean write,boolean modelDriven){
        if(!armed||capturePending||modelDriven&&(pendingTask.isBlank()||!ModelStore.hasFiles(this)))return;
        clearProposal();Snapshot before=snapshot();
        if(before==null){stopSession();return;}
        capturePending=true;setMessage("Capturing selected test window locally…");
        if(tap!=null){tap.setEnabled(false);type.setEnabled(false);ask.setEnabled(false);}
        int generation=epoch;
        takeScreenshotOfWindow(before.window(),getMainExecutor(),new TakeScreenshotCallback(){
            @Override public void onSuccess(ScreenshotResult result){
                Bitmap image=null;HardwareBuffer buffer=result.getHardwareBuffer();
                try{
                    if(armed&&generation==epoch&&before.equals(snapshot())){
                        Bitmap hardware=Bitmap.wrapHardwareBuffer(buffer,result.getColorSpace());
                        if(hardware!=null){int w=hardware.getWidth(),h=hardware.getHeight();float scale=Math.min(1f,1024f/Math.max(w,h));
                            Bitmap scaled=Bitmap.createScaledBitmap(hardware,Math.max(1,(int)(w*scale)),Math.max(1,(int)(h*scale)),true);
                            image=scaled.copy(Bitmap.Config.ARGB_8888,false);if(scaled!=hardware)scaled.recycle();hardware.recycle();}
                    }
                }catch(RuntimeException ignored){}finally{buffer.close();}
                if(!armed||generation!=epoch){if(image!=null)image.recycle();return;}
                finishCapture();
                if(image==null||!before.equals(snapshot())){if(image!=null)image.recycle();setMessage("Capture unavailable or screen changed; capture again.");return;}
                preview=image;frame.setImageBitmap(image);frame.setVisibility(View.VISIBLE);
                if(modelDriven)askQwen(before,image);else offerProposal(before,write,false);
            }
            @Override public void onFailure(int errorCode){if(armed&&generation==epoch){finishCapture();setMessage("Android declined screenshot ("+errorCode+"). No action taken.");}}
        });
    }
    private void finishCapture(){capturePending=false;if(tap!=null){tap.setEnabled(true);type.setEnabled(true);ask.setEnabled(!pendingTask.isBlank()&&ModelStore.hasFiles(this));}}
    private void offerProposal(Snapshot before, boolean write, boolean byModel){
        if(!armed||!before.equals(snapshot())){clearProposal();setMessage("Screen changed. Capture again.");return;}
        proposal=new Proposal(before,write,SystemClock.elapsedRealtime()+30000,epoch);
        approve.setEnabled(true); String prefix=byModel?"Qwen proposed: ":"Proposed: ";
        setMessage(prefix+(write?"replace fixture note with '"+SAMPLE+"'":"tap the test app's Open demo button."));
    }
    private void askQwen(Snapshot before,Bitmap image){
        if(!armed||pendingTask.isBlank())return;
        capturePending=true; tap.setEnabled(false);type.setEnabled(false);ask.setEnabled(false);
        setMessage("Qwen analyzing selected fixture locally. This can take several minutes; Stop cancels.");
        int generation=epoch; String task=pendingTask; Bitmap copy=image.copy(Bitmap.Config.ARGB_8888,false);
        if(copy==null){finishCapture();clearProposal();setMessage("Unable to copy frame.");return;}
        LocalPlanner engine=new LocalPlanner(this);planner=engine;
        new Thread(()->{
            String result=null,category=null;
            try{result=engine.query(copy,task);}
            catch(LocalPlanner.Failure error){category=error.category;}
            catch(Exception error){category="LOCAL_IO_OR_RUNTIME";}
            finally{copy.recycle();}
            final String action=result, reason=category;
            // Non-sensitive fixed category only, never task/screenshot/model text.
            android.util.Log.i("CORELocalPlanner","Outcome: "+(reason!=null?reason:("NONE".equals(action)?"NONE":"VALID_ALLOWLIST_LABEL")));
            handler.post(()->{
                if(!armed||generation!=epoch)return;
                planner=null;finishCapture();
                if(!before.equals(snapshot())){clearProposal();setMessage("Screen changed during local inference. No action.");return;}
                if("TAP_OPEN".equals(action))offerProposal(before,false,true);
                else if("FILL_SAMPLE".equals(action))offerProposal(before,true,true);
                else{clearProposal();setMessage("NONE".equals(action)?"Qwen returned NONE. No action taken.":"Local Qwen failed: "+(reason==null?"PARSE_MISMATCH":reason)+". No action taken.");}
            });
        },"core-local-qwen").start();
    }
    private void executeApproved(){
        Proposal pending=proposal;clearProposal();
        if(pending==null||pending.generation()!=epoch||pending.expires()<SystemClock.elapsedRealtime()||!pending.captured().equals(snapshot())){
            setMessage("Expired or screen changed. No action taken.");return;
        }
        AccessibilityNodeInfo root=getRootInActiveWindow(), target=null;
        if(root==null){stopSession();return;}
        boolean success=false;
        try {
            if(!FIXTURE.contentEquals(root.getPackageName())||root.getWindowId()!=pending.captured().window())return;
            target=one(root,pending.write()?NOTE:OPEN);if(target==null)return;
            if(pending.write()){
                if(!target.isEditable()||!bounds(target).equals(pending.captured().noteBounds())) return;
                Bundle args=new Bundle();args.putCharSequence(AccessibilityNodeInfo.ACTION_ARGUMENT_SET_TEXT_CHARSEQUENCE,SAMPLE);
                success=target.performAction(AccessibilityNodeInfo.ACTION_SET_TEXT,args);
            }else{
                if(!target.isClickable()||!bounds(target).equals(pending.captured().openBounds())||!"Open demo".equals(str(target.getText())))return;
                success=target.performAction(AccessibilityNodeInfo.ACTION_CLICK);
            }
        }finally{if(target!=null)target.recycle();root.recycle();}
        if(!success){setMessage("Android declined action. No further action.");return;}
        setMessage("Action requested. Checking updated fixture…");int generation=epoch;
        handler.postDelayed(()->{
            if(!armed||generation!=epoch)return;
            Snapshot fresh=snapshot();
            boolean verified=fresh!=null&&fresh.window()==pending.captured().window()&&(pending.write()?SAMPLE.equals(fresh.note()):"Demo opened successfully".equals(fresh.status()));
            setMessage(verified?"Verified updated fixture. Choose another capture for the next step.":"Could not verify result; inspect manually. No more actions.");
        },500);
    }
}
