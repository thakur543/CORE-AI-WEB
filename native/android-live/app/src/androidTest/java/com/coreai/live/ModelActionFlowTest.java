package com.coreai.live;

import static org.junit.Assert.*;
import android.app.UiAutomation;
import android.content.Intent;
import android.content.Context;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;
import androidx.test.uiautomator.*;
import org.junit.Test;
import org.junit.runner.RunWith;
import java.util.regex.Pattern;
import java.io.ByteArrayOutputStream;
import java.nio.charset.StandardCharsets;

@RunWith(AndroidJUnit4.class)
public class ModelActionFlowTest {
    private UiDevice dev;
    private void click(String text){
        UiObject2 node=dev.wait(Until.findObject(By.text(text)),15000);assertNotNull("Missing UI: "+text,node);node.click();
    }
    private void exists(String text){assertTrue("Missing UI: "+text,dev.wait(Until.hasObject(By.text(text)),15000));}
    private void dumpSettings(){
        try{ByteArrayOutputStream out=new ByteArrayOutputStream();dev.dumpWindowHierarchy(out);
            android.util.Log.i("CORELocalPlanner","Test emulator hierarchy: "+out.toString(StandardCharsets.UTF_8.name()));}
        catch(Exception ignored){}
    }
    @Test public void realQwenProposalThenNativeTap() throws Exception {
        Configurator.getInstance().setUiAutomationFlags(UiAutomation.FLAG_DONT_SUPPRESS_ACCESSIBILITY_SERVICES);
        dev=UiDevice.getInstance(InstrumentationRegistry.getInstrumentation());
        Context c=InstrumentationRegistry.getInstrumentation().getTargetContext();
        assertTrue("Packaged runtime + pinned model fixture required",ModelStore.hasFiles(c));
        Intent i=c.getPackageManager().getLaunchIntentForPackage(c.getPackageName());assertNotNull(i);i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK|Intent.FLAG_ACTIVITY_CLEAR_TASK);c.startActivity(i);
        exists("CORE Live Android — native research");
        click("Open Android accessibility settings");
        UiObject2 service=dev.wait(Until.findObject(By.text("CORE Live research (fixture only)")),10000);
        if(service==null)service=dev.wait(Until.findObject(By.text(Pattern.compile("CORE Live research.*",Pattern.CASE_INSENSITIVE))),15000);
        if(service==null){dumpSettings();fail("CORE service not visible in Android settings");}
        service.click();
        UiObject2 toggle=dev.wait(Until.findObject(By.clazz("android.widget.Switch")),10000);
        if(dev.hasObject(By.textContains("Restricted setting"))){dumpSettings();fail("Android restricted accessibility settings; do not override");}
        if(toggle!=null){if(!toggle.isChecked())toggle.click();}
        else {
            UiObject2 use=dev.wait(Until.findObject(By.text(Pattern.compile("Use CORE Live research.*",Pattern.CASE_INSENSITIVE))),10000);
            if(use==null){dumpSettings();fail("Expected service-enable control absent");}
            use.click();
        }
        if(dev.hasObject(By.textContains("Restricted setting"))){dumpSettings();fail("Android restricted accessibility settings; do not override");}
        UiObject2 allow=dev.wait(Until.findObject(By.text(Pattern.compile("Allow|OK",Pattern.CASE_INSENSITIVE))),5000);if(allow!=null)allow.click();
        dev.pressBack();dev.pressBack();if(!dev.hasObject(By.text("Start fixture session")))c.startActivity(i);
        UiObject2 task=dev.wait(Until.findObject(By.desc("CORE Live fixture task")),15000);
        if(task==null){dumpSettings();fail("Fixture task editor absent");}
        task.setText("Tap the visible blue Open demo button.");
        click("Start fixture session");exists("CORE Live active — FIXTURE ONLY");exists("Demo not opened");
        click("Capture + Ask Qwen");
        UiObject2 modelResult=dev.wait(Until.findObject(By.text(Pattern.compile("Qwen proposed:.*|Qwen returned NONE.*|Local Qwen failed:.*|Screen changed during local inference.*"))),365000);
        assertNotNull("No actual Qwen result before deadline",modelResult);
        assertEquals("Qwen proposed: tap the test app's Open demo button.",modelResult.getText());
        exists("Demo not opened");
        click("Approve exact action");exists("Demo opened successfully");exists("Verified updated fixture. Choose another capture for the next step.");
        click("Stop");assertTrue(dev.wait(Until.gone(By.text("CORE Live active — FIXTURE ONLY")),5000));
    }
}
