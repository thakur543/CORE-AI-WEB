package com.coreai.launcher;

import android.accessibilityservice.AccessibilityService;
import android.content.Intent;
import android.graphics.*;
import android.os.*;
import android.view.*;
import android.view.accessibility.*;
import java.util.ArrayDeque;
import java.util.function.BooleanSupplier;
import java.util.function.Consumer;

/** Unsigned permission review only. No actions are initiated from events. */
public final class NamedNavigationService extends AccessibilityService {
    static NamedNavigationService connected;
    private final Handler main=new Handler(Looper.getMainLooper());
    private int epoch;
    private View pointer;
    private Runnable pending;
    private int changes;

    @Override protected void onServiceConnected(){connected=this;VoiceNavigation.revoke();}
    @Override public void onAccessibilityEvent(AccessibilityEvent ignored){changes++;}
    @Override public void onInterrupt(){VoiceNavigation.revoke();}
    @Override public boolean onUnbind(Intent intent){
        VoiceNavigation.revoke();connected=null;return super.onUnbind(intent);
    }
    @Override public void onDestroy(){
        clear();if(connected==this){VoiceNavigation.revoke();connected=null;}super.onDestroy();
    }
    void clear(){
        epoch++;
        if(pending!=null){main.removeCallbacks(pending);pending=null;}
        if(pointer!=null){
            try{getSystemService(WindowManager.class).removeViewImmediate(pointer);}
            catch(RuntimeException ignored){}
            pointer=null;
        }
    }
    private static final class Match {
        final AccessibilityNodeInfo node;
        final Rect bounds=new Rect();
        final int window;
        Match(AccessibilityNodeInfo n){
            node=n;window=n.getWindowId();n.getBoundsInScreen(bounds);
        }
        boolean same(Match other){
            return other!=null&&window==other.window&&node.equals(other.node)&&bounds.equals(other.bounds);
        }
    }
    private static String text(CharSequence s){return s==null?"":CommandParser.normalized(s.toString());}
    private Match find(String pkg,String name){
        if(!NavPolicy.app(pkg))return null;
        AccessibilityNodeInfo root=getRootInActiveWindow();
        if(root==null||!pkg.contentEquals(text(root.getPackageName())))return null;
        ArrayDeque<AccessibilityNodeInfo> todo=new ArrayDeque<>();
        todo.add(root);Match found=null;
        for(int budget=400;!todo.isEmpty();budget--){
            if(budget<1)return null;
            AccessibilityNodeInfo n=todo.remove();
            if(!n.isVisibleToUser())continue;
            if(!pkg.equals(text(n.getPackageName()))||n.isPassword()||n.isEditable())return null;
            String title=text(n.getText()),alt=text(n.getContentDescription());
            if(NavPolicy.sensitive(title+" "+alt+" "+n.getViewIdResourceName()))return null;
            if(n.isClickable()&&(title.equals(name)||alt.equals(name))){
                if(found!=null||!n.isEnabled()||n.isCheckable()||
                   !(title.isEmpty()||title.equals(name))||!(alt.isEmpty()||alt.equals(name))||
                   !text(n.getClassName()).matches("android[.]widget[.](?:image)?button")||
                   !n.getActionList().contains(AccessibilityNodeInfo.AccessibilityAction.ACTION_CLICK))return null;
                found=new Match(n);
                if(found.bounds.isEmpty())return null;
            }
            if(n.getChildCount()+todo.size()>budget)return null;
            for(int i=0;i<n.getChildCount();i++){
                AccessibilityNodeInfo child=n.getChild(i);if(child==null)return null;
                todo.add(child);
            }
        }
        return found;
    }

    // The arrow has no touch or keyboard input. Coordinates are for drawing only.
    private void point(Rect box){
        WindowManager wm=getSystemService(WindowManager.class);
        int size=Math.round(32*getResources().getDisplayMetrics().density);
        WindowManager.LayoutParams lp=new WindowManager.LayoutParams(size,size,
            WindowManager.LayoutParams.TYPE_ACCESSIBILITY_OVERLAY,
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE|WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE|
            WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN,PixelFormat.TRANSLUCENT);
        lp.gravity=Gravity.TOP|Gravity.LEFT;lp.x=box.centerX();lp.y=box.centerY();
        pointer=new View(this){
            @Override protected void onDraw(Canvas c){
                Paint paint=new Paint(Paint.ANTI_ALIAS_FLAG);paint.setColor(Color.rgb(48,255,193));
                Path arrow=new Path();arrow.moveTo(0,0);arrow.lineTo(size*.75f,size*.55f);
                arrow.lineTo(size*.45f,size*.55f);arrow.lineTo(size*.65f,size*.9f);
                arrow.lineTo(size*.5f,size);arrow.lineTo(size*.3f,size*.65f);arrow.lineTo(0,size*.85f);
                arrow.close();c.drawPath(arrow,paint);
            }
        };
        pointer.setImportantForAccessibility(View.IMPORTANT_FOR_ACCESSIBILITY_NO);
        wm.addView(pointer,lp);
        pointer.setTranslationX(size*.35f);pointer.setTranslationY(size*.35f);
        pointer.animate().translationX(0).translationY(0).setDuration(350).start();
    }
    void navigate(String pkg,String name,BooleanSupplier permitted,Consumer<String> reply){
        clear();
        String blocked="No click. Use one visible navigation button in the approved app, outside forms.";
        try{
            Match first=permitted.getAsBoolean()?find(pkg,name):null;
            if(first==null){reply.accept(blocked);return;}
            final int turn=epoch,baseline=changes;
            final long until=SystemClock.elapsedRealtime()+1500;
            point(first.bounds);
            pending=()->{
                if(turn!=epoch)return;
                clear();
                String result="Click interrupted. Check the active app.";
                try{
                    Match last=permitted.getAsBoolean()&&changes==baseline?find(pkg,name):null;
                    if(first.same(last)&&last.node.refresh()&&permitted.getAsBoolean()&&
                       changes==baseline&&SystemClock.elapsedRealtime()<until&&
                       last.node.performAction(AccessibilityNodeInfo.ACTION_CLICK))
                        result="Click requested on "+name+". Check the result.";
                }catch(RuntimeException ignored){}
                reply.accept(result);
            };
            main.postDelayed(pending,430);
        }catch(RuntimeException e){clear();reply.accept(blocked);}
    }
}
