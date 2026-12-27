package com.coreai.launcher.fixture.one;

import android.app.Activity;
import android.os.Bundle;
import android.widget.*;
public final class FixtureActivity extends Activity {
    @Override public void onCreate(Bundle b){
        super.onCreate(b);
        LinearLayout box=new LinearLayout(this);box.setOrientation(LinearLayout.VERTICAL);box.setFocusableInTouchMode(true);box.setPadding(30,60,30,30);
        TextView title=new TextView(this);title.setText("Sunflower fixture is open");title.setTextSize(23);
        TextView status=new TextView(this);status.setId(R.id.fixture_status);status.setText("Demo not opened");status.setTextSize(18);
        Button open=new Button(this);open.setAllCaps(false);open.setId(R.id.fixture_open);open.setText("Open demo");open.setOnClickListener(v->status.setText("Demo opened successfully"));
        EditText note=new EditText(this);note.setId(R.id.fixture_note);note.setHint("Harmless sample note");note.setSingleLine(true);
        android.view.View marker=new android.view.View(this);marker.setBackgroundColor(0xff1979d8);marker.setLayoutParams(new LinearLayout.LayoutParams(-1,Math.round(120*getResources().getDisplayMetrics().density)));marker.setImportantForAccessibility(android.view.View.IMPORTANT_FOR_ACCESSIBILITY_NO);
        // Render a changing fixture like an app with an active session clock.
        // This also gives a software-composited emulator frames to mirror.
        Chronometer timer=new Chronometer(this);timer.setBase(android.os.SystemClock.elapsedRealtime());
        timer.start();box.addView(timer);
        box.addView(title);box.addView(status);box.addView(open);box.addView(note);box.addView(marker);setContentView(box);box.requestFocus();
    }
}
