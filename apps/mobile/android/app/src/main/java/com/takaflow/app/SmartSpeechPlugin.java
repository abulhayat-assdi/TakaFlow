package com.takaflow.app;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.speech.RecognizerIntent;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.ArrayList;

@CapacitorPlugin(name = "SmartSpeech")
public class SmartSpeechPlugin extends Plugin {
    @PluginMethod
    public void recognize(PluginCall call) {
        String language = call.getString("language", "bn-BD");
        Intent intent = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
        intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
        intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE, "en-BD".equals(language) ? "en-BD" : "bn-BD");
        intent.putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1);
        try {
            startActivityForResult(call, intent, "recognized");
        } catch (ActivityNotFoundException error) {
            call.reject("RECOGNITION_UNAVAILABLE");
        }
    }

    @ActivityCallback
    private void recognized(PluginCall call, ActivityResult result) {
        if (call == null) return;
        Intent data = result.getData();
        if (result.getResultCode() != Activity.RESULT_OK || data == null) {
            call.resolve(new JSObject().put("transcript", ""));
            return;
        }
        ArrayList<String> values = data.getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS);
        String transcript = values == null || values.isEmpty() ? "" : values.get(0);
        call.resolve(new JSObject().put("transcript", transcript));
    }
}
