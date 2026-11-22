package com.ilgalghi.neurook.nativeplugin;

import android.os.Build;
import android.view.HapticFeedbackConstants;
import android.view.View;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * Native bits the WebView cannot do on its own:
 * - haptic(): real system haptics (View.performHapticFeedback), tuned by the device
 *   maker and respecting the user's "touch feedback" setting, instead of raw
 *   vibrator waveforms;
 * - getSystemColors(): the Material You wallpaper accent (Android 12+).
 */
@CapacitorPlugin(name = "NeurookNative")
public class NeurookNativePlugin extends Plugin {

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
}
