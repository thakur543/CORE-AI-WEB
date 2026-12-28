package com.coreai.launcher;

import android.Manifest;
import android.content.*;
import android.content.pm.PackageManager;
import android.os.SystemClock;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;
import androidx.test.uiautomator.*;
import org.junit.Test;
import org.junit.runner.RunWith;
import java.lang.reflect.Field;
import java.util.concurrent.atomic.*;
import java.util.regex.Pattern;
import static org.junit.Assert.*;

@RunWith(AndroidJUnit4.class)
public class ForegroundSessionTest {
    private UiDevice dev;private Context ctx;
    private static final String TITLE="CORE Live — Android app launcher",NOTIFY="CORE Live active · 5-minute session";
    private void main(Runnable r){InstrumentationRegistry.getInstrumentation().runOnMainSync(r);}
    private boolean active(){AtomicBoolean x=new AtomicBoolean();main(()->{SessionService s=SessionService.instance;x.set(s!=null&&s.valid());});return x.get();}
    private String id(){AtomicReference<String> x=new AtomicReference<>();main(()->{SessionService s=SessionService.instance;if(s!=null)x.set(s.id());});return x.get();}
    private long deadline(){AtomicLong x=new AtomicLong();main(()->{SessionService s=SessionService.instance;if(s!=null)x.set(s.until());});return x.get();}
    private void waitState(boolean state){for(int i=0;i<80;i++){if(active()==state)return;SystemClock.sleep(100);}fail("Foreground session active="+active()+" expected "+state);}
    private UiObject2 find(String text){UiObject2 b=dev.wait(Until.findObject(By.text(text)),1500);if(b==null){try{new UiScrollable(new UiSelector().scrollable(true)).scrollIntoView(new UiSelector().text(text));}catch(Exception ignored){}b=dev.wait(Until.findObject(By.text(text)),10000);}assertNotNull(text,b);return b;}
    private void click(String text){find(text);UiObject2 b=dev.wait(Until.findObject(By.text(text).enabled(true)),10000);assertNotNull("Enabled control: "+text,b);b.click();}
    private void reopen(){
        Intent i=ctx.getPackageManager().getLaunchIntentForPackage(ctx.getPackageName());assertNotNull(i);
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK|Intent.FLAG_ACTIVITY_CLEAR_TASK);ctx.startActivity(i);find(TITLE);
    }
    private boolean posted(){
        android.app.NotificationManager n=ctx.getSystemService(android.app.NotificationManager.class);
        if(n==null)return false;
        for(android.service.notification.StatusBarNotification sbn:n.getActiveNotifications()){
            android.app.Notification q=sbn.getNotification();
            if(sbn.getId()==SessionService.NOTIFICATION&&(q.flags&android.app.Notification.FLAG_ONGOING_EVENT)!=0
                &&NOTIFY.contentEquals(q.extras.getCharSequence(android.app.Notification.EXTRA_TITLE)))return true;
        }
        return false;
    }
    private void notification(){
        for(int i=0;i<30&&!posted();i++)SystemClock.sleep(100);
        assertTrue("Android NotificationManager confirms actual ongoing CORE Live notification",posted());
        dev.openNotification();
        UiObject2 title=dev.wait(Until.findObject(By.text(NOTIFY)),6000);
        if(title==null){
            // Normal system shade interaction can race with the Home animation in the emulator.
            dev.pressBack();SystemClock.sleep(500);dev.openNotification();
            title=dev.wait(Until.findObject(By.text(NOTIFY)),6000);
        }
        if(title==null)try{new UiScrollable(new UiSelector().scrollable(true)).scrollIntoView(new UiSelector().text(NOTIFY));title=dev.wait(Until.findObject(By.text(NOTIFY)),5000);}catch(Exception ignored){}
        assertNotNull("Visible foreground notification",title);
    }
    private void stopFromNotification(){
        notification();
        UiObject2 stop=dev.wait(Until.findObject(By.text("Stop")),2000);
        if(stop==null){
            UiObject2 title=find(NOTIFY);android.graphics.Rect r=title.getVisibleBounds();
            dev.swipe(r.centerX(),r.centerY(),r.centerX(),Math.min(dev.getDisplayHeight()-20,r.centerY()+300),20);
            stop=dev.wait(Until.findObject(By.text("Stop")),5000);
        }
        assertNotNull("Notification Stop action visible",stop);stop.click();waitState(false);
        assertTrue(dev.wait(Until.gone(By.text(NOTIFY)),8000));SystemClock.sleep(800);assertFalse(active());
        dev.pressBack();
    }
    @Test public void notificationPermissionAndPersistentBoundedSession() throws Exception {
        dev=UiDevice.getInstance(InstrumentationRegistry.getInstrumentation());ctx=InstrumentationRegistry.getInstrumentation().getTargetContext();reopen();
        if(active()){click("Stop session");waitState(false);}
        if(ctx.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)!=PackageManager.PERMISSION_GRANTED){
            click("Start 5-minute session");
            UiObject2 deny=dev.wait(Until.findObject(By.text(Pattern.compile("Don.t allow",Pattern.CASE_INSENSITIVE))),8000);
            assertNotNull("Real Android notification permission prompt",deny);deny.click();waitState(false);
            assertFalse("Denied notification permission cannot start hidden session",active());
            SystemClock.sleep(350);
            click("Start 5-minute session");
            UiObject2 allow=dev.wait(Until.findObject(By.text("Allow")),8000);assertNotNull("Second explicit notification permission",allow);allow.click();
        }else click("Start 5-minute session");
        waitState(true);String token=id();long until=deadline();
        long remaining=until-SystemClock.elapsedRealtime();assertTrue(remaining>290000&&remaining<=300000);
        assertFalse("No microphone permission at start",ctx.checkSelfPermission(Manifest.permission.RECORD_AUDIO)==PackageManager.PERMISSION_GRANTED);
        AtomicBoolean enabled=new AtomicBoolean(true);
        main(()->enabled.set(SessionService.instance.enableMicAndListen()));
        assertFalse("Missing microphone permission must refuse recognition",enabled.get());
        main(()->assertFalse(SessionService.instance.microphoneEnabled()));
        android.util.Log.i("COREForegroundTest","PASS real notification permission; microphone not granted cannot start; 300-second deadline");
        dev.pressHome();SystemClock.sleep(500);assertTrue(active());assertEquals(token,id());assertEquals(until,deadline());
        notification();find(NOTIFY).click();find(TITLE);assertEquals(token,id());
        click("Close window (keep session)");SystemClock.sleep(500);
        assertTrue(active());assertEquals(token,id());assertEquals(until,deadline());
        android.util.Log.i("COREForegroundTest","PASS foreground notification persists after Home and explicit Activity finish; same deadline");
        stopFromNotification();android.util.Log.i("COREForegroundTest","PASS actual notification Stop and no automatic restart");
        reopen();click("Start 5-minute session");waitState(true);
        // Synchronize the visible Activity with the service before shortening the test clock.
        assertNotNull("Session controls became active",dev.wait(Until.findObject(By.text("Type instead").enabled(true)),10000));
        main(()->{
            SessionService s=SessionService.instance;
            assertFalse(s.enableMicAndListen(true));assertFalse(s.handsFree());
        });
        // Accelerate only the test clock boundary; production deadline remains exactly 300000ms.
        main(()->{try{Field f=SessionService.class.getDeclaredField("deadline");f.setAccessible(true);f.setLong(SessionService.instance,SystemClock.elapsedRealtime()+150);}catch(Exception e){throw new AssertionError(e);}});
        waitState(false);find("Session expired. No app opened.");
        assertFalse(active());android.util.Log.i("COREForegroundTest","PASS real service timer expiry (accelerated deadline test)");
        click("Start 5-minute session");waitState(true);dev.sleep();waitState(false);dev.wakeUp();dev.pressMenu();
        if(!SessionService.unlocked(ctx))dev.swipe(dev.getDisplayWidth()/2,dev.getDisplayHeight()*4/5,dev.getDisplayWidth()/2,dev.getDisplayHeight()/4,20);
        SystemClock.sleep(500);assertFalse(active());android.util.Log.i("COREForegroundTest","PASS real Android screen-off stops service; no restart");
    }
}
