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
import org.junit.runner.RunWith;
import java.io.*;

@RunWith(AndroidJUnit4.class)
public class LaunchFlowTest {
    static final String ONE="com.coreai.launcher.fixture.one", TWO="com.coreai.launcher.fixture.two";
    private UiDevice dev;private Context ctx;
    private UiObject2 find(BySelector s){UiObject2 obj=dev.wait(Until.findObject(s),15000);assertNotNull("Expected "+s,obj);return obj;}
    private void click(String text){find(By.text(text)).click();}
    private void check(String text){assertTrue("Expected visible "+text,dev.wait(Until.hasObject(By.text(text)),15000));}
    private void start(){click("Start 5-minute session");}
    private void command(String label){find(By.desc("CORE Live launch task")).setText("Open "+label);click("Review installed app");}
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
    @Test public void dynamicInstalledAppLaunchConsentAndRefusals() throws Exception {
        dev=UiDevice.getInstance(InstrumentationRegistry.getInstrumentation());
        ctx=InstrumentationRegistry.getInstrumentation().getTargetContext();
        Intent launcher=ctx.getPackageManager().getLaunchIntentForPackage(ctx.getPackageName());assertNotNull(launcher);
        launcher.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK|Intent.FLAG_ACTIVITY_CLEAR_TASK);ctx.startActivity(launcher);
        check("CORE Live — Android app launcher");
        String one=installedLabel(ONE),two=installedLabel(TWO);assertNotEquals(one,two);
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
        // Revalidate the real launcher activity after a fixture-only development change.
        fixtureComponent(false);
        try{click("Approve opening this app");check("App changed or became unavailable. No app opened.");}
        finally{fixtureComponent(true);}
        command(one);click("Approve opening this app");check("Sunflower fixture is open");
        backToLauncher();start();command(two);
        assertTrue(find(By.textContains("Package: "+TWO)).getText().contains("Activity:"));
        click("Approve opening this app");check("Bluebird fixture is open");
        backToLauncher();assertFalse(find(By.text("Approve opening this app")).isEnabled());
    }
}
