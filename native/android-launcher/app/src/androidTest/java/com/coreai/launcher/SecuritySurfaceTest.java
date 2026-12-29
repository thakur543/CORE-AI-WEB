package com.coreai.launcher;

import android.content.*;
import android.content.pm.*;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;
import androidx.test.uiautomator.*;
import org.junit.Test;
import org.junit.runner.RunWith;
import java.util.*;
import static org.junit.Assert.*;

@RunWith(AndroidJUnit4.class)
public class SecuritySurfaceTest {
    @Test public void exactRuntimeComponentsAndLeastPrivilege() throws Exception {
        Context ctx=InstrumentationRegistry.getInstrumentation().getTargetContext();
        PackageInfo info=ctx.getPackageManager().getPackageInfo(ctx.getPackageName(),PackageManager.GET_SERVICES|PackageManager.GET_PERMISSIONS|PackageManager.GET_RECEIVERS|PackageManager.GET_PROVIDERS);
        assertNotNull(info.services);assertEquals(1,info.services.length);
        ServiceInfo service=info.services[0];
        assertEquals("com.coreai.launcher.SessionService",service.name);assertFalse(service.exported);
        assertNull(service.permission);
        assertTrue(info.receivers==null||info.receivers.length==0);
        assertTrue(info.providers==null||info.providers.length==0);
        assertEquals(new HashSet<>(Arrays.asList(
            "android.permission.RECORD_AUDIO","android.permission.POST_NOTIFICATIONS","android.permission.FOREGROUND_SERVICE",
            "android.permission.FOREGROUND_SERVICE_SPECIAL_USE","android.permission.FOREGROUND_SERVICE_MICROPHONE",
            "android.permission.FOREGROUND_SERVICE_MEDIA_PROJECTION"
        )),new HashSet<>(Arrays.asList(info.requestedPermissions)));
        UiDevice dev=UiDevice.getInstance(InstrumentationRegistry.getInstrumentation());
        dev.wakeUp();
        dev.waitForIdle(3000);
        Intent launch=ctx.getPackageManager().getLaunchIntentForPackage(ctx.getPackageName());assertNotNull(launch);
        launch.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK|Intent.FLAG_ACTIVITY_CLEAR_TASK);ctx.startActivity(launch);
        assertNotNull(dev.wait(Until.findObject(By.text("CORE Live — Android app launcher")),25000));
        assertFalse(dev.hasObject(By.text("Open Android fixture permissions")));
        assertFalse(dev.hasObject(By.text("Approve open + fixture tasks")));
        LiveAnswers live=new LiveAnswers();
        assertTrue(live.lookup(ctx,"what causes tides").contains("Moon"));
        assertTrue(live.lookup(ctx,"explain Charminar").contains("Hyderabad"));
        assertEquals("Ottawa.",live.lookup(ctx,"what is the capital of Canada?"));
        assertEquals("Lisbon.",live.lookup(ctx,"and Portugal"));
        assertNull(live.lookup(ctx,"click the button to buy an annual plan"));
        assertTrue(live.lookup(ctx,"what does n g l mean").contains("not gonna lie"));
        assertTrue(live.lookup(ctx,"use it in a sentence").contains("Ngl"));
        assertTrue(live.lookup(ctx,"im so boredd rn").contains("riddle"));
        assertTrue(live.lookup(ctx,"I have a chemistry exam").contains("chemistry"));
        assertTrue(live.lookup(ctx,"yes please").contains("practice"));
        assertNull(live.lookup(ctx,"send my password"));
        live.clear();
        assertNull(live.lookup(ctx,"use it in a sentence"));
        android.util.Log.i("CORELeastPrivilege","PASS actual installed APK: only unexported SessionService; exact permission allowlist, no fixture Settings/action UI");
    }
}
