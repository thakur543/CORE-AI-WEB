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
    @Test public void naturalSpeechAndPunctuation(){
        assertEquals("camera",CommandParser.target(CommandParser.spoken("Hey CORE, please open Camera.")));
        assertEquals("photos",CommandParser.target(CommandParser.spoken("CORE AI, launch Photos!")));
        assertEquals("camera",CommandParser.target(CommandParser.spoken("Camera kholo।")));
        assertTrue(CommandParser.stop(CommandParser.spoken("CORE, stop live.")));
        assertNull(CommandParser.spoken("Open Camera\nOpen Mail"));
        assertFalse("camera".equals(CommandParser.target(CommandParser.spoken("Don't open Camera"))));
    }
    @Test public void exactRegionalLabelsAndInterrupts(){
        for(String task:new String[]{"Open Camera","Camera kholo","Camera खोलो","Camera తెరువు","Camera திற","Camera খোলো","Abre Camera","Ouvre Camera","Öffne Camera"})
            assertEquals("camera",CommandParser.target(task));
        assertEquals("नक्शे",CommandParser.target("नक्शे खोलो"));
        assertNull(CommandParser.target("open Ba\u202enk"));
        assertNull(CommandParser.target("open Notes\tand more"));
        assertTrue(CommandParser.stop("Stop Live!"));assertTrue(CommandParser.stop("ఆపు"));
        for(String phrase:new String[]{"Core, ruko","Bas karo","बस करो","ఆపండి"})
            assertTrue(CommandParser.stop(CommandParser.spoken(phrase)));
        assertFalse(CommandParser.stop("open Stop"));assertFalse(CommandParser.stop("please do not stop"));
    }
    @Test public void spokenQuestionsAreNotLaunchCommands(){
        assertEquals("119",LiveAnswers.basic(CommandParser.spoken("Hey CORE, what is 17 times 7?")));
        assertEquals("2.5",LiveAnswers.basic("15 divided by 6"));
        assertEquals("56",LiveAnswers.basic("calculate forty two plus fourteen"));
        assertEquals("45",LiveAnswers.basic("what is 18 percent of 250"));
        assertTrue(LiveAnswers.basic("what time is it in tokyo").startsWith("tokyo"));
        assertTrue(LiveAnswers.basic("time in nowhere city").contains("verify"));
        assertEquals("Cannot divide by zero.",LiveAnswers.basic("8 divided by 0"));
        assertNotNull(LiveAnswers.basic("what day is it"));
        assertNotNull(LiveAnswers.basic("समय क्या है"));
        assertNull(LiveAnswers.basic("open photos"));
        assertNull(LiveAnswers.basic("what is 12 plus 3 minus 1"));
    }
    @Test public void localScreenNumbersAreScopedToAuthorizedViews(){
        LiveAnswers a=new LiveAnswers();
        String q="what is the total of north and south on my screen";
        assertTrue(a.read(q,false,false).contains("approve"));
        assertNull(a.read("compare north and south",false,false));
        a.update("North 48\nSouth 27");
        assertTrue(a.read(q,true,true).contains("changing"));
        assertTrue(a.read(q,true,false).contains("= 75"));
        a.update("North 62\nSouth 27");
        a.update("North 62\nSouth 27");
        assertTrue(a.read("how much did north change",true,false).contains("up 14"));
        a.update("North 15%\nSouth 27%");
        assertTrue(a.read("compare north with south",true,false).contains("12 percentage points"));
        a.update("North 90 km\nSouth 12 kg");
        assertTrue(a.read(q,true,false).contains("different units"));
        a.update("North 9\nNorth 29\nSouth 3");
        assertTrue(a.read(q,true,false).contains("one clear row"));
        a.update("North 29\nSouth 3\nPasscode 1285");
        assertTrue(a.read(q,true,false).contains("Private"));
        a.update("North 38\nSouth 42");
        assertTrue(a.read("how did north change",true,false).contains("two stable"));
        a.update("North 42\nSouth 11\nPhone 9567778990");
        assertTrue(a.read(q,true,false).contains("private"));
        a.clear();
        a.update("North 31\nSouth 12");
        assertTrue(a.read("how did north change",true,false).contains("two stable"));
        java.util.Random rng=new java.util.Random(8742026);
        for(int i=0;i<100;i++){
            int n=rng.nextInt(180)-90,m=rng.nextInt(180)-90;
            a.update("North "+n+"\nSouth "+m);
            assertTrue(a.read(q,true,false).endsWith("= "+(m+n)+"."));
            assertTrue(a.read("difference between north and south",true,false)
                .startsWith("The difference is "+Math.abs(n-m)+" ("));
        }
    }
    @Test public void screenFollowUpsUseFreshRowsOnly(){
        LiveAnswers a=new LiveAnswers();
        a.update("Aster 18 kg\nMaple 29 kg");
        assertTrue(a.read("compare aster with maple",true,false).startsWith("Maple 29 kg"));
        assertTrue(a.read("which one is lower",true,false).startsWith("Aster 18 kg"));
        assertTrue(a.read("and their average",true,false).endsWith("23.5 kg."));
        assertNull(a.read("what is the capital of egypt",true,false));
        assertTrue(a.read("what is their average",true,false).contains("Name the two"));
        a.read("compare maple and aster",true,false);
        assertTrue(a.read("what's their average",true,false).endsWith("23.5 kg."));
        a.update("Maple 22 kg\nAster 30 kg");
        assertTrue(a.read("ఏది ఎక్కువ",true,false).startsWith("Aster 30 kg"));
        assertTrue(a.read("by how much",true,false).startsWith("The difference is 8 kg"));
        assertTrue(a.read("dono ka total",true,false).endsWith("= 52 kg."));
        a.update("Maple 22 kg\nAster 30 kg\nAster 40 kg");
        a.update("Maple 12 kg\nAster 30 kg");
        assertTrue(a.read("add them",true,false).contains("Name the two"));
        a.read("compare maple with aster",true,false);
        a.update("password: test");
        a.update("Maple 1 kg\nAster 3 kg");
        assertTrue(a.read("which one is higher",true,false).contains("Name the two"));
        a.read("compare aster with maple",true,false);
        assertTrue(a.read("which is lower",true,true).contains("changing"));
        assertTrue(a.read("which is lower",true,false).contains("Name the two"));
        a.clear();
        assertNull(a.read("add them",false,false));
        assertNull(a.read("click the higher one",true,false));
    }
    @Test public void screenChangesAreLocalAndExpire(){
        LiveAnswers a=new LiveAnswers();
        assertTrue(a.read("read screen",false,false).contains("approve"));
        a.update("Draft\nSave");
        assertTrue(a.read("what do you see",true,false).contains("Draft"));
        a.update("Ready\nPublish");
        assertTrue(a.read("what changed",true,false).contains("Ready"));
        assertTrue(a.read("where is the publish button",true,false).contains("line 2"));
        assertFalse(a.read("what changed",true,true).contains("Ready"));
        a.update("Save\nSave");
        assertTrue(a.read("find save",true,false).contains("Several"));
        a.update("password\nInvisible");
        assertFalse(a.read("what changed",true,false).contains("Invisible"));
        assertFalse(LiveAnswers.redact("Contact me@example.org 9843222554").contains("@"));
        a.clear();
        assertFalse(a.read("read screen",true,false).contains("Private"));
    }
}
