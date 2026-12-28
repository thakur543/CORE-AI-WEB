package com.coreai.launcher;

import android.Manifest;
import android.content.*;
import android.content.pm.PackageManager;
import android.graphics.Bitmap;
import android.os.SystemClock;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;
import androidx.test.uiautomator.*;
import org.junit.Test;
import org.junit.runner.RunWith;
import java.io.ByteArrayOutputStream;
import java.util.concurrent.atomic.*;
import java.util.regex.Pattern;
import static org.junit.Assert.*;

@RunWith(AndroidJUnit4.class)
public class MediaProjectionTest {
    private UiDevice dev;private Context ctx;
    private static final String TITLE="CORE Live — Android app launcher",NOTIFY="CORE Live active · 5-minute session";
    private void main(Runnable r){InstrumentationRegistry.getInstrumentation().runOnMainSync(r);}
    private String visible(){try{ByteArrayOutputStream b=new ByteArrayOutputStream();dev.dumpWindowHierarchy(b);return b.toString("UTF-8");}catch(Exception e){return "(hierarchy unavailable)";}}
    private UiObject2 find(String text){UiObject2 b=dev.wait(Until.findObject(By.text(text)),1500);if(b==null){try{new UiScrollable(new UiSelector().scrollable(true)).scrollIntoView(new UiSelector().text(text));}catch(Exception ignored){}b=dev.wait(Until.findObject(By.text(text)),7000);}assertNotNull(text+" / "+visible(),b);return b;}
    private void click(String text){
        find(text);
        UiObject2 b=dev.wait(Until.findObject(By.text(text).enabled(true)),10000);
        assertNotNull("Enabled control: "+text+" / "+visible(),b);b.click();
    }
    private UiObject2 match(String expression){return dev.wait(Until.findObject(By.text(Pattern.compile(expression,Pattern.CASE_INSENSITIVE))),8000);}
    private boolean armed(){AtomicBoolean x=new AtomicBoolean();main(()->{SessionService s=SessionService.instance;x.set(s!=null&&s.screenArmed());});return x.get();}
    private boolean pending(){AtomicBoolean x=new AtomicBoolean();main(()->{SessionService s=SessionService.instance;x.set(s!=null&&s.screenCapturePending());});return x.get();}
    private Bitmap frame(){AtomicReference<Bitmap> x=new AtomicReference<>();main(()->{SessionService s=SessionService.instance;if(s!=null)x.set(s.lastFrame());});return x.get();}
    private void waitArmed(boolean yes){for(int i=0;i<100;i++){if(armed()==yes)return;SystemClock.sleep(100);}fail("Projection armed="+armed()+" expected "+yes+" / "+visible());}
    private void notification(){dev.openNotification();find(NOTIFY);}
    private void expand(){UiObject2 title=find(NOTIFY);android.graphics.Rect r=title.getVisibleBounds();dev.swipe(r.centerX(),r.centerY(),r.centerX(),Math.min(dev.getDisplayHeight()-20,r.centerY()+300),20);}
    private void begin(){
        dev=UiDevice.getInstance(InstrumentationRegistry.getInstrumentation());ctx=InstrumentationRegistry.getInstrumentation().getTargetContext();
        Intent i=ctx.getPackageManager().getLaunchIntentForPackage(ctx.getPackageName());i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK|Intent.FLAG_ACTIVITY_CLEAR_TASK);ctx.startActivity(i);find(TITLE);
        if(!find("Start 5-minute session").isEnabled())click("Stop session");
        click("Start 5-minute session");
        if(ctx.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)!=PackageManager.PERMISSION_GRANTED)click("Allow");
    }
    private void shareEntireScreen(){
        UiObject2 choice=dev.wait(Until.findObject(By.text(Pattern.compile("A single app|Single app|Share one app",Pattern.CASE_INSENSITIVE))),2500);
        if(choice!=null){
            choice.click();UiObject2 entire=match("Entire screen|Whole screen|Share entire screen");assertNotNull("OS entire-screen choice / "+visible(),entire);entire.click();
        }
        UiObject2 start=match("Start now|Start recording|Start sharing|Share screen|Share");assertNotNull("OS consent confirmation / "+visible(),start);start.click();waitArmed(true);assertNull(frame());
    }
    private void waitForRead(String phrase){
        AtomicReference<String> answer=new AtomicReference<>("");
        for(int i=0;i<65;i++){
            main(()->{
                SessionService s=SessionService.instance;
                assertTrue(s!=null&&s.following());
                assertTrue(s.answer("what do you see",false));
                answer.set(s.message());
            });
            if(answer.get().toLowerCase(java.util.Locale.ROOT).contains(phrase))return;
            SystemClock.sleep(400);
        }
        fail("Shared fixture did not produce expected text "+phrase+" / "+answer.get());
    }
    @Test public void followAcrossAppsUntilStopped() throws Exception {
        begin();
        click("Follow screen");
        UiObject2 confirm=match("Choose screen");assertNotNull("Missing scope disclosure",confirm);confirm.click();
        shareEntireScreen();
        // The fixture has its own process. Only UiAutomator in the test harness taps it.
        click("Type instead");
        dev.wait(Until.findObject(By.desc("CORE Live launch task").enabled(true)),8000).setText("Open Sunflower Workbench");
        click("Review installed app");click("Approve opening this app");find("Sunflower fixture is open");
        waitForRead("sunflower");
        click("Open demo");find("Demo opened successfully");
        waitForRead("successfully");
        dev.pressHome();SystemClock.sleep(3500);waitArmed(true);
        main(()->{
            SessionService service=SessionService.instance;
            assertNotNull(service);assertTrue(service.following());
            assertTrue(service.answer("what is 21 plus 36",false));
            assertEquals("57",service.message());
            assertTrue(service.answer("stop sharing",false));
            assertFalse(service.following());
            assertTrue(service.answer("what do you see",false));
            assertTrue(service.message().contains("approve"));
            service.end("Completed");
        });
        waitArmed(false);assertNull(frame());SystemClock.sleep(500);
    }
    @Test public void packagedLocalReaderAndAnswers() throws Exception {
        Context c=InstrumentationRegistry.getInstrumentation().getTargetContext();
        LiveAnswers answers=new LiveAnswers();
        assertTrue(answers.lookup(c,"what is a cpu").contains("instructions"));
        assertTrue(answers.lookup(c,"explain python").contains("programming"));
        assertNull(answers.lookup(c,"who sold the moon"));
        Bitmap sample=Bitmap.createBitmap(720,180,Bitmap.Config.ARGB_8888);
        sample.eraseColor(android.graphics.Color.WHITE);
        android.graphics.Paint ink=new android.graphics.Paint(android.graphics.Paint.ANTI_ALIAS_FLAG);
        ink.setColor(android.graphics.Color.BLACK);ink.setTextSize(72);
        new android.graphics.Canvas(sample).drawText("Receipt ready",50,110,ink);
        java.util.concurrent.CountDownLatch done=new java.util.concurrent.CountDownLatch(1);
        AtomicReference<String> text=new AtomicReference<>();
        LiveReading reader=new LiveReading(c,new android.os.Handler(android.os.Looper.getMainLooper()),value->{
            text.set(value);done.countDown();
        });
        main(()->reader.submit(sample));
        try{
            assertTrue(done.await(25,java.util.concurrent.TimeUnit.SECONDS));
            assertNotNull(text.get());assertTrue(text.get(),text.get().toLowerCase(java.util.Locale.ROOT).contains("receipt"));
        }finally{main(reader::close);}
    }
    @Test public void actualConsentAndOneFrame() throws Exception {
        begin();
        click("Allow one screen frame");UiObject2 cancel=match("Cancel|Don.t allow");assertNotNull("OS screen capture permission prompt / "+visible(),cancel);cancel.click();waitArmed(false);assertNull(frame());
        android.util.Log.i("COREProjectionTest","PASS actual Android screen permission denial; no frame");
        click("Allow one screen frame");
        shareEntireScreen();
        android.util.Log.i("COREProjectionTest","PASS actual OS screen capture consent; no frame before request");
        click("Type instead");
        dev.wait(Until.findObject(By.desc("CORE Live launch task").enabled(true)),8000).setText("Open Sunflower Workbench");
        click("Review installed app");click("Approve opening this app");find("Sunflower fixture is open");
        notification();UiObject2 capture=dev.wait(Until.findObject(By.text("Capture one frame")),2000);if(capture==null){expand();capture=dev.wait(Until.findObject(By.text("Capture one frame")),5000);}
        assertNotNull("Explicit notification Capture one frame action / "+visible(),capture);capture.click();
        boolean accepted=false;for(int n=0;n<50;n++){if(pending()){accepted=true;break;}SystemClock.sleep(100);}
        assertTrue("Notification action reached active foreground session / "+visible(),accepted);
        if(!"com.coreai.launcher.fixture.one".equals(dev.getCurrentPackageName()))dev.pressBack();
        assertNotNull("Fixture visible after closing notification shade",dev.wait(Until.findObject(By.text("Sunflower fixture is open")),2000));
        Bitmap b=null;for(int n=0;n<160;n++){b=frame();if(b!=null)break;SystemClock.sleep(100);}
        assertNotNull("Actual local captured bitmap / "+visible(),b);assertTrue(b.getWidth()>0&&b.getHeight()>0&&b.getWidth()<=960&&b.getHeight()<=960);
        int blue=0;for(int y=0;y<b.getHeight();y+=2)for(int x=0;x<b.getWidth();x+=2){int c=b.getPixel(x,y);if(Math.abs(android.graphics.Color.red(c)-25)<12&&Math.abs(android.graphics.Color.green(c)-121)<12&&Math.abs(android.graphics.Color.blue(c)-216)<12)blue++;}
        assertTrue("Expected real blue synthetic fixture marker, found "+blue,blue>500);waitArmed(false);
        android.util.Log.i("COREProjectionTest","PASS actual one-frame capture of another fixture app; synthetic pixel marker count="+blue+"; projection released");
        notification();assertFalse(dev.hasObject(By.text("Capture one frame")));click(NOTIFY);find(TITLE);click("View last local frame");
        assertNotNull(dev.wait(Until.findObject(By.desc("Local captured screen frame")),7000));
        click("Stop session");SystemClock.sleep(500);assertFalse(armed());assertNull(frame());
        android.util.Log.i("COREProjectionTest","PASS local frame visible on request; Stop drops frame and projection");
    }
    @Test public void marksAreLocalAndDisposable(){
        AtomicInteger checks=new AtomicInteger();
        main(()->{
            FrameMarks view=new FrameMarks(InstrumentationRegistry.getInstrumentation().getTargetContext());
            Bitmap image=Bitmap.createBitmap(256,256,Bitmap.Config.ARGB_8888);
            image.eraseColor(android.graphics.Color.WHITE);
            view.setImageBitmap(image);
            view.layout(0,0,256,256);
            long t=SystemClock.uptimeMillis();
            for(int type:new int[]{android.view.MotionEvent.ACTION_DOWN,android.view.MotionEvent.ACTION_UP}){
                android.view.MotionEvent event=android.view.MotionEvent.obtain(t,t,type,100,100,0);
                view.onTouchEvent(event);event.recycle();
            }
            if(view.count()==1)checks.incrementAndGet();
            Bitmap target=Bitmap.createBitmap(256,256,Bitmap.Config.ARGB_8888);
            view.draw(new android.graphics.Canvas(target));
            if(!target.sameAs(image))checks.incrementAndGet();
            view.undo();target.eraseColor(android.graphics.Color.WHITE);
            view.draw(new android.graphics.Canvas(target));
            if(view.count()==0&&target.sameAs(image))checks.incrementAndGet();
            for(int tool=1;tool<=3;tool++){
                view.setTool(tool);
                for(int type:new int[]{android.view.MotionEvent.ACTION_DOWN,android.view.MotionEvent.ACTION_UP}){
                    float x=type==android.view.MotionEvent.ACTION_DOWN?80:140;
                    android.view.MotionEvent e=android.view.MotionEvent.obtain(t,t,type,x,x,0);
                    view.onTouchEvent(e);e.recycle();
                }
                target.eraseColor(android.graphics.Color.WHITE);view.draw(new android.graphics.Canvas(target));
                if(view.count()==1&&!target.sameAs(image))checks.incrementAndGet();
                view.clear();
            }
            view.clear();view.setImageDrawable(null);
            image.recycle();target.recycle();
        });
        assertEquals(6,checks.get());
    }
}
