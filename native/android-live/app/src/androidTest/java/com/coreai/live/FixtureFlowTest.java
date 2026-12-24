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

@RunWith(AndroidJUnit4.class)
public class FixtureFlowTest {
    static final String FIXTURE="com.coreai.live.fixture";
    private UiDevice dev;
    private void click(String text){
        UiObject2 node=dev.wait(Until.findObject(By.text(text)),15000);
        assertNotNull("Missing UI: "+text,node);node.click();
    }
    private void exists(String text){assertTrue("Missing UI: "+text,dev.wait(Until.hasObject(By.text(text)),15000));}
    private void clickPattern(String pattern){
        UiObject2 node=dev.wait(Until.findObject(By.text(Pattern.compile(pattern, Pattern.CASE_INSENSITIVE))),15000);
        assertNotNull("Missing UI: "+pattern,node); node.click();
    }
    @Test public void actualFixtureActionsRequireApproval() throws Exception {
        Configurator.getInstance().setUiAutomationFlags(UiAutomation.FLAG_DONT_SUPPRESS_ACCESSIBILITY_SERVICES);
        dev=UiDevice.getInstance(InstrumentationRegistry.getInstrumentation());
        Context c=InstrumentationRegistry.getInstrumentation().getTargetContext();
        Intent i=c.getPackageManager().getLaunchIntentForPackage(c.getPackageName());
        assertNotNull(i);i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK|Intent.FLAG_ACTIVITY_CLEAR_TASK); c.startActivity(i);
        exists("CORE Live Android — native research");
        // Enable using Android's genuine user-facing Settings screens, not shell mutation or privilege bypass.
        click("Open Android accessibility settings");
        UiObject2 service=dev.wait(Until.findObject(By.text("CORE Live research (fixture only)")),10000);
        if(service!=null)service.click();else clickPattern("CORE Live research.*");
        assertFalse("Android restricted accessibility settings; do not override",dev.hasObject(By.textContains("Restricted setting")));
        UiObject2 toggle=dev.wait(Until.findObject(By.clazz("android.widget.Switch")),10000);
        if(toggle!=null){if(!toggle.isChecked()) toggle.click();}
        else clickPattern("Use CORE Live research.*");
        UiObject2 allow=dev.wait(Until.findObject(By.text(Pattern.compile("Allow|OK",Pattern.CASE_INSENSITIVE))),5000);
        if(allow!=null) allow.click();
        dev.pressBack();dev.pressBack();
        if(!dev.hasObject(By.text("Start fixture session"))){c.startActivity(i);}
        click("Start fixture session");
        exists("CORE Live active — FIXTURE ONLY"); exists("Demo not opened");
        click("Capture + tap demo"); exists("Proposed: tap the test app's Open demo button."); exists("Demo not opened");
        click("Reject");exists("Rejected. No action taken.");exists("Demo not opened");
        click("Capture + tap demo");exists("Proposed: tap the test app's Open demo button.");
        UiObject2 note=dev.wait(Until.findObject(By.res(FIXTURE,"fixture_note")),10000);
        assertNotNull(note); note.setText("Person changed note");
        click("Approve exact action");exists("Expired or screen changed. No action taken.");exists("Demo not opened");
        click("Capture + tap demo");exists("Proposed: tap the test app's Open demo button.");
        click("Approve exact action");exists("Demo opened successfully");
        exists("Verified updated fixture. Choose another capture for the next step.");
        click("Capture + fill note");exists("Proposed: replace fixture note with 'CORE Live harmless sample'");
        click("Approve exact action");exists("CORE Live harmless sample");
        exists("Verified updated fixture. Choose another capture for the next step.");
        click("Stop");assertTrue(dev.wait(Until.gone(By.text("CORE Live active — FIXTURE ONLY")),5000));
        assertTrue(dev.hasObject(By.text("Demo opened successfully")));
    }
}
