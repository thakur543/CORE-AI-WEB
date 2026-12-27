package com.coreai.launcher;

import static org.junit.Assert.*;
import android.app.UiAutomation;
import android.content.*;
import android.content.pm.*;
import android.os.ParcelFileDescriptor;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;
import androidx.test.uiautomator.*;
import org.junit.Test;
import org.junit.Before;
import org.junit.runner.RunWith;
import java.io.*;

@RunWith(AndroidJUnit4.class)
public class LaunchFlowTest {
    static final String ONE="com.coreai.launcher.fixture.one", TWO="com.coreai.launcher.fixture.two";
    private UiDevice dev;private Context ctx;
    private UiObject2 find(BySelector s){UiObject2 obj=dev.wait(Until.findObject(s),15000);assertNotNull("Expected "+s,obj);return obj;}
    private void click(String text){UiObject2 b=dev.wait(Until.findObject(By.text(text)),2000);if(b==null){try{new UiScrollable(new UiSelector().scrollable(true)).scrollIntoView(new UiSelector().text(text));}catch(UiObjectNotFoundException ignored){}b=find(By.text(text));}b.click();}
    private String visible(){
        try{ByteArrayOutputStream out=new ByteArrayOutputStream();dev.dumpWindowHierarchy(out);return out.toString("UTF-8");}catch(Exception e){return "(hierarchy unavailable)";}
    }
    private void check(String text){if(!dev.wait(Until.hasObject(By.text(text)),15000))fail("Expected visible "+text+"\n"+visible());}
    private void start(){
        if(!find(By.text("Start 5-minute session")).isEnabled())click("Stop session");
        click("Start 5-minute session");
        UiObject2 allow=dev.wait(Until.findObject(By.text("Allow")),3000);if(allow!=null)allow.click();
        assertTrue(dev.wait(Until.hasObject(By.text("Type instead").enabled(true)),15000));
        assertFalse(dev.hasObject(By.desc("CORE Live launch task")));
    }
    private void command(String label){
        if(!dev.hasObject(By.desc("CORE Live launch task")))click("Type instead");
        find(By.desc("CORE Live launch task")).setText("Open "+label);click("Review installed app");}
    private String installedLabel(String pkg) throws Exception{
        ActivityInfo ai=ctx.getPackageManager().getActivityInfo(new ComponentName(pkg,pkg+".FixtureActivity"),0);
        return ai.loadLabel(ctx.getPackageManager()).toString();
    }
    private void backToLauncher(){
        dev.pressBack();
        if(!dev.wait(Until.hasObject(By.text("CORE Live — Android app launcher")),5000)){
            Intent intent=ctx.getPackageManager().getLaunchIntentForPackage(ctx.getPackageName());assertNotNull(intent);intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);ctx.startActivity(intent);
        }
        check("CORE Live — Android app launcher");
    }
    private void fixtureComponent(boolean enabled) throws Exception {
        // Development/emulator test only — mutate our disposable test fixture to prove a pending proposal is refused after target changes.
        // Production app contains no shell or package mutation capability.
        UiAutomation automation=InstrumentationRegistry.getInstrumentation().getUiAutomation();
        String command="pm "+(enabled?"enable":"disable-user")+" --user 0 "+ONE;
        try(InputStream in=new ParcelFileDescriptor.AutoCloseInputStream(automation.executeShellCommand(command))){
            ByteArrayOutputStream bytes=new ByteArrayOutputStream();byte[] block=new byte[512];for(int n;(n=in.read(block))!=-1;)bytes.write(block,0,n);
            String output=bytes.toString("UTF-8"); android.util.Log.i("CORELaunchTest","Disposable fixture state: "+output);
            assertTrue("Fixture state change failed: "+output,output.contains(enabled?"enabled":"disabled-user"));
        }
    }
    @Before public void setup() throws Exception {
        dev=UiDevice.getInstance(InstrumentationRegistry.getInstrumentation());
        ctx=InstrumentationRegistry.getInstrumentation().getTargetContext();
        Intent launcher=ctx.getPackageManager().getLaunchIntentForPackage(ctx.getPackageName());assertNotNull(launcher);
        launcher.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK|Intent.FLAG_ACTIVITY_CLEAR_TASK);ctx.startActivity(launcher);
        check("CORE Live — Android app launcher");
    }
    // The emulator lacks a speech model. Inject only the final string at the
    // Activity boundary, and exercise real package matching, approval and launch.
    private void spoken(String words,boolean foreground){
        InstrumentationRegistry.getInstrumentation().runOnMainSync(()->{
            for(android.app.Activity a:androidx.test.runner.lifecycle.ActivityLifecycleMonitorRegistry.getInstance()
                    .getActivitiesInStage(androidx.test.runner.lifecycle.Stage.RESUMED)){
                if(a instanceof MainActivity){((MainActivity)a).acceptSpeech(words,foreground);return;}
            }
            fail("No foreground CORE Live activity");
        });
    }
    @Test public void voiceApprovalAndSessionReuse() throws Exception {
        String command="CORE, please open "+installedLabel(ONE)+".";
        start();spoken(command,true);
        check("Open this exact launcher? Nothing happens until you approve.");
        assertFalse(dev.hasObject(By.desc("CORE Live launch task")));
        click("Allow repeat voice opens of this app for this session");
        click("Approve opening this app");check("Sunflower fixture is open");
        backToLauncher();dev.waitForIdle();spoken(command,false);
        check("Open this exact launcher? Nothing happens until you approve.");
        click("Reject proposal");spoken(command,true);check("Sunflower fixture is open");
        backToLauncher();start();spoken(command,true);
        check("Open this exact launcher? Nothing happens until you approve.");
        click("Stop session");
    }
    @Test public void actualTwoInstalledAppLaunches() throws Exception {
        String one=installedLabel(ONE),two=installedLabel(TWO);assertNotEquals(one,two);
        start();command(one);click("Approve opening this app");check("Sunflower fixture is open");
        backToLauncher();start();command(two);click("Approve opening this app");check("Bluebird fixture is open");
        backToLauncher();assertFalse(find(By.text("Approve opening this app")).isEnabled());
        click("Stop session");
    }
    @Test public void dynamicRefusalsAndStaleTarget() throws Exception {
        String one=installedLabel(ONE);
        start();
        if(android.os.Build.VERSION.SDK_INT<31||!android.speech.SpeechRecognizer.isOnDeviceRecognitionAvailable(ctx)){
            assertFalse(find(By.text("Speak task locally")).isEnabled());
        }
        command("Definitely Not Installed CORE Test");
        check("No visible installed launcher app with that exact name.");
        assertFalse(find(By.text("Approve opening this app")).isEnabled());
        command("Twin Desk");
        check("More than one matching launcher. Choose the exact package and activity.");
        assertTrue(dev.findObjects(By.textContains("Choose Twin Desk")).size()>=2);
        assertFalse(find(By.text("Approve opening this app")).isEnabled());
        find(By.textContains("Choose Twin Desk ("+ONE)).click();
        check("Open this exact launcher? Nothing happens until you approve.");
        click("Reject proposal");check("Rejected. No app opened.");
        command(one);
        assertTrue(find(By.textContains("Package: "+ONE)).getText().contains("Activity:"));
        click("Reject proposal");check("Rejected. No app opened.");
        command(one);click("Stop session");check("Stopped. No app opened.");
        assertFalse(find(By.text("Approve opening this app")).isEnabled());
        start();command(one);
        AppCatalog catalog=new AppCatalog(ctx);
        java.util.List<AppCatalog.Candidate> candidates=catalog.matches(CommandParser.normalized(one));
        assertEquals(1,candidates.size());AppCatalog.Candidate old=candidates.get(0);
        fixtureComponent(false);
        try{
            assertNull("Real disabled fixture must not revalidate",catalog.revalidate(old));
            click("Approve opening this app");
            boolean stayed=ctx.getPackageName().equals(dev.getCurrentPackageName());
            assertTrue("Launcher not visible after stale target: "+visible(),stayed);
            assertFalse("Stale fixture should not open",dev.hasObject(By.text("Sunflower fixture is open")));
            boolean refusal=dev.hasObject(By.text("App changed or became unavailable. No app opened."))
              ||dev.hasObject(By.text("App changed or became unavailable. Review it again."))
              ||dev.hasObject(By.text("No current proposal. Review the app again."))
              ||dev.hasObject(By.text("Proposal cleared when window left foreground. Review again."))||dev.hasObject(By.text("Proposal expired. Review the app again."));
            assertTrue("Missing explicit stale refusal: "+visible(),refusal);
            assertFalse("No second approval after stale target",find(By.text("Approve opening this app")).isEnabled());
        }finally{fixtureComponent(true);}
    }
}
