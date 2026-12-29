package com.coreai.launcher;

import static org.junit.Assert.*;
import org.junit.Test;

public class NavPolicyTest {
    @Test public void parsesFinalSpokenControls(){
        for(String command:new String[]{"CORE, please tap on the Details button.","Details pe click karo",
             "Details पर क्लिक करो","Details పై క్లిక్ చేయండి"})
            assertEquals("details",NavPolicy.target(CommandParser.spoken(command)));
        assertEquals("next page",NavPolicy.target("press next page"));
    }
    @Test public void noGuessingOrCompoundCommands(){
        for(String command:new String[]{"delete","click agree","click allow","tap pay","tap 120 500",
            "what does click home mean","click back then click more","tap that","click details and send"})
            assertNull(NavPolicy.target(command));
        assertTrue(NavPolicy.app("org.example.library"));
        assertFalse(NavPolicy.app("com.android.settings"));
        assertFalse(NavPolicy.app("org.example.banking"));
        assertTrue(NavPolicy.sensitive("Submit order"));
        assertTrue(NavPolicy.sensitive("PASSWORD"));
    }
}
