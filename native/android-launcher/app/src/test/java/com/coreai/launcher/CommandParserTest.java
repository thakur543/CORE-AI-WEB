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
}
