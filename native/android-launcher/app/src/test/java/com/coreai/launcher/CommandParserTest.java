package com.coreai.launcher;
import org.junit.Test;
import static org.junit.Assert.*;
public class CommandParserTest {
    @Test public void exactDirectOpenTask(){
        assertEquals("sunflower workbench",CommandParser.target("OPEN Sunflower  Workbench "));
        assertEquals("bluebird studio",CommandParser.target("Open Bluebird Studio"));
        assertNull(CommandParser.target("Open "));
        assertNull(CommandParser.target("launch app"));
        assertNull(CommandParser.target("Open test\nrun something"));
        assertNull(CommandParser.target(null));
    }
    @Test public void exactRegionalLabelsAndInterrupts(){
        for(String task:new String[]{"Open Camera","Camera kholo","Camera खोलो","Camera తెరువు","Camera திற","Camera খোলো","Abre Camera","Ouvre Camera","Öffne Camera"})
            assertEquals("camera",CommandParser.target(task));
        assertEquals("नक्शे",CommandParser.target("नक्शे खोलो"));
        assertNull(CommandParser.target("open Ba\u202enk"));
        assertNull(CommandParser.target("open Notes\tand more"));
        assertTrue(CommandParser.stop("Stop Live!"));assertTrue(CommandParser.stop("ఆపు"));
        assertFalse(CommandParser.stop("open Stop"));assertFalse(CommandParser.stop("please do not stop"));
    }
}
