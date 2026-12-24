package com.coreai.launcher.fixture.one;

import android.app.Activity;
import android.os.Bundle;
import android.widget.TextView;
public final class FixtureActivity extends Activity {
    @Override public void onCreate(Bundle b){super.onCreate(b);TextView message=new TextView(this);message.setText("Sunflower fixture is open");message.setTextSize(24);message.setPadding(30,40,30,30);setContentView(message);}
}
