package com.smilecoachpro.app;

import static org.junit.Assert.*;
import android.app.Instrumentation;
import android.content.ContentUris;
import android.content.Context;
import android.content.Intent;
import android.database.Cursor;
import android.graphics.BitmapFactory;
import android.net.Uri;
import android.provider.MediaStore.Images.Media;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;
import androidx.test.uiautomator.By;
import androidx.test.uiautomator.UiDevice;
import androidx.test.uiautomator.UiObject2;
import androidx.test.uiautomator.Until;
import java.io.File;
import java.io.InputStream;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicReference;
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
        // Accessibility updates can arrive before the WebView compositor has caught up.
        File file = new File(app.getFilesDir(), name + ".png");
        File studio = new File(app.getFilesDir(), "Studio.png");
        for (int attempt = 0; attempt < 8; attempt++) {
            Thread.sleep(1000);
            assertTrue(device.takeScreenshot(file));
            if (file.equals(studio) || Math.abs(file.length() - studio.length()) > 4096) return;
        }
        fail("Still showing Studio when capturing " + name);
    }

    private void checkSuggestion(Instrumentation instrumentation, MainActivity activity) throws Exception {
        // The recommendation can be below the fold and absent in the accessibility viewport.
        CountDownLatch done = new CountDownLatch(1);
        AtomicReference<String> heading = new AtomicReference<>();
        instrumentation.runOnMainSync(() -> activity.getBridge().getWebView().evaluateJavascript(
                "document.querySelector('#recommend h2')?.textContent", value -> {
                    heading.set(value);
                    done.countDown();
                }));
        assertTrue(done.await(10, TimeUnit.SECONDS));
        assertEquals("\"A real laugh\"", heading.get());
    }

    private void checkPhotoExport(Instrumentation instrumentation, MainActivity activity) throws Exception {
        // Exercise the same bridge as Save photo on a disposable virtual device only.
        if (!"true".equals(InstrumentationRegistry.getArguments().getString("verifyExport"))) return;
        String js = "(async()=>{const c=document.createElement('canvas');c.width=32;c.height=24;"
                + "c.getContext('2d').fillRect(0,0,32,24);"
                + "await window.smileCoachNative.save(c.toDataURL('image/jpeg'));"
                + "document.body.innerText='Export completed';})()";
        instrumentation.runOnMainSync(() -> activity.getBridge().getWebView().evaluateJavascript(js, null));
        waitFor("Export completed");
        try (Cursor rows = app.getContentResolver().query(Media.EXTERNAL_CONTENT_URI,
                new String[]{Media._ID, Media.IS_PENDING}, Media.DISPLAY_NAME + " LIKE ?",
                new String[]{"SmileCoachPro-%.jpg"}, null)) {
            assertNotNull(rows);
            assertEquals(1, rows.getCount());
            assertTrue(rows.moveToFirst());
            assertEquals(0, rows.getInt(1));
            Uri image = ContentUris.withAppendedId(Media.EXTERNAL_CONTENT_URI, rows.getLong(0));
            try (InputStream stream = app.getContentResolver().openInputStream(image)) {
                BitmapFactory.Options info = new BitmapFactory.Options();
                info.inJustDecodeBounds = true;
                BitmapFactory.decodeStream(stream, null, info);
                assertEquals("image/jpeg", info.outMimeType);
                assertEquals(32, info.outWidth);
                assertEquals(24, info.outHeight);
            }
        }
    }

    @Test public void studioAndSuggestions() throws Exception {
        assertEquals("com.smilecoachpro.app", app.getPackageName());
        Intent launch = app.getPackageManager().getLaunchIntentForPackage(app.getPackageName());
        assertNotNull(launch);
        Instrumentation instrumentation = InstrumentationRegistry.getInstrumentation();
        MainActivity activity = (MainActivity) instrumentation.startActivitySync(
                launch.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TASK));
        waitFor("Natural smile");
        capture("Studio");
        waitFor("For you").click();
        waitFor("Find your pose");
        waitFor("Energetic").click();
        capture("ForYou");
        checkSuggestion(instrumentation, activity);
        waitFor("Studio").click();
        waitFor("Try Best of 3").click();
        assertTrue(device.wait(Until.hasObject(By.textContains("Closest match")), 60000));
        capture("Comparison");
        checkPhotoExport(instrumentation, activity);
    }
}
