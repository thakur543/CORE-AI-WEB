package com.coreai.launcher;

import static org.junit.Assert.*;
import android.app.UiAutomation;
import android.content.*;
import android.content.pm.*;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;
import androidx.test.uiautomator.*;
import org.junit.Test;
import org.junit.runner.RunWith;
import java.util.regex.Pattern;
import java.io.ByteArrayOutputStream;

@RunWith(AndroidJUnit4.class)
public class FixtureActionFlowTest {
    private UiDevice dev;private Context ctx;
    static final String ONE="com.coreai.launcher.fixture.one", TWO="com.coreai.launcher.fixture.two";
    private UiObject2 findText(String label){
        UiObject2 obj=dev.wait(Until.findObject(By.text(label)),5000);
        if(obj==null)try{new UiScrollable(new UiSelector().scrollable(true)).scrollIntoView(new UiSelector().text(label));}catch(UiObjectNotFoundException ignored){}
        obj=dev.wait(Until.findObject(By.text(label)),10000);
        if(obj==null){String state="";try{ByteArrayOutputStream out=new ByteArrayOutputStream();dev.dumpWindowHierarchy(out);state=out.toString("UTF-8");}catch(Exception ignored){}
            fail("Missing UI: "+label+"\n"+state);}
        return obj;
    }
    private void click(String label){findText(label).click();}
    private void check(String label){findText(label);}
    private void reopen(){
        Intent i=ctx.getPackageManager().getLaunchIntentForPackage(ctx.getPackageName());assertNotNull(i);i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK|Intent.FLAG_ACTIVITY_CLEAR_TASK);ctx.startActivity(i);
        check("CORE Live — Android app launcher");
    }
    private void enableAccessibility(){
        click("Open Android fixture permissions");
        UiObject2 item=dev.wait(Until.findObject(By.text("CORE Live fixture actions only")),15000);assertNotNull("Fixture service not listed",item);item.click();
        assertFalse("Android restricted accessibility settings; do not override",dev.hasObject(By.textContains("Restricted setting")));
        UiObject2 toggle=dev.wait(Until.findObject(By.clazz("android.widget.Switch")),10000);
        if(toggle!=null){if(!toggle.isChecked())toggle.click();}
        else{
            UiObject2 use=dev.wait(Until.findObject(By.text(Pattern.compile("Use CORE Live fixture actions only.*",Pattern.CASE_INSENSITIVE))),10000);
            assertNotNull("Fixture enable control missing",use);use.click();
        }
        assertFalse("Android restricted accessibility settings; do not override",dev.hasObject(By.textContains("Restricted setting")));
        UiObject2 allow=dev.wait(Until.findObject(By.text(Pattern.compile("Allow|OK",Pattern.CASE_INSENSITIVE))),5000);if(allow!=null)allow.click();
        dev.pressBack();dev.pressBack();reopen();
    }
    private void launchAndAct(String pkg,String title,boolean stale) throws Exception {
        String label=ctx.getPackageManager().getActivityInfo(new ComponentName(pkg,pkg+".FixtureActivity"),0).loadLabel(ctx.getPackageManager()).toString();
        if(!findText("Start 5-minute session").isEnabled())click("Stop session");
        click("Start 5-minute session");
        UiObject2 notifyAllow=dev.wait(Until.findObject(By.text("Allow")),3000);if(notifyAllow!=null)notifyAllow.click();
        assertTrue(dev.wait(Until.hasObject(By.desc("CORE Live launch task").enabled(true)),15000));
        UiObject2 task=dev.wait(Until.findObject(By.desc("CORE Live launch task")),15000);
        if(task==null){try{new UiScrollable(new UiSelector().scrollable(true)).scrollIntoView(new UiSelector().description("CORE Live launch task"));}catch(UiObjectNotFoundException ignored){}task=dev.wait(Until.findObject(By.desc("CORE Live launch task")),10000);}
        assertNotNull("Task field missing",task);task.setText("Open "+label);click("Review installed app");
        click("Approve open + fixture tasks");
        check(title);check("CORE Live active — FIXTURE ONLY");check("Demo not opened");
        click("Review tap Open demo");check("Tap the visible Open demo button.");check("Approve tap Open demo");
        click("Reject");check("Rejected. No action taken.");check("Demo not opened");
        if(stale){
            click("Review tap Open demo");
            UiObject2 note=dev.wait(Until.findObject(By.res(pkg,"fixture_note")),10000);assertNotNull(note);note.setText("Changed by test user");
            click("Approve tap Open demo");check("Screen changed or proposal expired. No action taken.");check("Demo not opened");
        }
        click("Review tap Open demo");click("Approve tap Open demo");
        check("Demo opened successfully");check("Verified fixture result. Review another task.");
        click("Review fill sample note");check("Replace visible note with 'CORE Live harmless sample'.");click("Approve replace note: CORE Live harmless sample");
        check("CORE Live harmless sample");check("Verified fixture result. Review another task.");
        click("Stop");assertTrue(dev.wait(Until.gone(By.text("CORE Live active — FIXTURE ONLY")),5000));
        reopen();
        if(!findText("Start 5-minute session").isEnabled())click("Stop session");
    }
    @Test public void approvedNativePostLaunchTasksInTwoFixtures() throws Exception {
        Configurator.getInstance().setUiAutomationFlags(UiAutomation.FLAG_DONT_SUPPRESS_ACCESSIBILITY_SERVICES);
        dev=UiDevice.getInstance(InstrumentationRegistry.getInstrumentation());ctx=InstrumentationRegistry.getInstrumentation().getTargetContext();
        reopen();enableAccessibility();
        launchAndAct(ONE,"Sunflower fixture is open",true);
        launchAndAct(TWO,"Bluebird fixture is open",false);
    }
}
