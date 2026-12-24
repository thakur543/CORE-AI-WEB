package com.coreai.launcher;

import android.accessibilityservice.AccessibilityService;
import android.app.KeyguardManager;
import android.content.*;
import android.content.pm.PackageManager;
import android.graphics.*;
import android.os.*;
import android.view.*;
import android.view.accessibility.*;
import android.widget.*;
import java.util.List;

/** Separate, explicitly armed fixture-only native accessibility action panel. */
public final class FixtureActionService extends AccessibilityService {
    static volatile FixtureActionService instance;
    private static final String ONE="com.coreai.launcher.fixture.one", TWO="com.coreai.launcher.fixture.two";
    private static final String SAMPLE="CORE Live harmless sample";
    private final Handler handler=new Handler(Looper.getMainLooper());
    private AppCatalog catalog; private AppCatalog.Candidate selected;
    private long deadline;private int generation;private boolean entered;
    private WindowManager wm;private LinearLayout panel,approvalSlot;private TextView message;private Button approve;
    private Proposal pending;
    private record Snapshot(int window,String open,String note,String status,Rect opens,Rect notes){}
    private record Proposal(Snapshot state,boolean type,long expires,int epoch){}
    private final BroadcastReceiver locked=new BroadcastReceiver(){@Override public void onReceive(Context c,Intent i){stopNow();}};
    @Override protected void onServiceConnected(){
        super.onServiceConnected();instance=this;catalog=new AppCatalog(this);wm=getSystemService(WindowManager.class);
        if(Build.VERSION.SDK_INT>=33)registerReceiver(locked,new IntentFilter(Intent.ACTION_SCREEN_OFF),Context.RECEIVER_NOT_EXPORTED);
        else registerReceiver(locked,new IntentFilter(Intent.ACTION_SCREEN_OFF));
    }
    @Override public void onInterrupt(){stopNow();}
    @Override public boolean onUnbind(Intent i){stopNow();instance=null;return super.onUnbind(i);}
    @Override public void onDestroy(){stopNow();instance=null;handler.removeCallbacksAndMessages(null);try{unregisterReceiver(locked);}catch(IllegalArgumentException ignored){}super.onDestroy();}
    boolean eligible(AppCatalog.Candidate app){
        return app!=null&&(ONE.equals(app.packageName)||TWO.equals(app.packageName))&&getPackageManager().checkSignatures(getPackageName(),app.packageName)==PackageManager.SIGNATURE_MATCH;
    }
    boolean arm(AppCatalog.Candidate app,long until){
        stopNow();if(!eligible(app)||catalog.revalidate(app)==null||until<=SystemClock.elapsedRealtime())return false;
        selected=app;deadline=until;entered=false;int epoch=generation;
        handler.postDelayed(()->{if(generation==epoch&&!entered)stopNow();},15000);
        handler.postDelayed(()->{if(generation==epoch)stopNow();},Math.max(1,until-SystemClock.elapsedRealtime()));
        return true;
    }
    void stopNow(){
        selected=null;entered=false;generation++;clear();
        if(panel!=null&&wm!=null)try{wm.removeViewImmediate(panel);}catch(RuntimeException ignored){}
        panel=null;message=null;approve=null;approvalSlot=null;
    }
    private void clear(){pending=null;setApproval("No pending fixture action",false);}
    private void publish(String text){
        if(panel==null||message==null)return;
        int index=panel.indexOfChild(message);
        if(index<0)return;
        // New visible accessibility node prevents stale overlay status caches after proposal changes.
        panel.removeView(message);TextView next=new TextView(this);next.setTextColor(Color.BLACK);next.setText(text);
        panel.addView(next,index);message=next;next.sendAccessibilityEvent(AccessibilityEvent.TYPE_WINDOW_CONTENT_CHANGED);
    }
    private void setApproval(String label,boolean enabled){
        if(approvalSlot==null)return;
        approvalSlot.removeAllViews();approve=button(label,()->execute());approve.setEnabled(enabled);
        approvalSlot.addView(approve,new LinearLayout.LayoutParams(-1,-2));
        approve.sendAccessibilityEvent(AccessibilityEvent.TYPE_WINDOW_CONTENT_CHANGED);
    }
    private String rootBlock="NONE";
    private AccessibilityNodeInfo selectedRoot(){
        if(selected==null||SystemClock.elapsedRealtime()>=deadline){rootBlock="SESSION_ENDED";return null;}
        if(!eligible(selected)||catalog.revalidate(selected)==null){rootBlock="APP_IDENTITY_CHANGED";return null;}
        if(getSystemService(KeyguardManager.class).isDeviceLocked()||!getSystemService(PowerManager.class).isInteractive()){rootBlock="DEVICE_LOCKED";return null;}
        // An accessibility overlay may become the active accessibility window on touch.
        // Instead use the single focused application window, never an overlay or arbitrary background app.
        List<AccessibilityWindowInfo> windows=getWindows();AccessibilityNodeInfo chosen=null;int focusedApps=0;
        try{
            for(AccessibilityWindowInfo w:windows){
                if(w.getType()!=AccessibilityWindowInfo.TYPE_APPLICATION||!w.isFocused())continue;
                focusedApps++;
                AccessibilityNodeInfo root=w.getRoot();if(root==null)continue;
                if(selected.packageName.contentEquals(root.getPackageName())&&chosen==null)chosen=root;else root.recycle();
            }
            if(focusedApps!=1||chosen==null){
                if(chosen!=null)chosen.recycle();
                rootBlock="SELECTED_APP_NOT_FOCUSED";return null;
            }
            rootBlock="NONE";return chosen;
        }finally{for(AccessibilityWindowInfo w:windows)w.recycle();}
    }
    private boolean active(){
        AccessibilityNodeInfo root=selectedRoot();if(root==null)return false;
        root.recycle();return true;
    }
    @Override public void onAccessibilityEvent(AccessibilityEvent e){
        if(selected==null)return;
        int type=e.getEventType();if(type!=AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED&&type!=AccessibilityEvent.TYPE_WINDOWS_CHANGED)return;
        // No unrelated screen content; root package identity only is examined to stop on focus change.
        handler.post(()->{if(selected==null)return;if(active()){entered=true;if(panel==null)showPanel();}else if(entered)stopNow();});
    }
    private Button button(String text,Runnable run){Button b=new Button(this);b.setAllCaps(false);b.setText(text);b.setOnClickListener(v->run.run());return b;}
    private void showPanel(){
        if(!active())return;
        panel=new LinearLayout(this);panel.setOrientation(LinearLayout.VERTICAL);panel.setPadding(10,8,10,8);panel.setBackgroundColor(Color.rgb(235,241,255));
        TextView title=new TextView(this);title.setText("CORE Live active — FIXTURE ONLY");title.setTextColor(Color.BLACK);
        TextView identity=new TextView(this);identity.setText(selected.label+"\n"+selected.packageName);identity.setTextColor(Color.BLACK);
        message=new TextView(this);message.setTextColor(Color.BLACK);message.setText("Choose one exact approved fixture task; no AI model.");
        LinearLayout row=new LinearLayout(this);row.addView(button("Review tap Open demo",()->propose(false)),new LinearLayout.LayoutParams(0,-2,1f));row.addView(button("Review fill sample note",()->propose(true)),new LinearLayout.LayoutParams(0,-2,1f));
        approvalSlot=new LinearLayout(this);approvalSlot.setOrientation(LinearLayout.VERTICAL);
        LinearLayout controls=new LinearLayout(this);
        setApproval("No pending fixture action",false);
        controls.addView(button("Reject",()->{clear();publish("Rejected. No action taken.");}));
        controls.addView(button("Stop",()->stopNow()));
        for(View v:new View[]{title,identity,message,row,approvalSlot,controls})panel.addView(v);
        WindowManager.LayoutParams p=new WindowManager.LayoutParams(-1,-2,WindowManager.LayoutParams.TYPE_ACCESSIBILITY_OVERLAY,
          WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE|WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL,PixelFormat.TRANSLUCENT);
        p.gravity=Gravity.BOTTOM;try{wm.addView(panel,p);}catch(RuntimeException e){stopNow();}
    }
    private AccessibilityNodeInfo one(AccessibilityNodeInfo root,String id){
        if(selected==null)return null;
        List<AccessibilityNodeInfo> nodes=root.findAccessibilityNodeInfosByViewId(selected.packageName+":id/"+id);
        if(nodes.size()!=1){for(AccessibilityNodeInfo n:nodes)n.recycle();return null;}
        AccessibilityNodeInfo n=nodes.get(0);
        if(!selected.packageName.contentEquals(n.getPackageName())||!n.isVisibleToUser()||!n.isEnabled()||n.isPassword()){n.recycle();return null;}return n;
    }
    private static Rect bounds(AccessibilityNodeInfo n){Rect r=new Rect();n.getBoundsInScreen(r);return r;}
    private static String str(CharSequence s){return s==null?"":s.toString();}
    private Snapshot snapshot(){
        AccessibilityNodeInfo root=selectedRoot(),open=null,note=null,status=null;if(root==null){android.util.Log.i("COREFixtureAction","Snapshot blocked: "+rootBlock);return null;}
        try{
            if(selected==null||!selected.packageName.contentEquals(root.getPackageName()))return null;
            open=one(root,"fixture_open");note=one(root,"fixture_note");status=one(root,"fixture_status");
            if(open==null||note==null||status==null||!open.isClickable()||!note.isEditable()||!"Open demo".equals(str(open.getText()))){
                android.util.Log.i("COREFixtureAction","Snapshot blocked: FIXTURE_NODE_UNAVAILABLE open="+(open!=null)+" note="+(note!=null)+" status="+(status!=null));
                return null;}

            Rect ob=bounds(open),nb=bounds(note);if(ob.isEmpty()||nb.isEmpty())return null;
            return new Snapshot(root.getWindowId(),str(open.getText()),str(note.getText()),str(status.getText()),ob,nb);
        }finally{if(open!=null)open.recycle();if(note!=null)note.recycle();if(status!=null)status.recycle();root.recycle();}
    }
    private void propose(boolean type){
        clear();Snapshot now=snapshot();if(now==null){if(active()&&message!=null)publish("Fixture controls unavailable. No action taken.");else stopNow();return;}
        pending=new Proposal(now,type,SystemClock.elapsedRealtime()+30000,generation);
        setApproval(type?"Approve replace note: "+SAMPLE:"Approve tap Open demo",true);
        publish(type?"Replace visible note with '"+SAMPLE+"'.":"Tap the visible Open demo button.");
        Proposal captured=pending;handler.postDelayed(()->{if(pending==captured){clear();if(message!=null)publish("Proposal expired. Review again.");}},30000);
    }
    private void execute(){
        Proposal proposal=pending;clear();
        if(proposal==null||proposal.epoch()!=generation||SystemClock.elapsedRealtime()>=proposal.expires()||!proposal.state().equals(snapshot())){
            if(message!=null)publish("Screen changed or proposal expired. No action taken.");return;
        }
        AccessibilityNodeInfo root=selectedRoot(),n=null;if(root==null){stopNow();return;}
        boolean done=false;
        try{
            if(selected==null||!selected.packageName.contentEquals(root.getPackageName())||root.getWindowId()!=proposal.state().window())return;
            n=one(root,proposal.type()?"fixture_note":"fixture_open");if(n==null)return;
            if(proposal.type()){
                if(!n.isEditable()||!bounds(n).equals(proposal.state().notes()))return;
                Bundle data=new Bundle();data.putCharSequence(AccessibilityNodeInfo.ACTION_ARGUMENT_SET_TEXT_CHARSEQUENCE,SAMPLE);done=n.performAction(AccessibilityNodeInfo.ACTION_SET_TEXT,data);
            }else{
                if(!n.isClickable()||!bounds(n).equals(proposal.state().opens())||!"Open demo".equals(str(n.getText())))return;
                done=n.performAction(AccessibilityNodeInfo.ACTION_CLICK);
            }
        }finally{if(n!=null)n.recycle();root.recycle();}
        if(!done){publish("Android refused action. No further action.");return;}
        publish("Checking updated fixture...");
        int epoch=generation;handler.postDelayed(()->{
            if(epoch!=generation||selected==null)return;
            Snapshot fresh=snapshot();
            boolean verified=fresh!=null&&fresh.window()==proposal.state().window()&&(proposal.type()?SAMPLE.equals(fresh.note()):"Demo opened successfully".equals(fresh.status()));
            publish(verified?"Verified fixture result. Review another task.":"Result not verified. Inspect manually.");
        },500);
    }
}
