package com.smilecoachpro.app;

import static org.junit.Assert.*;
import android.content.Context;
import android.content.Intent;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;
import androidx.test.uiautomator.By;
import androidx.test.uiautomator.UiDevice;
import androidx.test.uiautomator.UiObject2;
import androidx.test.uiautomator.Until;
import java.io.File;
import org.junit.Test;
import org.junit.runner.RunWith;

@RunWith(AndroidJUnit4.class)
public class StudioTest {
    private final UiDevice device = UiDevice.getInstance(InstrumentationRegistry.getInstrumentation());
    private final Context app = InstrumentationRegistry.getInstrumentation().getTargetContext();

    private UiObject2 waitFor(String label) {
        UiObject2 result = device.wait(Until.findObject(By.textContains(label)), 12000);
        if (result == null) result = device.wait(Until.findObject(By.descContains(label)), 4000);
        assertNotNull("Expected " + label, result);
        return result;
    }

    private void capture(String name) throws Exception {
        device.waitForIdle();
        File file = new File(app.getFilesDir(), name + ".png");
        assertTrue(device.takeScreenshot(file));
    }

    @Test public void studioAndSuggestions() throws Exception {
        assertEquals("com.smilecoachpro.app", app.getPackageName());
        Intent launch = app.getPackageManager().getLaunchIntentForPackage(app.getPackageName());
        assertNotNull(launch);
        app.startActivity(launch.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TASK));
        waitFor("Natural smile");
        capture("Studio");
        waitFor("For you").click();
        waitFor("Find your pose");
        capture("ForYou");
        waitFor("Studio").click();
        waitFor("Try Best of 3").click();
        assertTrue(device.wait(Until.hasObject(By.textContains("Closest match")), 60000));
        capture("Comparison");
    }
}
