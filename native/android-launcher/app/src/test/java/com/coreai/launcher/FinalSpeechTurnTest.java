package com.coreai.launcher;
import org.junit.Test;
import static org.junit.Assert.*;
public class FinalSpeechTurnTest {
    @Test public void finalOnlyOnceAndDeadline(){
        FinalSpeechTurn t=new FinalSpeechTurn();int first=t.begin();
        assertTrue(t.valid(first,10,100));
        assertEquals("Open Sunflower",t.finish(first," Open Sunflower ",20,100));
        assertNull(t.finish(first,"Open duplicate",21,100));
        int second=t.begin();assertNull(t.finish(second,"Open late",100,100));
        t.cancel();assertFalse(t.valid(second,1,100));
        int third=t.begin();assertNull(t.finish(third,"",1,100));
        assertNull(t.finish(third,"Open replay",2,100));
    }
    @Test public void previewNeverConsumesOrReplaysATurn(){
        FinalSpeechTurn t=new FinalSpeechTurn();int n=t.begin();
        assertEquals("Open",t.preview(n," Open",1,20));assertNull(t.preview(n,"Open",20,20));
        assertEquals("Open Notes",t.finish(n,"Open Notes",10,20));
        assertNull(t.preview(n,"Late",10,20));
        n=t.begin();t.cancel();assertNull(t.preview(n,"Old",10,20));
    }
}
