package com.coreai.live.fixture;

import android.app.Activity;
import android.os.Bundle;
import android.graphics.Color;
import android.widget.*;
import android.view.Gravity;

public final class FixtureActivity extends Activity {
    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        LinearLayout box = new LinearLayout(this); box.setOrientation(LinearLayout.VERTICAL);
        box.setPadding(24, 32, 24, 24);
        TextView title = new TextView(this); title.setText("Harmless CORE Live test window"); title.setTextSize(22);
        TextView status = new TextView(this); status.setId(R.id.fixture_status); status.setText("Demo not opened"); status.setTextSize(18);
        Button open = new Button(this); open.setAllCaps(false); open.setId(R.id.fixture_open); open.setText("Open demo");
        open.setBackgroundTintList(android.content.res.ColorStateList.valueOf(Color.rgb(30,88,200))); open.setTextColor(Color.WHITE);
        open.setOnClickListener(v -> status.setText("Demo opened successfully"));
        EditText note = new EditText(this); note.setId(R.id.fixture_note); note.setHint("Harmless sample note"); note.setSingleLine(true);
        box.addView(title); box.addView(status); box.addView(open); box.addView(note);
        setContentView(box);
    }
}
