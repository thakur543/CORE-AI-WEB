package com.coreai.launcher;

import static org.junit.Assert.*;
import org.junit.Test;

public class NavPolicyTest {
    @Test public void parsesFinalSpokenControls(){
        for(String command:new String[]{"CORE, please tap on the Details button.","Details pe click karo",
             "Details पर क्लिक करो","Details పై క్లిక్ చేయండి"})
            assertEquals("details",NavPolicy.target(CommandParser.spoken(command)));
        assertEquals("next page",NavPolicy.target("press next page"));
        for(String name:new String[]{"next page","more","details","zoom in","help","contents"})
            for(String pattern:new String[]{"press the button labeled ","click the button that says ",
                    "tap the icon called ","tap on the button named ","please press the tab marked ",
                    "can you click the link for ","tap this button named ","please click on the one called ",
                    "go ahead and click on ","click on the button with the text "})
                assertEquals(name,NavPolicy.target(CommandParser.spoken(pattern+"“"+name+"”.")));
        assertEquals("details",NavPolicy.target("details button pe click karo"));
    }
    @Test public void noGuessingOrCompoundCommands(){
        for(String command:new String[]{"delete","click agree","click allow","tap pay","tap 120 500",
            "what does click home mean","click back then click more","tap that","click details and send","click the button labeled that",
            "click the icon called delete","do not click the button labeled details","tap the tab marked home then back"})
            assertNull(NavPolicy.target(command));
        assertTrue(NavPolicy.app("org.example.library"));
        assertFalse(NavPolicy.app("com.android.settings"));
        assertFalse(NavPolicy.app("org.example.banking"));
        assertTrue(NavPolicy.sensitive("Submit order"));
        assertTrue(NavPolicy.sensitive("PASSWORD"));
    }
}
