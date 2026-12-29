package com.coreai.launcher;

import android.content.Context;
import android.content.Intent;
import androidx.test.uiautomator.By;
import androidx.test.uiautomator.UiDevice;
import androidx.test.uiautomator.Until;
import static org.junit.Assert.*;

/** Wait for the app before any scroll search. Each Gradle test class starts
 * a fresh instrumentation process and the emulator may be idle between them. */
final class LauncherFixture {
    static void open(UiDevice dev, Context ctx) throws Exception {
        dev.wakeUp();
        dev.waitForIdle(3000);
        Intent launch=ctx.getPackageManager().getLaunchIntentForPackage(ctx.getPackageName());
        assertNotNull(launch);
        launch.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK|Intent.FLAG_ACTIVITY_CLEAR_TASK);
        ctx.startActivity(launch);
        if(!dev.wait(Until.hasObject(By.pkg(ctx.getPackageName()).text("CORE Live — Android app launcher")),25000)){
            fail("Launcher title unavailable. Foreground package="+dev.getCurrentPackageName()
                +", screen on="+dev.isScreenOn()+", unlocked="+SessionService.unlocked(ctx));
        }
    }
}
