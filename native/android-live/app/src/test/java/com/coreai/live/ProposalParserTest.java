package com.coreai.live;

import org.junit.Test;
import static org.junit.Assert.*;

public class ProposalParserTest {
    @Test public void exactGeneratedTokenPieces() {
        // Real standalone CLI logged a leading-space token piece followed by newline.
        assertEquals("TAP_OPEN",ProposalParser.parse(" TAP_OPEN\n"));
        assertEquals("FILL_SAMPLE",ProposalParser.parse(" \nFILL_SAMPLE "));
        assertEquals("NONE",ProposalParser.parse(" NONE "));
    }
    @Test public void neverInterpretLogsOrFallback() {
        for(String invalid:new String[]{"", "blue", "CORE_TEST_RESPONSE\n TAP_OPEN", "TAP_OPEN\nNONE", "Tap_open", "TAP_OPEN because user asked", "TAP_OPEN"+(char)0+"FILL_SAMPLE", "TAP_OPEN"+(char)0, null}){
            try{ProposalParser.parse(invalid);fail("unexpected acceptance");}
            catch(IllegalArgumentException expected){assertEquals("PARSE_MISMATCH",expected.getMessage());}
        }
    }
}
