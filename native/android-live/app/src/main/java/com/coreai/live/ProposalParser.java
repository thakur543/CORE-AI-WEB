package com.coreai.live;

final class ProposalParser {
    private ProposalParser(){}
    static String parse(String tokenPieces) {
        if(tokenPieces==null||tokenPieces.length()>128)throw new IllegalArgumentException("PARSE_MISMATCH");
        java.util.regex.Matcher match=java.util.regex.Pattern.compile("[ \\t\\r\\n]*(TAP_OPEN|FILL_SAMPLE|NONE)[ \\t\\r\\n]*").matcher(tokenPieces);
        if(!match.matches())throw new IllegalArgumentException("PARSE_MISMATCH");
        return match.group(1);
    }
}
