package com.takaflow.app;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(SmartSpeechPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
