package com.ilgalghi.neurook.nativeplugin;

import android.app.Activity;
import android.content.Intent;
import android.content.pm.ActivityInfo;
import android.content.res.Configuration;
import android.net.Uri;
import android.os.Build;
import android.view.Display;
import android.view.HapticFeedbackConstants;
import android.view.View;
import android.view.Window;
import android.view.WindowManager;

import androidx.activity.result.ActivityResult;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

/**
 * Native bits the WebView cannot do on its own:
 * - haptic(): real system haptics (View.performHapticFeedback), tuned by the device
 *   maker and respecting the user's "touch feedback" setting, instead of raw
 *   vibrator waveforms;
 * - getSystemColors(): the Material You wallpaper accent (Android 12+);
 * - saveTextFile() / openTextFile(): backup files through the system file picker
 *   (Storage Access Framework: no storage permission needed);
 * - portrait lock on phones (the layout is designed for portrait there; tablets rotate);
 * - highest display refresh rate (see preferHighRefreshRate).
 */
@CapacitorPlugin(name = "NeurookNative")
public class NeurookNativePlugin extends Plugin {

    /** Largest file openTextFile() accepts (backups are a few hundred KB). */
    private static final int MAX_OPEN_BYTES = 20 * 1024 * 1024;

    @Override
    public void load() {
        Configuration config = getContext().getResources().getConfiguration();
        // smallestScreenWidthDp < 600 = phone. Android 16+ ignores the request on large screens anyway.
        if (config.smallestScreenWidthDp < 600) {
            getActivity().setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_PORTRAIT);
        }
        preferHighRefreshRate();
    }

    @Override
    protected void handleOnResume() {
        super.handleOnResume();
        // The display may have changed meanwhile (foldables, external displays)
        preferHighRefreshRate();
    }

    /**
     * Asks for the display's highest refresh rate at the current resolution, as the Lichess
     * app does. Since Android 15, apps installed as games run at 60 Hz by default unless they
     * state a preference; the system can still lower it (battery saver, thermal throttling).
     */
    private void preferHighRefreshRate() {
        final Activity activity = getActivity();
        if (activity == null) return;
        activity.runOnUiThread(() -> {
            try {
                Display display = Build.VERSION.SDK_INT >= 30
                        ? activity.getDisplay()
                        : activity.getWindowManager().getDefaultDisplay();
                if (display == null) return;
                Display.Mode active = display.getMode();
                Display.Mode best = active;
                for (Display.Mode mode : display.getSupportedModes()) {
                    if (mode.getPhysicalWidth() == active.getPhysicalWidth()
                            && mode.getPhysicalHeight() == active.getPhysicalHeight()
                            && mode.getRefreshRate() > best.getRefreshRate()) {
                        best = mode;
                    }
                }
                Window window = activity.getWindow();
                WindowManager.LayoutParams params = window.getAttributes();
                if (params.preferredDisplayModeId != best.getModeId() || params.preferredRefreshRate != best.getRefreshRate()) {
                    params.preferredDisplayModeId = best.getModeId();
                    params.preferredRefreshRate = best.getRefreshRate();
                    window.setAttributes(params);
                }
            } catch (RuntimeException e) {
                // Never block the app over a refresh-rate preference
            }
        });
    }

    @PluginMethod
    public void haptic(PluginCall call) {
        final int feedback = feedbackFor(call.getString("type", "tick"));
        getActivity().runOnUiThread(() -> {
            View view = getBridge().getWebView();
            boolean performed = view != null && view.performHapticFeedback(feedback);
            JSObject ret = new JSObject();
            ret.put("performed", performed);
            call.resolve(ret);
        });
    }

    private static int feedbackFor(String type) {
        final int sdk = Build.VERSION.SDK_INT;
        switch (type) {
            case "tap": // generic UI tap
                return HapticFeedbackConstants.KEYBOARD_TAP;
            case "pickup": // piece lifted
                if (sdk >= 34) return HapticFeedbackConstants.DRAG_START;
                if (sdk >= 30) return HapticFeedbackConstants.GESTURE_START;
                return HapticFeedbackConstants.CLOCK_TICK;
            case "capture": // firmer click
                return sdk >= 23 ? HapticFeedbackConstants.CONTEXT_CLICK : HapticFeedbackConstants.VIRTUAL_KEY;
            case "confirm": // win / success
                return sdk >= 30 ? HapticFeedbackConstants.CONFIRM : HapticFeedbackConstants.VIRTUAL_KEY;
            case "reject": // check, game over, illegal move
                return sdk >= 30 ? HapticFeedbackConstants.REJECT : HapticFeedbackConstants.LONG_PRESS;
            case "tick": // piece placed
            default:
                return sdk >= 34 ? HapticFeedbackConstants.SEGMENT_TICK : HapticFeedbackConstants.CLOCK_TICK;
        }
    }

    @PluginMethod
    public void getSystemColors(PluginCall call) {
        JSObject ret = new JSObject();
        if (Build.VERSION.SDK_INT >= 31) {
            int accent = getContext().getColor(android.R.color.system_accent1_500);
            ret.put("supported", true);
            ret.put("accent", String.format("#%06X", 0xFFFFFF & accent));
        } else {
            ret.put("supported", false);
        }
        call.resolve(ret);
    }

    /** Lets the user pick where to save a text file (ACTION_CREATE_DOCUMENT) and writes it. */
    @PluginMethod
    public void saveTextFile(PluginCall call) {
        if (call.getString("data") == null) {
            call.reject("Missing data");
            return;
        }
        Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT);
        intent.addCategory(Intent.CATEGORY_OPENABLE);
        intent.setType(call.getString("mimeType", "application/json"));
        intent.putExtra(Intent.EXTRA_TITLE, call.getString("filename", "neurook-backup.json"));
        startActivityForResult(call, intent, "onSaveTextFile");
    }

    @ActivityCallback
    private void onSaveTextFile(PluginCall call, ActivityResult result) {
        if (call == null) return;
        Uri uri = pickedUri(result);
        JSObject ret = new JSObject();
        if (uri == null) {
            ret.put("saved", false);
            call.resolve(ret);
            return;
        }
        try (OutputStream out = getContext().getContentResolver().openOutputStream(uri, "wt")) {
            if (out == null) throw new IllegalStateException("No output stream");
            out.write(call.getString("data", "").getBytes(StandardCharsets.UTF_8));
            ret.put("saved", true);
            call.resolve(ret);
        } catch (Exception e) {
            call.reject("Write failed", e);
        }
    }

    /** Lets the user pick a file (ACTION_OPEN_DOCUMENT) and returns its text. */
    @PluginMethod
    public void openTextFile(PluginCall call) {
        Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT);
        intent.addCategory(Intent.CATEGORY_OPENABLE);
        // Files saved elsewhere may not be typed as JSON: show everything, the app validates the content
        intent.setType("*/*");
        startActivityForResult(call, intent, "onOpenTextFile");
    }

    @ActivityCallback
    private void onOpenTextFile(PluginCall call, ActivityResult result) {
        if (call == null) return;
        Uri uri = pickedUri(result);
        JSObject ret = new JSObject();
        if (uri == null) {
            ret.put("cancelled", true);
            call.resolve(ret);
            return;
        }
        try (InputStream in = getContext().getContentResolver().openInputStream(uri)) {
            if (in == null) throw new IllegalStateException("No input stream");
            ByteArrayOutputStream buffer = new ByteArrayOutputStream();
            byte[] chunk = new byte[8192];
            int read;
            while ((read = in.read(chunk)) != -1) {
                buffer.write(chunk, 0, read);
                if (buffer.size() > MAX_OPEN_BYTES) {
                    call.reject("File too large");
                    return;
                }
            }
            ret.put("cancelled", false);
            ret.put("data", buffer.toString(StandardCharsets.UTF_8.name()));
            call.resolve(ret);
        } catch (Exception e) {
            call.reject("Read failed", e);
        }
    }

    private static Uri pickedUri(ActivityResult result) {
        if (result.getResultCode() != Activity.RESULT_OK || result.getData() == null) return null;
        return result.getData().getData();
    }
}
