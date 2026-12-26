package com.smilecoachpro.app;

import android.content.ContentResolver;
import android.content.ContentValues;
import android.graphics.BitmapFactory;
import android.net.Uri;
import android.os.Environment;
import android.provider.MediaStore;
import android.util.Base64;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.IOException;
import java.io.OutputStream;

@CapacitorPlugin(name = "PortraitLibrary")
public final class PortraitLibraryPlugin extends Plugin {
    @PluginMethod
    public void save(PluginCall call) {
        String data = call.getString("jpeg");
        if (data == null || data.length() > 16777216) {
            call.reject("Invalid image");
            return;
        }
        ContentResolver resolver = getContext().getContentResolver();
        Uri entry = null;
        try {
            byte[] jpeg = Base64.decode(data, Base64.NO_WRAP);
            BitmapFactory.Options options = new BitmapFactory.Options();
            options.inJustDecodeBounds = true;
            BitmapFactory.decodeByteArray(jpeg, 0, jpeg.length, options);
            if (!"image/jpeg".equals(options.outMimeType) || options.outWidth <= 0 ||
                options.outHeight <= 0 || Math.max(options.outWidth, options.outHeight) > 1600) {
                call.reject("Invalid photo");
                return;
            }
            ContentValues values = new ContentValues();
            values.put(MediaStore.Images.Media.DISPLAY_NAME, "SmileCoachPro-" + System.currentTimeMillis() + ".jpg");
            values.put(MediaStore.Images.Media.MIME_TYPE, "image/jpeg");
            values.put(MediaStore.Images.Media.RELATIVE_PATH, Environment.DIRECTORY_PICTURES + "/SmileCoachPro");
            values.put(MediaStore.Images.Media.IS_PENDING, 1);
            entry = resolver.insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, values);
            if (entry == null) throw new IOException("No media entry");
            try (OutputStream out = resolver.openOutputStream(entry)) {
                if (out == null) throw new IOException("No media stream");
                out.write(jpeg);
            }
            values.clear();
            values.put(MediaStore.Images.Media.IS_PENDING, 0);
            if (resolver.update(entry, values, null, null) != 1) throw new IOException("Failed to finalize");
            call.resolve();
        } catch (IOException | RuntimeException failure) {
            if (entry != null) {
                try {
                    resolver.delete(entry, null, null);
                } catch (RuntimeException ignored) {
                    // Leave failed writes pending for the system to discard.
                }
            }
            call.reject("Could not save the photo");
        }
    }
}
